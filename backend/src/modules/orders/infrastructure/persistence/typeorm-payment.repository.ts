import { Injectable, Logger } from '@nestjs/common';
import { DataSource, type EntityManager, IsNull, Not } from 'typeorm';
import { err, ok, type Result } from '../../../../shared/domain/result';
import { violatesConstraint } from '../../../../shared/infrastructure/database/violates-constraint';
import { StockEntity } from '../../../products/infrastructure/persistence/stock.entity';
import type {
  PaymentKey,
  PaymentRepository,
  RetryPaymentError,
  RetryPaymentKey,
  SendPaymentError,
} from '../../application/ports/payment.repository';
import { DeliveryStatus } from '../../domain/delivery-status';
import { IdempotencyKeyReusedError } from '../../domain/errors/idempotency-key-reused.error';
import { PaymentAlreadySentError } from '../../domain/errors/payment-already-sent.error';
import { TransactionNotFoundError } from '../../domain/errors/transaction-not-found.error';
import { OrderStatus } from '../../domain/order-status';
import { Payment } from '../../domain/payment';
import { TransactionStatus } from '../../domain/transaction-status';
import { DeliveryEntity } from './delivery.entity';
import { OrderItemEntity } from './order-item.entity';
import { OrderEntity } from './order.entity';
import { PaymentMapper } from './payment.mapper';
import { TransactionEntity } from './transaction.entity';

const IDEMPOTENCY_KEY_CONSTRAINT = 'uq_transactions_idempotency_key';

interface LockedPayment {
  readonly orderId: string;
  readonly payment: Payment;
}

@Injectable()
export class TypeOrmPaymentRepository implements PaymentRepository {
  private readonly logger = new Logger(TypeOrmPaymentRepository.name);

  constructor(private readonly dataSource: DataSource) {}

  async find({
    orderReference,
    transactionReference,
  }: PaymentKey): Promise<Payment | undefined> {
    const transaction = await this.dataSource.manager.findOne(
      TransactionEntity,
      {
        where: {
          reference: transactionReference,
          order: { reference: orderReference },
        },
        relations: { order: true },
      },
    );

    return transaction
      ? PaymentMapper.toDomain(transaction, transaction.order)
      : undefined;
  }

  async findWithoutResult(limit: number): Promise<Payment[]> {
    const transactions = await this.dataSource.manager.find(TransactionEntity, {
      where: { status: TransactionStatus.Pending, submittedAt: Not(IsNull()) },
      relations: { order: true },
      order: { submittedAt: 'ASC' },
      take: limit,
    });

    return transactions.map((transaction) =>
      PaymentMapper.toDomain(transaction, transaction.order),
    );
  }

  async retry(
    key: RetryPaymentKey,
    now: Date,
  ): Promise<Result<Payment, RetryPaymentError>> {
    try {
      return await this.dataSource.transaction((manager) =>
        this.findOrRetry(manager, key, now),
      );
    } catch (error) {
      if (violatesConstraint(error, IDEMPOTENCY_KEY_CONSTRAINT)) {
        return err(new IdempotencyKeyReusedError());
      }

      throw error;
    }
  }

  send(
    key: PaymentKey,
    installments: number,
    now: Date,
  ): Promise<Result<Payment, SendPaymentError>> {
    return this.dataSource.transaction(async (manager) => {
      const locked = await this.lock(manager, key);

      if (!locked) {
        return err(new TransactionNotFoundError());
      }

      const sent = locked.payment.send(installments, now);

      return sent.isOk() ? this.markAsSent(manager, sent.value) : sent;
    });
  }

  saveResult(payment: Payment): Promise<Payment> {
    return this.dataSource.transaction(async (manager) => {
      const locked = await this.lock(manager, {
        orderReference: payment.orderReference,
        transactionReference: payment.reference,
      });

      if (!locked) {
        throw new Error(`Transaction ${payment.reference} does not exist`);
      }

      if (locked.payment.status !== TransactionStatus.Pending) {
        return locked.payment;
      }

      const result = payment.withOrderStatus(locked.payment.orderStatus);
      await this.updateTransaction(manager, result);

      if (result.closesOrder()) {
        await this.closeOrder(manager, locked.orderId, result.finalizedAt);

        return result.withOrderStatus(OrderStatus.Paid);
      }

      if (result.needsRefund()) {
        this.logger.error(
          `Payment ${result.reference} was approved but its order ${result.orderReference} is ${result.orderStatus}: it needs a refund`,
        );
      }

      return result;
    });
  }

