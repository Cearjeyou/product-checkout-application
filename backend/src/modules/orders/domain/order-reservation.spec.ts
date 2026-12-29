import {
  OrderReservation,
  type OrderReservationProps,
} from './order-reservation';

function reservationWith(changes: Partial<OrderReservationProps> = {}) {
  return new OrderReservation({
    reference: 'ORD-7K3M9QX2TV',
    status: 'PENDING',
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
});
