import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager, IsNull, Not } from 'typeorm';
import { err, ok, type Result } from '../../../../shared/domain/result';
import { violatesConstraint } from '../../../../shared/infrastructure/database/violates-constraint';
import { CityEntity } from '../../../locations/infrastructure/persistence/city.entity';
import { DepartmentEntity } from '../../../locations/infrastructure/persistence/department.entity';
import { StockEntity } from '../../../products/infrastructure/persistence/stock.entity';
import type {
  CancelOrderError,
  OrderRepository,
  SaveOrderError,
} from '../../application/ports/order.repository';
import type { Customer } from '../../domain/customer';
import { CustomerDocument } from '../../domain/customer-document';
import { DeliveryStatus } from '../../domain/delivery-status';
import { DuplicateOrderError } from '../../domain/errors/duplicate-order.error';
import { IdempotencyKeyReusedError } from '../../domain/errors/idempotency-key-reused.error';
import { InsufficientStockError } from '../../domain/errors/insufficient-stock.error';
import type { Order } from '../../domain/order';
import type { OrderCustomer } from '../../domain/order-customer';
import type { OrderDelivery } from '../../domain/order-delivery';
import type { OrderItem } from '../../domain/order-item';
import { OrderReservation } from '../../domain/order-reservation';
import { OrderStatus } from '../../domain/order-status';
import { TransactionStatus } from '../../domain/transaction-status';
import { CustomerEntity } from './customer.entity';
import { DeliveryEntity } from './delivery.entity';
import { OrderItemEntity } from './order-item.entity';
import { OrderEntity } from './order.entity';
import { OrderMapper } from './order.mapper';
import { TransactionEntity } from './transaction.entity';

const ORDER_KEY_CONSTRAINT = 'uq_orders_idempotency_key';
const TRANSACTION_KEY_CONSTRAINT = 'uq_transactions_idempotency_key';

interface LockedReservation {
  readonly orderId: string;
  readonly reservation: OrderReservation;
}