  private async findOrRetry(
    manager: EntityManager,
    { orderReference, transactionReference, idempotencyKey }: RetryPaymentKey,
    now: Date,
  ): Promise<Result<Payment, RetryPaymentError>> {
    const order = await this.lockOrder(manager, orderReference);

    if (!order) {
      throw new Error(`Order ${orderReference} does not exist`);
    }

    const stored = await manager.findOneBy(TransactionEntity, {
      idempotencyKey,
    });

    if (stored) {
      return stored.orderId === order.id &&
        idempotencyKey !== order.idempotencyKey
        ? ok(PaymentMapper.toDomain(stored, order))
        : err(new IdempotencyKeyReusedError());
    }

    const hasPendingPayment = await manager.existsBy(TransactionEntity, {
      orderId: order.id,
      status: TransactionStatus.Pending,
    });
    const payment = Payment.retry(
      {
        order: PaymentMapper.toOrder(order),
        reference: transactionReference,
        amountInCents: order.totalInCents,
        currency: order.currency,
      },
      hasPendingPayment,
      now,
    );

    if (payment.isOk()) {
      await manager.insert(TransactionEntity, {
        orderId: order.id,
        reference: payment.value.reference,
        idempotencyKey,
        status: payment.value.status,
        amountInCents: payment.value.amountInCents,
        currency: payment.value.currency,
      });
    }

    return payment;
  }

  private async updateTransaction(
    manager: EntityManager,
    payment: Payment,
  ): Promise<void> {
    await manager.update(
      TransactionEntity,
      { reference: payment.reference },
      {
        status: payment.status,
        cardBrand: payment.cardBrand ?? null,
        cardLastFour: payment.cardLastFour ?? null,
        gatewayTransactionId: payment.gatewayTransactionId ?? null,
        gatewayStatus: payment.gatewayStatus ?? null,
        gatewayStatusMessage: payment.gatewayStatusMessage ?? null,
        finalizedAt: payment.finalizedAt ?? null,
        updatedAt: () => 'now()',
      },
    );
  }

  private async closeOrder(
    manager: EntityManager,
    orderId: string,
    assignedAt: Date | undefined,
  ): Promise<void> {
    await manager.update(
      OrderEntity,
      { id: orderId },
      { status: OrderStatus.Paid, updatedAt: () => 'now()' },
    );
    await manager.update(
      DeliveryEntity,
      { orderId },
      {
        status: DeliveryStatus.Assigned,
        assignedAt,
        updatedAt: () => 'now()',
      },
    );
    await this.sellReservedUnits(manager, orderId);
  }

  private async sellReservedUnits(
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
          quantity: () => 'quantity - :units',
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

  private lockOrder(
    manager: EntityManager,
    reference: string,
  ): Promise<OrderEntity | null> {
    return manager.findOne(OrderEntity, {
      where: { reference },
      lock: { mode: 'pessimistic_write' },
    });
  }

  private async lock(
    manager: EntityManager,
    { orderReference, transactionReference }: PaymentKey,
  ): Promise<LockedPayment | undefined> {
    const order = await this.lockOrder(manager, orderReference);

    if (!order) {
      return undefined;
    }

    const transaction = await manager.findOneBy(TransactionEntity, {
      reference: transactionReference,
      orderId: order.id,
    });

    return transaction
      ? {
          orderId: order.id,
          payment: PaymentMapper.toDomain(transaction, order),
        }
      : undefined;
  }

  private async markAsSent(
    manager: EntityManager,
    payment: Payment,
  ): Promise<Result<Payment, PaymentAlreadySentError>> {
    const { affected } = await manager.update(
      TransactionEntity,
      {
        reference: payment.reference,
        status: TransactionStatus.Pending,
        submittedAt: IsNull(),
      },
      {
        installments: payment.installments,
        submittedAt: payment.submittedAt,
        updatedAt: () => 'now()',
      },
    );

    return affected === 1 ? ok(payment) : err(new PaymentAlreadySentError());
  }
}
