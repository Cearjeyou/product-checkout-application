import type { OrderStatus } from './order-status';
import { Payment, type PaymentProps } from './payment';
import type { TransactionStatus } from './transaction-status';

const NOW = new Date('2026-12-29T03:00:00.000Z');

function secondsAgo(seconds: number): Date {
  return new Date(NOW.getTime() - seconds * 1000);
}

function paymentWith(changes: Partial<PaymentProps> = {}): Payment {
  return new Payment({
    order: {
      reference: 'ORD-7K3M9QX2TV',
      status: 'PENDING',
      expiresAt: new Date('2026-12-29T03:15:00.000Z'),
      customerEmail: 'ana@example.com',
    },
    reference: 'TRX-B4N8WZ6HRC',
    status: 'PENDING',
    amountInCents: 93080000,
    currency: 'COP',
    ...changes,
  });
}

describe('Payment', () => {
  describe('send', () => {
    it('records the installments and the time', () => {
      const result = paymentWith().send(3, NOW);

      expect(result).toMatchObject({
        value: { status: 'PENDING', installments: 3, submittedAt: NOW },
      });
    });

    it.each<[string, Partial<PaymentProps>]>([
      ['was already sent', { submittedAt: secondsAgo(1) }],
      ['has a result', { status: 'DECLINED', submittedAt: secondsAgo(1) }],
    ])('is rejected when the transaction %s', (_case, changes) => {
      expect(paymentWith(changes).send(1, NOW)).toMatchObject({
        error: { code: 'PAYMENT.ALREADY_SENT' },
      });
    });

    it.each<[string, Partial<PaymentProps['order']>]>([
      ['is paid', { status: 'PAID' }],
      ['is cancelled', { status: 'CANCELLED' }],
      ['reaches its time limit', { expiresAt: NOW }],
    ])('is rejected when the order %s', (_case, order) => {
      const payment = paymentWith({
        order: {
          reference: 'ORD-7K3M9QX2TV',
          status: 'PENDING',
          expiresAt: new Date('2026-12-29T03:15:00.000Z'),
          customerEmail: 'ana@example.com',
          ...order,
        },
      });

      expect(payment.send(1, NOW)).toMatchObject({
        error: { code: 'PAYMENT.ORDER_NOT_PAYABLE' },
      });
    });
  });

  describe('retry', () => {
    const ATTEMPT = {
      order: {
        reference: 'ORD-7K3M9QX2TV',
        status: 'PENDING',
        expiresAt: new Date('2026-12-29T03:15:00.000Z'),
        customerEmail: 'ana@example.com',
      },
      reference: 'TRX-9XQ2MCD7KE',
      amountInCents: 93080000,
      currency: 'COP',
    } as const;

    it('is a pending payment that was not sent', () => {
      const result = Payment.retry(ATTEMPT, false, NOW);

      expect(result).toMatchObject({
        value: {
          orderReference: 'ORD-7K3M9QX2TV',
          orderStatus: 'PENDING',
          reference: 'TRX-9XQ2MCD7KE',
          status: 'PENDING',
          amountInCents: 93080000,
          currency: 'COP',
          submittedAt: undefined,
        },
      });
    });

    it('is rejected when the order has a pending payment', () => {
      expect(Payment.retry(ATTEMPT, true, NOW)).toMatchObject({
        error: { code: 'PAYMENT.IN_PROGRESS' },
      });
    });

    it.each<[string, Partial<PaymentProps['order']>]>([
      ['is paid', { status: 'PAID' }],
      ['is expired', { status: 'EXPIRED' }],
      ['is cancelled', { status: 'CANCELLED' }],
      ['reaches its time limit', { expiresAt: NOW }],
    ])('is rejected when the order %s', (_case, changes) => {
      const order = { ...ATTEMPT.order, ...changes };

      expect(Payment.retry({ ...ATTEMPT, order }, true, NOW)).toMatchObject({
        error: { code: 'PAYMENT.ORDER_NOT_PAYABLE' },
      });
    });
  });

  describe('update', () => {
    it('has no final time while the payment is pending', () => {
      const payment = paymentWith().update(
        {
          id: 'gateway-1',
          status: 'PENDING',
          gatewayStatus: 'PENDING',
          cardBrand: 'VISA',
          cardLastFour: '4242',
        },
        NOW,
      );

      expect(payment).toMatchObject({
        status: 'PENDING',
        gatewayTransactionId: 'gateway-1',
        gatewayStatus: 'PENDING',
        cardBrand: 'VISA',
        cardLastFour: '4242',
        finalizedAt: undefined,
      });
    });

    it('keeps the card when the result does not carry it', () => {
      const payment = paymentWith({
        cardBrand: 'VISA',
        cardLastFour: '1111',
      }).update(
        {
          id: 'gateway-1',
          status: 'DECLINED',
          gatewayStatus: 'DECLINED',
          statusMessage: 'Fondos insuficientes',
        },
        NOW,
      );

      expect(payment).toMatchObject({
        status: 'DECLINED',
        gatewayStatusMessage: 'Fondos insuficientes',
        cardBrand: 'VISA',
        cardLastFour: '1111',
        finalizedAt: NOW,
      });
    });
  });

  it.each<[TransactionStatus, OrderStatus, boolean, boolean]>([
    ['APPROVED', 'PENDING', true, false],
    ['APPROVED', 'EXPIRED', false, true],
    ['APPROVED', 'CANCELLED', false, true],
    ['APPROVED', 'PAID', false, true],
    ['DECLINED', 'PENDING', false, false],
    ['ERROR', 'EXPIRED', false, false],
    ['PENDING', 'PENDING', false, false],
  ])(
    '%s with the order %s: closes the order %s, needs a refund %s',
    (status, orderStatus, closesOrder, needsRefund) => {
      const payment = paymentWith({ status }).withOrderStatus(orderStatus);

      expect(payment.orderStatus).toBe(orderStatus);
      expect(payment.closesOrder()).toBe(closesOrder);
      expect(payment.needsRefund()).toBe(needsRefund);
    },
  );

  it('closes the order after its time limit', () => {
    const payment = paymentWith({
      status: 'APPROVED',
      order: {
        reference: 'ORD-7K3M9QX2TV',
        status: 'PENDING',
        expiresAt: secondsAgo(60),
        customerEmail: 'ana@example.com',
      },
    });

    expect(payment.closesOrder()).toBe(true);
  });

  it('ends in error when the gateway has no payment', () => {
    expect(paymentWith().failAsNotFound(NOW)).toMatchObject({
      status: 'ERROR',
      gatewayStatusMessage:
        'The payment gateway has no payment with this number',
      finalizedAt: NOW,
    });
  });

  it.each([
    [undefined, true, true],
    [secondsAgo(29), true, true],
    [secondsAgo(30), false, true],
    [secondsAgo(119), false, true],
    [secondsAgo(120), false, false],
  ])(
    'sent at %s without an answer: being sent %s, can still appear %s',
    (submittedAt, isBeingSent, canStillAppear) => {
      const payment = paymentWith({ submittedAt });

      expect(payment.isBeingSent(NOW)).toBe(isBeingSent);
      expect(payment.canStillAppear(NOW)).toBe(canStillAppear);
    },
  );

  it('stops being sent and never disappears once the gateway gives its id', () => {
    const payment = paymentWith({
      submittedAt: secondsAgo(1),
      gatewayTransactionId: 'gateway-1',
    });

    expect(payment.isBeingSent(NOW)).toBe(false);
    expect(
      paymentWith({
        submittedAt: secondsAgo(500),
        gatewayTransactionId: 'gateway-1',
      }).canStillAppear(NOW),
    ).toBe(true);
  });
});
