import { err, ok, type Result } from '../../../shared/domain/result';
import type { CardBrand } from './card-brand';
import { OrderNotPayableError } from './errors/order-not-payable.error';
import { PaymentAlreadySentError } from './errors/payment-already-sent.error';
import { PaymentInProgressError } from './errors/payment-in-progress.error';
import type { GatewayPayment } from './gateway-payment';
import { OrderStatus } from './order-status';
import { TransactionStatus } from './transaction-status';

const CHARGE_WINDOW_IN_MS = 30_000;
const SEARCH_WINDOW_IN_MS = 120_000;
const NOT_FOUND_MESSAGE = 'The payment gateway has no payment with this number';

export interface PaymentOrder {
  readonly reference: string;
  readonly status: OrderStatus;
  readonly expiresAt: Date;
  readonly customerEmail: string;
}

export interface PaymentAttempt {
  readonly order: PaymentOrder;
  readonly reference: string;
  readonly amountInCents: number;
  readonly currency: string;
}

export interface PaymentProps extends PaymentAttempt {
  readonly status: TransactionStatus;
  readonly installments?: number;
  readonly cardBrand?: CardBrand;
  readonly cardLastFour?: string;
  readonly submittedAt?: Date;
  readonly gatewayTransactionId?: string;
  readonly gatewayStatus?: string;
  readonly gatewayStatusMessage?: string;
  readonly finalizedAt?: Date;
}

export class Payment {
  constructor(private readonly props: PaymentProps) {}

  static retry(
    attempt: PaymentAttempt,
    hasPendingPayment: boolean,
    now: Date,
  ): Result<Payment, OrderNotPayableError | PaymentInProgressError> {
    if (!isPayable(attempt.order, now)) {
      return err(new OrderNotPayableError());
    }

    if (hasPendingPayment) {
      return err(new PaymentInProgressError());
    }

    return ok(new Payment({ ...attempt, status: TransactionStatus.Pending }));
  }

  get orderReference(): string {
    return this.props.order.reference;
  }

  get orderStatus(): OrderStatus {
    return this.props.order.status;
  }

  get customerEmail(): string {
    return this.props.order.customerEmail;
  }

  get reference(): string {
    return this.props.reference;
  }

  get status(): TransactionStatus {
    return this.props.status;
  }

  get amountInCents(): number {
    return this.props.amountInCents;
  }

  get currency(): string {
    return this.props.currency;
  }

  get installments(): number | undefined {
    return this.props.installments;
  }

  get cardBrand(): CardBrand | undefined {
    return this.props.cardBrand;
  }

  get cardLastFour(): string | undefined {
    return this.props.cardLastFour;
  }

  get submittedAt(): Date | undefined {
    return this.props.submittedAt;
  }

  get gatewayTransactionId(): string | undefined {
    return this.props.gatewayTransactionId;
  }

  get gatewayStatus(): string | undefined {
    return this.props.gatewayStatus;
  }

  get gatewayStatusMessage(): string | undefined {
    return this.props.gatewayStatusMessage;
  }

  get finalizedAt(): Date | undefined {
    return this.props.finalizedAt;
  }

  send(
    installments: number,
    now: Date,
  ): Result<Payment, PaymentAlreadySentError | OrderNotPayableError> {
    const { order, status, submittedAt } = this.props;

    if (submittedAt || status !== TransactionStatus.Pending) {
      return err(new PaymentAlreadySentError());
    }

    if (!isPayable(order, now)) {
      return err(new OrderNotPayableError());
    }

    return ok(this.with({ installments, submittedAt: now }));
  }

  update(result: GatewayPayment, now: Date): Payment {
    return this.with({
      status: result.status,
      cardBrand: result.cardBrand ?? this.cardBrand,
      cardLastFour: result.cardLastFour ?? this.cardLastFour,
      gatewayTransactionId: result.id,
      gatewayStatus: result.gatewayStatus,
      gatewayStatusMessage: result.statusMessage,
      finalizedAt:
        result.status === TransactionStatus.Pending ? undefined : now,
    });
  }

  failAsNotFound(now: Date): Payment {
    return this.with({
      status: TransactionStatus.Error,
      gatewayStatusMessage: NOT_FOUND_MESSAGE,
      finalizedAt: now,
    });
  }

  withOrderStatus(status: OrderStatus): Payment {
    return this.with({ order: { ...this.props.order, status } });
  }

  closesOrder(): boolean {
    return (
      this.status === TransactionStatus.Approved &&
      this.orderStatus === OrderStatus.Pending
    );
  }

  needsRefund(): boolean {
    return (
      this.status === TransactionStatus.Approved &&
      this.orderStatus !== OrderStatus.Pending
    );
  }

  isBeingSent(now: Date): boolean {
    return (
      !this.gatewayTransactionId &&
      this.millisecondsSinceSent(now) < CHARGE_WINDOW_IN_MS
    );
  }

  canStillAppear(now: Date): boolean {
    return (
      this.gatewayTransactionId !== undefined ||
      this.millisecondsSinceSent(now) < SEARCH_WINDOW_IN_MS
    );
  }

  hasNewsOver(previous: Payment): boolean {
    return (
      this.status !== previous.status ||
      this.gatewayTransactionId !== previous.gatewayTransactionId
    );
  }

  private millisecondsSinceSent(now: Date): number {
    return now.getTime() - (this.submittedAt ?? now).getTime();
  }

  private with(changes: Partial<PaymentProps>): Payment {
    return new Payment({ ...this.props, ...changes });
  }
}

function isPayable({ status, expiresAt }: PaymentOrder, now: Date): boolean {
  return status === OrderStatus.Pending && expiresAt > now;
}
