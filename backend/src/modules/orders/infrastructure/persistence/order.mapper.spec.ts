import { CustomerEntity } from './customer.entity';
import { DeliveryEntity } from './delivery.entity';
import { OrderItemEntity } from './order-item.entity';
import { OrderEntity } from './order.entity';
import { OrderMapper, type OrderRows } from './order.mapper';
import { TransactionEntity } from './transaction.entity';

const AMOUNTS = {
  subtotalInCents: 45990000,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 800000,
  totalInCents: 47090000,
};
const DATES = {
  termsAcceptedAt: new Date('2026-12-29T03:00:00.000Z'),
  expiresAt: new Date('2026-12-29T03:15:00.000Z'),
};
const ITEM = {
  variantId: 'variant-1',
  productName: 'Tenis Nube Running',
  sku: 'TEN-001-40',
  size: '40',
  quantity: 1,
  unitPriceInCents: 45990000,
};

function rows(
  customer: Partial<CustomerEntity>,
  delivery: Partial<DeliveryEntity>,
): OrderRows {
  return {
    order: Object.assign(new OrderEntity(), {
      id: 'order-1',
      customerId: 'customer-1',
      reference: 'ORD-7K3M9QX2TV',
      idempotencyKey: 'key-1',
      status: 'PENDING',
      customerEmail: 'orden@example.com',
      currency: 'COP',
      ...AMOUNTS,
      ...DATES,
    }),
    customer: Object.assign(new CustomerEntity(), {
      id: 'customer-1',
      documentType: 'CC',
      documentNumber: '1020304050',
      verificationDigit: null,
      firstName: null,
      lastName: null,
      businessName: null,
      email: 'reciente@example.com',
      phone: '+573000000000',
      ...customer,
    }),
    items: [Object.assign(new OrderItemEntity(), { id: 'item-1', ...ITEM })],
    delivery: Object.assign(new DeliveryEntity(), {
      id: 'delivery-1',
      cityId: 'city-1',
      addressLine: 'Calle 10 # 20-30',
      additionalDetails: null,
      recipientName: 'Ana Pérez',
      recipientPhone: '+573001234567',
      status: 'PENDING',
      ...delivery,
    }),
    transaction: Object.assign(new TransactionEntity(), {
      id: 'transaction-1',
      reference: 'TRX-B4N8WZ6HRC',
      status: 'PENDING',
      amountInCents: 47090000,
    }),
  };
}

describe('OrderMapper', () => {
  it('builds the order of a person, with the contact data used in that order', () => {
    const order = OrderMapper.toDomain(
      rows(
        { firstName: 'Ana', lastName: 'Pérez' },
        { additionalDetails: 'Apto 301' },
      ),
    );

    expect(order).toEqual({
      reference: 'ORD-7K3M9QX2TV',
      idempotencyKey: 'key-1',
      status: 'PENDING',
      currency: 'COP',
      ...AMOUNTS,
      ...DATES,
      customer: {
        document: { type: 'CC', number: '1020304050' },
        firstName: 'Ana',
        lastName: 'Pérez',
        email: 'orden@example.com',
        phone: '+573001234567',
      },
      delivery: {
        cityId: 'city-1',
        addressLine: 'Calle 10 # 20-30',
        additionalDetails: 'Apto 301',
        recipientName: 'Ana Pérez',
        recipientPhone: '+573001234567',
        status: 'PENDING',
      },
      items: [ITEM],
      transaction: {
        reference: 'TRX-B4N8WZ6HRC',
        status: 'PENDING',
        amountInCents: 47090000,
      },
    });
  });

  it('builds the order of a company', () => {
    const { customer, delivery } = OrderMapper.toDomain(
      rows(
        {
          documentType: 'NIT',
          documentNumber: '800197268',
          verificationDigit: '4',
          businessName: 'Zapatos del Norte S.A.S.',
        },
        {},
      ),
    );

    expect(customer).toMatchObject({
      document: { type: 'NIT', number: '800197268', verificationDigit: '4' },
      firstName: undefined,
      lastName: undefined,
      businessName: 'Zapatos del Norte S.A.S.',
    });
    expect(delivery.additionalDetails).toBeUndefined();
  });
});