@Injectable()
export class TypeOrmOrderRepository implements OrderRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findByIdempotencyKey(
    idempotencyKey: string,
  ): Promise<Order | undefined> {
    const { manager } = this.dataSource;
    const order = await manager.findOneBy(OrderEntity, { idempotencyKey });

    if (!order) {
      return undefined;
    }

    const transaction = await manager.findOneByOrFail(TransactionEntity, {
      orderId: order.id,
      idempotencyKey,
    });

    return this.toOrder(order, transaction);
  }

  async findByReference(reference: string): Promise<Order | undefined> {
    const { manager } = this.dataSource;
    const order = await manager.findOneBy(OrderEntity, { reference });

    if (!order) {
      return undefined;
    }

    const lastTransaction = await manager.findOneOrFail(TransactionEntity, {
      where: { orderId: order.id },
      order: { id: 'DESC' },
    });

    return this.toOrder(order, lastTransaction);
  }

  async findCustomer(reference: string): Promise<OrderCustomer | undefined> {
    const { manager } = this.dataSource;
    const order = await manager.findOneBy(OrderEntity, { reference });

    if (!order) {
      return undefined;
    }

    const [{ documentType, documentNumber }, delivery] = await Promise.all([
      manager.findOneByOrFail(CustomerEntity, { id: order.customerId }),
      manager.findOneByOrFail(DeliveryEntity, { orderId: order.id }),
    ]);

    return {
      document: new CustomerDocument({
        type: documentType,
        number: documentNumber,
      }),
      name: delivery.recipientName,
      email: order.customerEmail,
      phone: delivery.recipientPhone,
    };
  }

  async findDelivery(reference: string): Promise<OrderDelivery | undefined> {
    const { manager } = this.dataSource;
    const order = await manager.findOneBy(OrderEntity, { reference });

    if (!order) {
      return undefined;
    }

    const delivery = await manager.findOneByOrFail(DeliveryEntity, {
      orderId: order.id,
    });
    const city = await manager.findOneByOrFail(CityEntity, {
      id: delivery.cityId,
    });
    const department = await manager.findOneByOrFail(DepartmentEntity, {
      id: city.departmentId,
    });

    return {
      status: delivery.status,
      recipientName: delivery.recipientName,
      recipientPhone: delivery.recipientPhone,
      department: department.name,
      city: city.name,
      addressLine: delivery.addressLine,
      additionalDetails: delivery.additionalDetails ?? undefined,
      assignedAt: delivery.assignedAt ?? undefined,
    };
  }

  async create(order: Order): Promise<Result<Order, SaveOrderError>> {
    try {
      await this.dataSource.transaction(async (manager) => {
        await this.insert(manager, order);
        await this.reserveUnits(manager, order.items);
      });

      return ok(order);
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        return err(error);
      }

      if (violatesConstraint(error, ORDER_KEY_CONSTRAINT)) {
        return err(new DuplicateOrderError());
      }

      if (violatesConstraint(error, TRANSACTION_KEY_CONSTRAINT)) {
        return err(new IdempotencyKeyReusedError());
      }

      throw error;
    }
  }

  cancel(
    reference: string,
    now: Date,
  ): Promise<Result<OrderReservation, CancelOrderError>> {
    return this.dataSource.transaction(async (manager) => {
      const { orderId, reservation } = await this.lock(manager, reference);
      const cancelled = reservation.cancel();

      if (cancelled.isOk() && cancelled.value !== reservation) {
        await this.release(manager, orderId, cancelled.value, now);
      }

      return cancelled;
    });
  }

  async findExpired(limit: number, now: Date): Promise<string[]> {
    const orders = await this.dataSource.manager
      .createQueryBuilder(OrderEntity, 'placed')
      .select(['placed.id', 'placed.reference'])
      .where('placed.status = :status', { status: OrderStatus.Pending })
      .andWhere('placed.expiresAt <= :now', { now })
      .andWhere(
        (query) =>
          `NOT EXISTS ${query
            .subQuery()
            .select('1')
            .from(TransactionEntity, 'payment')
            .where('payment.orderId = placed.id')
            .andWhere('payment.status = :inProcess')
            .andWhere('payment.submittedAt IS NOT NULL')
            .getQuery()}`,
        { inProcess: TransactionStatus.Pending },
      )
      .orderBy('placed.expiresAt', 'ASC')
      .limit(limit)
      .getMany();

    return orders.map(({ reference }) => reference);
  }

  expire(reference: string, now: Date): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const { orderId, reservation } = await this.lock(manager, reference);
      const expired = reservation.expire(now);

      if (expired !== reservation) {
        await this.release(manager, orderId, expired, now);
      }
    });
  }

  private async toOrder(
    order: OrderEntity,
    transaction: TransactionEntity,
  ): Promise<Order> {
    const { manager } = this.dataSource;
    const [customer, items, delivery] = await Promise.all([
      manager.findOneByOrFail(CustomerEntity, { id: order.customerId }),
      manager.find(OrderItemEntity, {
        where: { orderId: order.id },
        order: { id: 'ASC' },
      }),
      manager.findOneByOrFail(DeliveryEntity, { orderId: order.id }),
    ]);

    return OrderMapper.toDomain({
      order,
      customer,
      items,
      delivery,
      transaction,
    });
  }

  private async lock(
    manager: EntityManager,
    reference: string,
  ): Promise<LockedReservation> {
    const order = await manager.findOne(OrderEntity, {
      where: { reference },
      lock: { mode: 'pessimistic_write' },
    });

    if (!order) {
      throw new Error(`Order ${reference} does not exist`);
    }

    const hasPaymentInProcess = await manager.existsBy(TransactionEntity, {
      orderId: order.id,
      status: TransactionStatus.Pending,
      submittedAt: Not(IsNull()),
    });

    return {
      orderId: order.id,
      reservation: new OrderReservation({
        reference,
        status: order.status,
        expiresAt: order.expiresAt,
        hasPaymentInProcess,
      }),
    };
  }

  private async release(
    manager: EntityManager,
    orderId: string,
    { status }: OrderReservation,
    finalizedAt: Date,
  ): Promise<void> {
    await manager.update(
      OrderEntity,
      { id: orderId },
      { status, updatedAt: () => 'now()' },
    );
    await manager.update(
      DeliveryEntity,
      { orderId },
      { status: DeliveryStatus.Cancelled, updatedAt: () => 'now()' },
    );
    await manager.update(
      TransactionEntity,
      { orderId, status: TransactionStatus.Pending },
      {
        status: TransactionStatus.Cancelled,
        finalizedAt,
        updatedAt: () => 'now()',
      },
    );
    await this.releaseUnits(manager, orderId);
  }

  private async releaseUnits(
    manager: EntityManager,
    orderId: string,
  ): Promise<void> {
    const items = await manager.find(OrderItemEntity, {
      where: { orderId },
      order: { variantId: 'ASC' },
    });

    for (const { variantId, quantity } of items) {
      const { affected } = await manager
        .createQueryBuilder()
        .update(StockEntity)
        .set({
          reservedQuantity: () => 'reserved_quantity - :units',
          updatedAt: () => 'now()',
        })
        .where('product_variant_id = :variantId', { variantId })
        .setParameter('units', quantity)
        .execute();

      if (affected !== 1) {
        throw new Error(`Variant ${variantId} has no stock`);
      }
    }
  }

  private async insert(manager: EntityManager, order: Order): Promise<void> {
    const customerId = await this.saveCustomer(manager, order.customer);
    const { identifiers } = await manager.insert(OrderEntity, {
      reference: order.reference,
      idempotencyKey: order.idempotencyKey,
      customerId,
      customerEmail: order.customer.email,
      status: order.status,
      termsAcceptedAt: order.termsAcceptedAt,
      subtotalInCents: order.subtotalInCents,
      baseFeeInCents: order.baseFeeInCents,
      deliveryFeeInCents: order.deliveryFeeInCents,
      totalInCents: order.totalInCents,
      currency: order.currency,
      expiresAt: order.expiresAt,
    });
    const orderId: string = identifiers[0].id;

    await manager.insert(
      OrderItemEntity,
      order.items.map((item) => ({
        orderId,
        variantId: item.variantId,
        productName: item.productName,
        sku: item.sku,
        size: item.size,
        quantity: item.quantity,
        unitPriceInCents: item.unitPriceInCents,
      })),
    );
    await manager.insert(DeliveryEntity, {
      orderId,
      cityId: order.delivery.cityId,
      recipientName: order.delivery.recipientName,
      recipientPhone: order.delivery.recipientPhone,
      addressLine: order.delivery.addressLine,
      additionalDetails: order.delivery.additionalDetails,
      status: order.delivery.status,
    });
    await manager.insert(TransactionEntity, {
      orderId,
      reference: order.transaction.reference,
      idempotencyKey: order.idempotencyKey,
      status: order.transaction.status,
      amountInCents: order.transaction.amountInCents,
      currency: order.currency,
    });
  }

  private async saveCustomer(
    manager: EntityManager,
    customer: Customer,
  ): Promise<string> {
    const { identifiers } = await manager.upsert(
      CustomerEntity,
      {
        documentType: customer.document.type,
        documentNumber: customer.document.number,
        verificationDigit: customer.document.verificationDigit ?? null,
        firstName: customer.firstName ?? null,
        lastName: customer.lastName ?? null,
        businessName: customer.businessName ?? null,
        email: customer.email,
        phone: customer.phone,
        updatedAt: () => 'now()',
      },
      { conflictPaths: ['documentType', 'documentNumber'] },
    );

    return identifiers[0].id;
  }

  private async reserveUnits(
    manager: EntityManager,
    items: readonly OrderItem[],
  ): Promise<void> {
    const sortedItems = [...items].sort((a, b) =>
      a.variantId < b.variantId ? -1 : 1,
    );

    for (const { variantId, quantity, productName, size } of sortedItems) {
      const { affected } = await manager
        .createQueryBuilder()
        .update(StockEntity)
        .set({
          reservedQuantity: () => 'reserved_quantity + :quantity',
          updatedAt: () => 'now()',
        })
        .where('product_variant_id = :variantId', { variantId })
        .andWhere('quantity - reserved_quantity >= :quantity', { quantity })
        .execute();

      if (affected !== 1) {
        throw new InsufficientStockError(productName, size);
      }
    }
  }
}
