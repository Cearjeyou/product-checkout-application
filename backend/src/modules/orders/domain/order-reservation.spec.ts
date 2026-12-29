import {
  OrderReservation,
  type OrderReservationProps,
} from './order-reservation';

const TIME_LIMIT = new Date('2026-12-29T03:15:00.000Z');

function reservationWith(changes: Partial<OrderReservationProps> = {}) {
  return new OrderReservation({
    reference: 'ORD-7K3M9QX2TV',
    status: 'PENDING',
    expiresAt: TIME_LIMIT,
    hasPaymentInProcess: false,
    ...changes,
  });
}

describe('OrderReservation', () => {
  describe('cancel', () => {
    it('cancels a pending order', () => {
      expect(reservationWith().cancel()).toMatchObject({
        value: { reference: 'ORD-7K3M9QX2TV', status: 'CANCELLED' },
      });
    });

    it('leaves a cancelled order as it is', () => {
      const reservation = reservationWith({ status: 'CANCELLED' });

      const result = reservation.cancel();

      expect(result.isOk() && result.value).toBe(reservation);
    });

    it.each(['PAID', 'EXPIRED'] as const)(
      'is rejected when the order is %s',
      (status) => {
        expect(reservationWith({ status }).cancel()).toMatchObject({
          error: { code: 'ORDER.NOT_CANCELLABLE' },
        });
      },
    );

    it('is rejected while a payment is in process', () => {
      expect(
        reservationWith({ hasPaymentInProcess: true }).cancel(),
      ).toMatchObject({ error: { code: 'PAYMENT.IN_PROGRESS' } });
    });
  });

  describe('expire', () => {
    it('expires a pending order that reaches its time limit', () => {
      expect(reservationWith().expire(TIME_LIMIT)).toMatchObject({
        reference: 'ORD-7K3M9QX2TV',
        status: 'EXPIRED',
      });
    });

    it.each<[string, Partial<OrderReservationProps>]>([
      ['is paid', { status: 'PAID' }],
      ['is cancelled', { status: 'CANCELLED' }],
      ['is already expired', { status: 'EXPIRED' }],
      ['has a payment in process', { hasPaymentInProcess: true }],
      ['has time left', { expiresAt: new Date(TIME_LIMIT.getTime() + 1) }],
    ])('leaves the order as it is when it %s', (_case, changes) => {
      const reservation = reservationWith(changes);

      expect(reservation.expire(TIME_LIMIT)).toBe(reservation);
    });
  });
});
