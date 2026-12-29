import { DomainError } from '../../../../shared/domain/domain-error';
import { DomainErrorKind } from '../../../../shared/domain/domain-error-kind';
import { OrderErrorCode } from './orders-error-code';

export class PaymentGatewayUnavailableError extends DomainError {
  readonly code = OrderErrorCode.PaymentGatewayUnavailable;
  readonly kind = DomainErrorKind.Unavailable;

  constructor() {
    super('The payment gateway did not answer, the payment is being verified');
  }
}
