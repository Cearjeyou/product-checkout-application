import type { Result } from '../../../../shared/domain/result';
import type { CardEncryptionKeyUnavailableError } from '../../domain/errors/card-encryption-key-unavailable.error';
import type { PaymentContractsUnavailableError } from '../../domain/errors/payment-contracts-unavailable.error';
import type { PaymentGatewayUnavailableError } from '../../domain/errors/payment-gateway-unavailable.error';
import type { GatewayPayment } from '../../domain/gateway-payment';
import type { PaymentContracts } from '../../domain/payment-contracts';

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
  findContracts(): Promise<
    Result<PaymentContracts, PaymentContractsUnavailableError>
  >;
  findCardEncryptionKey(): Promise<
    Result<string, CardEncryptionKeyUnavailableError>
  >;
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
