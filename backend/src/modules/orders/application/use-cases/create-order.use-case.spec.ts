import { err, ok, type Result } from '../../../../shared/domain/result';
import { CityNotFoundError } from '../../domain/errors/city-not-found.error';
import { DuplicateOrderError } from '../../domain/errors/duplicate-order.error';
import { IdempotencyKeyReusedError } from '../../domain/errors/idempotency-key-reused.error';
import { InsufficientStockError } from '../../domain/errors/insufficient-stock.error';
import { InvalidDocumentError } from '../../domain/errors/invalid-document.error';
import { VariantNotFoundError } from '../../domain/errors/variant-not-found.error';
import type { Order } from '../../domain/order';
import type { OrderFees } from '../../domain/order-fees';
import type { SellableVariant } from '../../domain/sellable-variant';
import {
  type CreateOrderCommand,
  type CreateOrderError,
  CreateOrderUseCase,
} from './create-order.use-case';

const NOW = new Date('2026-12-29T03:00:00.000Z');

const COMMAND: CreateOrderCommand = {
  idempotencyKey: 'key-1',
  customer: {
    document: { type: 'CC', number: '1.020.304.050' },
    firstName: 'Ana',
    lastName: 'Pérez',
    email: 'ana@example.com',
    phone: '+573001234567',
  },
  address: { cityId: 'city-1', addressLine: 'Calle 10 # 20-30' },
  lines: [{ variantId: 'variant-1', quantity: 2 }],
};

const OTHER_COMMAND: CreateOrderCommand = {
  ...COMMAND,
  lines: [{ variantId: 'variant-1', quantity: 3 }],
};

function valueOf(result: Result<Order, CreateOrderError>): Order {
  if (result.isErr()) {
    throw result.error;
  }

  return result.value;
}

function errorOf(result: Result<Order, CreateOrderError>) {
  return result.isErr() ? result.error : undefined;
}

describe('CreateOrderUseCase', () => {
  const findByIdempotencyKey = jest.fn<Promise<Order | undefined>, [string]>();
  const create = jest.fn<
    Promise<Result<Order, InsufficientStockError | DuplicateOrderError>>,
    [Order]
  >();
  const findSellableByIds = jest.fn<
    Promise<SellableVariant[]>,
    [readonly string[]]
  >();
  const findByCityId = jest.fn<
    Promise<OrderFees | undefined>,
    [string, Date]
  >();
  const useCase = new CreateOrderUseCase(
    {
      findByIdempotencyKey,
      findByReference: jest.fn(),
      findCustomer: jest.fn(),
      findDelivery: jest.fn(),
      create,
      cancel: jest.fn(),
      findExpired: jest.fn(),
      expire: jest.fn(),
    },
    { findSellableByIds },
    { findByCityId },
    {
      orderReference: () => 'ORD-7K3M9QX2TV',
      transactionReference: () => 'TRX-B4N8WZ6HRC',
    },
    15,
  );

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    findByIdempotencyKey.mockReset().mockResolvedValue(undefined);
    create
      .mockReset()
      .mockImplementation((order) => Promise.resolve(ok(order)));
    findSellableByIds.mockReset().mockResolvedValue([
      {
        id: 'variant-1',
        sku: 'TEN-001-40',
        size: '40',
        productName: 'Tenis Nube Running',
        priceInCents: 45990000,
      },
    ]);
    findByCityId.mockReset().mockResolvedValue({
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('creates the order with the prices and the fees of the repositories', async () => {
    const order = valueOf(await useCase.execute(COMMAND));

    expect(create).toHaveBeenCalledWith(order);
    expect(order).toMatchObject({
      reference: 'ORD-7K3M9QX2TV',
      idempotencyKey: 'key-1',
      status: 'PENDING',
      subtotalInCents: 91980000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 93080000,
      expiresAt: new Date('2026-12-29T03:15:00.000Z'),
      customer: { document: { type: 'CC', number: '1020304050' } },
      delivery: {
        cityId: 'city-1',
        addressLine: 'Calle 10 # 20-30',
        recipientName: 'Ana Pérez',
        recipientPhone: '+573001234567',
      },
      transaction: { reference: 'TRX-B4N8WZ6HRC', status: 'PENDING' },
    });
    expect(findSellableByIds).toHaveBeenCalledWith(['variant-1']);
    expect(findByCityId).toHaveBeenCalledWith('city-1', NOW);
  });

  it('fails before reading anything when the customer is not valid', async () => {
    const result = await useCase.execute({
      ...COMMAND,
      customer: { ...COMMAND.customer, document: { type: 'CC', number: '1' } },
    });

    expect(errorOf(result)).toBeInstanceOf(InvalidDocumentError);
    expect(findByIdempotencyKey).not.toHaveBeenCalled();
  });

  it('fails when the city does not exist', async () => {
    findByCityId.mockResolvedValue(undefined);

    const result = await useCase.execute(COMMAND);

    expect(errorOf(result)).toBeInstanceOf(CityNotFoundError);
    expect(create).not.toHaveBeenCalled();
  });

  it('fails when a variant is not sold', async () => {
    findSellableByIds.mockResolvedValue([]);

    const result = await useCase.execute(COMMAND);

    expect(errorOf(result)).toBeInstanceOf(VariantNotFoundError);
    expect(create).not.toHaveBeenCalled();
  });

  it('fails when there are not enough units', async () => {
    const error = new InsufficientStockError('Tenis Nube Running', '40');
    create.mockResolvedValue(err(error));

    expect(errorOf(await useCase.execute(COMMAND))).toBe(error);
  });

  describe('when the purchase is repeated', () => {
    it('returns the stored order without creating another', async () => {
      const stored = valueOf(await useCase.execute(COMMAND));
      create.mockClear();
      findByIdempotencyKey.mockResolvedValue(stored);

      expect(valueOf(await useCase.execute(COMMAND))).toBe(stored);
      expect(findByIdempotencyKey).toHaveBeenLastCalledWith('key-1');
      expect(create).not.toHaveBeenCalled();
    });

    it('fails when the same key comes with a different purchase', async () => {
      const stored = valueOf(await useCase.execute(COMMAND));
      findByIdempotencyKey.mockResolvedValue(stored);

      expect(errorOf(await useCase.execute(OTHER_COMMAND))).toBeInstanceOf(
        IdempotencyKeyReusedError,
      );
    });
  });

  describe('when the same purchase arrives twice at once', () => {
    it('returns the order the other request created', async () => {
      const stored = valueOf(await useCase.execute(COMMAND));
      create.mockResolvedValue(err(new DuplicateOrderError()));
      findByIdempotencyKey
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(stored);

      expect(valueOf(await useCase.execute(COMMAND))).toBe(stored);
    });

    it('fails when the other request was a different purchase', async () => {
      const stored = valueOf(await useCase.execute(COMMAND));
      create.mockResolvedValue(err(new DuplicateOrderError()));
      findByIdempotencyKey
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(stored);

      expect(errorOf(await useCase.execute(OTHER_COMMAND))).toBeInstanceOf(
        IdempotencyKeyReusedError,
      );
    });

    it('fails as a duplicate when the other order cannot be found', async () => {
      create.mockResolvedValue(err(new DuplicateOrderError()));

      expect(errorOf(await useCase.execute(COMMAND))).toBeInstanceOf(
        DuplicateOrderError,
      );
    });
  });
});
