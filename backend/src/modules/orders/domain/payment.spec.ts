import { Payment, type PaymentProps } from './payment';

const NOW = new Date('2026-12-29T03:00:00.000Z');

function secondsAgo(seconds: number): Date {
  return new Date(NOW.getTime() - seconds * 1000);
}

function paymentWith(changes: Partial<PaymentProps> = {}): Payment {
  return new Payment({
    order: {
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
      ['has a result', { status: 'DECLINED' }],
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
