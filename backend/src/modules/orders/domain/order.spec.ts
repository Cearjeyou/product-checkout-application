import { Customer } from './customer';
import { CustomerDocument } from './customer-document';
import { Delivery } from './delivery';
import { VariantNotFoundError } from './errors/variant-not-found.error';
import { Order } from './order';
import type { Purchase, PurchaseLine } from './purchase';

const VARIANTS = [
  {
    id: 'variant-1',
    sku: 'TEN-001-40',
    size: '40',
    productName: 'Tenis Nube Running',
    priceInCents: 45990000,
  },
  {
    id: 'variant-2',
    sku: 'TEN-003-39',
    size: '39',
    productName: 'Tenis Retro 74',
    priceInCents: 32990000,
  },
];

const LINES = [
  { variantId: 'variant-1', quantity: 2 },
  { variantId: 'variant-2', quantity: 1 },
];

function purchaseOf({
  documentNumber = '1020304050',
  email = 'ana@example.com',
  addressLine = 'Calle 10 # 20-30',
  lines = LINES as readonly PurchaseLine[],
} = {}): Purchase {
  const customer = new Customer({
    document: new CustomerDocument({ type: 'CC', number: documentNumber }),
    firstName: 'Ana',
    lastName: 'Pérez',
    email,
    phone: '+573001234567',
  });

  return {
    idempotencyKey: 'key-1',
    customer,
    delivery: Delivery.to(customer, { cityId: 'city-1', addressLine }),
    lines,
  };
}

function place(purchase = purchaseOf()) {
  return Order.place({
    purchase,
    variants: VARIANTS,
    fees: { baseFeeInCents: 300000, deliveryFeeInCents: 800000 },
    reference: 'ORD-7K3M9QX2TV',
    transactionReference: 'TRX-B4N8WZ6HRC',
    placedAt: new Date('2026-12-29T03:00:00.000Z'),
    expirationMinutes: 15,
  });
}

function placedOrder(): Order {
  const result = place();

  if (result.isErr()) {
    throw result.error;
  }

  return result.value;
}

describe('Order', () => {
  describe('place', () => {
    it('adds the items, the base fee and the delivery fee', () => {
      expect(placedOrder()).toMatchObject({
        subtotalInCents: 124970000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 800000,
        totalInCents: 126070000,
        currency: 'COP',
      });
    });

    it('copies the name, the size and the price of each variant', () => {
      expect(placedOrder().items).toEqual([
        {
          variantId: 'variant-1',
          productName: 'Tenis Nube Running',
          sku: 'TEN-001-40',
          size: '40',
          quantity: 2,
          unitPriceInCents: 45990000,
        },
        {
          variantId: 'variant-2',
          productName: 'Tenis Retro 74',
          sku: 'TEN-003-39',
          size: '39',
          quantity: 1,
          unitPriceInCents: 32990000,
        },
      ]);
    });

    it('starts pending, with a pending transaction for the total', () => {
      const order = placedOrder();

      expect(order.reference).toBe('ORD-7K3M9QX2TV');
      expect(order.idempotencyKey).toBe('key-1');
      expect(order.status).toBe('PENDING');
      expect(order.transaction).toEqual({
        reference: 'TRX-B4N8WZ6HRC',
        status: 'PENDING',
        amountInCents: 126070000,
      });
    });

    it('expires the given minutes after it is placed', () => {
      const order = placedOrder();

      expect(order.termsAcceptedAt).toEqual(
        new Date('2026-12-29T03:00:00.000Z'),
      );
      expect(order.expiresAt).toEqual(new Date('2026-12-29T03:15:00.000Z'));
    });

    it('fails when a variant is not sold', () => {
      const result = place(
        purchaseOf({
          lines: [...LINES, { variantId: 'variant-3', quantity: 1 }],
        }),
      );

      expect(result.isErr() && result.error).toBeInstanceOf(
        VariantNotFoundError,
      );
      expect(result.isErr() && result.error.message).toContain('variant-3');
    });
  });

  describe('isFor', () => {
    it('recognises the same purchase, with its lines in any order', () => {
      expect(placedOrder().isFor(purchaseOf())).toBe(true);
      expect(
        placedOrder().isFor(purchaseOf({ lines: [...LINES].reverse() })),
      ).toBe(true);
    });

    it.each([
      { documentNumber: '99887766' },
      { email: 'otra@example.com' },
      { addressLine: 'Calle 1' },
      { lines: [LINES[0]] },
      { lines: [LINES[0], { variantId: 'variant-2', quantity: 3 }] },
      { lines: [LINES[0], { variantId: 'variant-3', quantity: 1 }] },
    ])('does not recognise a purchase with %j', (change) => {
      expect(placedOrder().isFor(purchaseOf(change))).toBe(false);
    });
  });
});
