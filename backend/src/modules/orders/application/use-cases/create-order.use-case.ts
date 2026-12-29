import {
  err,
  ok,
  ResultAsync,
  type Result,
} from '../../../../shared/domain/result';
import { Customer, type NewCustomer } from '../../domain/customer';
import { Delivery, type DeliveryAddress } from '../../domain/delivery';
import { CityNotFoundError } from '../../domain/errors/city-not-found.error';
import { DuplicateOrderError } from '../../domain/errors/duplicate-order.error';
import { IdempotencyKeyReusedError } from '../../domain/errors/idempotency-key-reused.error';
import type { InsufficientStockError } from '../../domain/errors/insufficient-stock.error';
import type { InvalidCustomerNameError } from '../../domain/errors/invalid-customer-name.error';
import type { InvalidDocumentError } from '../../domain/errors/invalid-document.error';
import type { VariantNotFoundError } from '../../domain/errors/variant-not-found.error';
import { Order } from '../../domain/order';
import type { OrderFees } from '../../domain/order-fees';
import type { Purchase, PurchaseLine } from '../../domain/purchase';
import type { FeeRepository } from '../ports/fee.repository';
import type { OrderRepository } from '../ports/order.repository';
import type { ReferenceGenerator } from '../ports/reference.generator';
import type { VariantRepository } from '../ports/variant.repository';

export interface CreateOrderCommand {
  readonly idempotencyKey: string;
  readonly customer: NewCustomer;
  readonly address: DeliveryAddress;
  readonly lines: readonly PurchaseLine[];
}

type InvalidCustomerError = InvalidDocumentError | InvalidCustomerNameError;
type RepeatError = IdempotencyKeyReusedError | DuplicateOrderError;
type PlacementError = CityNotFoundError | VariantNotFoundError;

export type CreateOrderError =
  InvalidCustomerError | PlacementError | InsufficientStockError | RepeatError;

export class CreateOrderUseCase {
  constructor(
    private readonly orders: OrderRepository,
    private readonly variants: VariantRepository,
    private readonly fees: FeeRepository,
    private readonly references: ReferenceGenerator,
    private readonly expirationMinutes: number,
  ) {}

  execute(
    command: CreateOrderCommand,
  ): Promise<Result<Order, CreateOrderError>> {
    return toPurchase(command)
      .asyncAndThen((purchase) => this.findOrCreate(purchase))
      .toPromise();
  }

  private async findOrCreate(
    purchase: Purchase,
  ): Promise<Result<Order, CreateOrderError>> {
    const stored = await this.orders.findByIdempotencyKey(
      purchase.idempotencyKey,
    );

    return stored ? checkRepeat(stored, purchase) : this.create(purchase);
  }

  private create(purchase: Purchase): Promise<Result<Order, CreateOrderError>> {
    const placedAt = new Date();

    return new ResultAsync(this.findFees(purchase, placedAt))
      .andThen((fees) => this.place(purchase, fees, placedAt))
      .andThen((order) => this.save(order, purchase))
      .toPromise();
  }

  private async findFees(
    purchase: Purchase,
    date: Date,
  ): Promise<Result<OrderFees, CityNotFoundError>> {
    const fees = await this.fees.findByCityId(purchase.delivery.cityId, date);

    return fees ? ok(fees) : err(new CityNotFoundError());
  }

  private async place(
    purchase: Purchase,
    fees: OrderFees,
    placedAt: Date,
  ): Promise<Result<Order, VariantNotFoundError>> {
    const variants = await this.variants.findSellableByIds(
      purchase.lines.map(({ variantId }) => variantId),
    );

    return Order.place({
      purchase,
      variants,
      fees,
      reference: this.references.orderReference(),
      transactionReference: this.references.transactionReference(),
      placedAt,
      expirationMinutes: this.expirationMinutes,
    });
  }

  private async save(
    order: Order,
    purchase: Purchase,
  ): Promise<Result<Order, InsufficientStockError | RepeatError>> {
    const result = await this.orders.create(order);

    if (result.isErr() && result.error instanceof DuplicateOrderError) {
      return this.findRepeat(purchase, result.error);
    }

    return result;
  }

  private async findRepeat(
    purchase: Purchase,
    error: DuplicateOrderError,
  ): Promise<Result<Order, RepeatError>> {
    const stored = await this.orders.findByIdempotencyKey(
      purchase.idempotencyKey,
    );

    return stored ? checkRepeat(stored, purchase) : err(error);
  }
}

function toPurchase({
  idempotencyKey,
  customer,
  address,
  lines,
}: CreateOrderCommand): Result<Purchase, InvalidCustomerError> {
  return Customer.create(customer).map((validCustomer) => ({
    idempotencyKey,
    customer: validCustomer,
    delivery: Delivery.to(validCustomer, address),
    lines,
  }));
}

function checkRepeat(
  stored: Order,
  purchase: Purchase,
): Result<Order, IdempotencyKeyReusedError> {
  return stored.isFor(purchase)
    ? ok(stored)
    : err(new IdempotencyKeyReusedError());
}
