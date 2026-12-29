import type { Result } from '../../../../shared/domain/result';
import type { PaymentGatewayUnavailableError } from '../../domain/errors/payment-gateway-unavailable.error';
import type { GatewayPayment } from '../../domain/gateway-payment';

export interface PaymentCharge {
  readonly reference: string;
  readonly amountInCents: number;
  readonly currency: string;
  readonly customerEmail: string;
  readonly installments: number;
  readonly cardToken: string;
  readonly acceptanceToken: string;
  readonly personalDataAuthToken: string;
}

export interface PaymentGateway {
  charge(
    charge: PaymentCharge,
  ): Promise<Result<GatewayPayment, PaymentGatewayUnavailableError>>;
  findById(
    id: string,
  ): Promise<
    Result<GatewayPayment | undefined, PaymentGatewayUnavailableError>
  >;
  findByReference(
    reference: string,
  ): Promise<
    Result<GatewayPayment | undefined, PaymentGatewayUnavailableError>
  >;
}

export const PAYMENT_GATEWAY = Symbol('PaymentGateway');
