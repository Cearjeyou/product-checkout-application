import { err, ok, type Result } from '../../../shared/domain/result';
import { OrderNotCancellableError } from './errors/order-not-cancellable.error';
import { PaymentInProgressError } from './errors/payment-in-progress.error';
import { OrderStatus } from './order-status';

export interface OrderReservationProps {
  readonly reference: string;
  readonly status: OrderStatus;
  readonly expiresAt: Date;
  readonly hasPaymentInProcess: boolean;
}

export class OrderReservation {
  constructor(private readonly props: OrderReservationProps) {}

  get reference(): string {
    return this.props.reference;
  }

  get status(): OrderStatus {
    return this.props.status;
  }

  cancel(): Result<
    OrderReservation,
    OrderNotCancellableError | PaymentInProgressError
  > {
    if (this.status === OrderStatus.Cancelled) {
      return ok(this);
    }

    if (this.status !== OrderStatus.Pending) {
      return err(new OrderNotCancellableError());
    }

    if (this.props.hasPaymentInProcess) {
      return err(new PaymentInProgressError());
    }

    return ok(this.withStatus(OrderStatus.Cancelled));
  }

  expire(now: Date): OrderReservation {
    const { status, expiresAt, hasPaymentInProcess } = this.props;
    const canExpire =
      status === OrderStatus.Pending &&
      expiresAt <= now &&
      !hasPaymentInProcess;

    return canExpire ? this.withStatus(OrderStatus.Expired) : this;
  }

  private withStatus(status: OrderStatus): OrderReservation {
    return new OrderReservation({ ...this.props, status });
  }
}
