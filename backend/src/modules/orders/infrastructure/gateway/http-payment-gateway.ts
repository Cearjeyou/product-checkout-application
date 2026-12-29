import { createHash } from 'node:crypto';
import type { HttpService } from '@nestjs/axios';
import { Logger } from '@nestjs/common';
import { isAxiosError, type AxiosResponse } from 'axios';
import { firstValueFrom, type Observable } from 'rxjs';
import { z } from 'zod';
import { err, ok, type Result } from '../../../../shared/domain/result';
import type {
  PaymentCharge,
  PaymentGateway,
} from '../../application/ports/payment-gateway';
import { CardEncryptionKeyUnavailableError } from '../../domain/errors/card-encryption-key-unavailable.error';
import { PaymentContractsUnavailableError } from '../../domain/errors/payment-contracts-unavailable.error';
import { PaymentGatewayUnavailableError } from '../../domain/errors/payment-gateway-unavailable.error';
import type { GatewayPayment } from '../../domain/gateway-payment';
import type {
  PaymentContract,
  PaymentContracts,
} from '../../domain/payment-contracts';
import { TransactionStatus } from '../../domain/transaction-status';
import {
  GatewayPaymentMapper,
  gatewayPaymentSchema,
} from './gateway-payment.mapper';

const CHARGE_TIMEOUT_IN_MS = 20_000;
const QUERY_TIMEOUT_IN_MS = 10_000;
const REJECTED_STATUSES = [400, 401, 403, 404, 422];

const paymentBodySchema = z.object({ data: gatewayPaymentSchema });
const paymentListBodySchema = z.object({ data: z.array(gatewayPaymentSchema) });
const contractSchema = z.object({
  permalink: z.url({ protocol: /^https$/ }),
  acceptance_token: z.string().min(1),
});
const contractsBodySchema = z.object({
  data: z.object({
    presigned_acceptance: contractSchema,
    presigned_personal_data_auth: contractSchema,
  }),
});
const encryptionKeyBodySchema = z.object({
  data: z.object({ publicKey: z.string().min(1) }),
});
const errorBodySchema = z.object({
  error: z.object({
    type: z.string().optional(),
    reason: z.string().optional(),
    messages: z.record(z.string(), z.unknown()).optional(),
  }),
});

type Answer = Pick<AxiosResponse<unknown>, 'status' | 'data'>;
type Unavailable = PaymentGatewayUnavailableError;

export class HttpPaymentGateway implements PaymentGateway {
  private readonly logger = new Logger(HttpPaymentGateway.name);

  constructor(
    private readonly http: HttpService,
    private readonly integritySecret: string,
    private readonly publicKey: string,
  ) {}

  async findContracts(): Promise<
    Result<PaymentContracts, PaymentContractsUnavailableError>
  > {
    const action = 'Query of the contracts';
    const answer = await this.send(
      action,
      this.http.get<unknown>('/merchants/info', {
        headers: {
          Authorization: null,
          'x-merchant-public-key': this.publicKey,
        },
        signal: AbortSignal.timeout(QUERY_TIMEOUT_IN_MS),
      }),
    );

    return answer
      .andThen((received) => this.read(action, received, contractsBodySchema))
      .map(({ data }) => ({
        terms: toContract(data.presigned_acceptance),
        personalData: toContract(data.presigned_personal_data_auth),
      }))
      .mapErr(() => new PaymentContractsUnavailableError());
  }

  async findCardEncryptionKey(): Promise<
    Result<string, CardEncryptionKeyUnavailableError>
  > {
    const action = 'Query of the card encryption key';
    const answer = await this.send(
      action,
      this.http.get<unknown>('/tokens/keys/tokenization', {
        headers: { Authorization: `Bearer ${this.publicKey}` },
        signal: AbortSignal.timeout(QUERY_TIMEOUT_IN_MS),
      }),
    );

    return answer
      .andThen((received) =>
        this.read(action, received, encryptionKeyBodySchema),
      )
      .map(({ data }) => data.publicKey)
      .mapErr(() => new CardEncryptionKeyUnavailableError());
  }

  async charge(
    charge: PaymentCharge,
  ): Promise<Result<GatewayPayment, Unavailable>> {
    const action = `Charge of ${charge.reference}`;
    const answer = await this.send(
      action,
      this.http.post<unknown>('/transactions', this.toBody(charge), {
        signal: AbortSignal.timeout(CHARGE_TIMEOUT_IN_MS),
      }),
    );

    return answer.andThen((received) =>
      REJECTED_STATUSES.includes(received.status)
        ? this.toRejection(action, received)
        : this.toPayment(action, received),
    );
  }

  async findById(
    id: string,
  ): Promise<Result<GatewayPayment | undefined, Unavailable>> {
    const action = `Query of payment ${id}`;
    const answer = await this.send(
      action,
      this.http.get<unknown>(`/transactions/${encodeURIComponent(id)}`, {
        signal: AbortSignal.timeout(QUERY_TIMEOUT_IN_MS),
      }),
    );

    return answer.andThen((received) =>
      received.status === 404
        ? ok(undefined)
        : this.toPayment(action, received),
    );
  }

  async findByReference(
    reference: string,
  ): Promise<Result<GatewayPayment | undefined, Unavailable>> {
    const action = `Search of ${reference}`;
    const answer = await this.send(
      action,
      this.http.get<unknown>('/transactions', {
        params: { reference },
        signal: AbortSignal.timeout(QUERY_TIMEOUT_IN_MS),
      }),
    );

    return answer
      .andThen((received) => this.read(action, received, paymentListBodySchema))
      .map(({ data }) => data.find((body) => body.reference === reference))
      .map((body) => body && GatewayPaymentMapper.toDomain(body));
  }

  private async send(
    action: string,
    request: Observable<Answer>,
  ): Promise<Result<Answer, Unavailable>> {
    try {
      return ok(await firstValueFrom(request));
    } catch (error) {
      const cause = isAxiosError(error) ? error.code : undefined;

      return this.unavailable(action, cause ?? 'unknown error');
    }
  }

  private toPayment(
    action: string,
    answer: Answer,
  ): Result<GatewayPayment, Unavailable> {
    return this.read(action, answer, paymentBodySchema).map(({ data }) =>
      GatewayPaymentMapper.toDomain(data),
    );
  }

  private toRejection(
    action: string,
    { status, data }: Answer,
  ): Result<GatewayPayment, Unavailable> {
    const error = errorBodySchema.safeParse(data).data?.error;
    const fields = Object.keys(error?.messages ?? {});
    const detail = [`HTTP ${status}`, error?.type, ...fields]
      .filter(Boolean)
      .join(' ');

    if (fields.includes('reference')) {
      return this.unavailable(action, detail);
    }

    this.logger.warn(`${action} rejected: ${detail}`);

    return ok({ status: TransactionStatus.Error, statusMessage: detail });
  }

  private read<T>(
    action: string,
    { status, data }: Answer,
    schema: z.ZodType<T>,
  ): Result<T, Unavailable> {
    const body = schema.safeParse(data);

    return status >= 200 && status < 300 && body.success
      ? ok(body.data)
      : this.unavailable(action, `unexpected answer, HTTP ${status}`);
  }

  private unavailable(
    action: string,
    detail: string,
  ): Result<never, Unavailable> {
    this.logger.warn(`${action} not confirmed: ${detail}`);

    return err(new PaymentGatewayUnavailableError());
  }

  private toBody(charge: PaymentCharge): object {
    return {
      acceptance_token: charge.acceptanceToken,
      accept_personal_auth: charge.personalDataAuthToken,
      amount_in_cents: charge.amountInCents,
      currency: charge.currency,
      customer_email: charge.customerEmail,
      reference: charge.reference,
      signature: this.sign(charge),
      payment_method: {
        type: 'CARD',
        token: charge.cardToken,
        installments: charge.installments,
      },
    };
  }

  private sign({ reference, amountInCents, currency }: PaymentCharge): string {
    return createHash('sha256')
      .update(`${reference}${amountInCents}${currency}${this.integritySecret}`)
      .digest('hex');
  }
}

function toContract({
  permalink,
  acceptance_token: token,
}: z.infer<typeof contractSchema>): PaymentContract {
  return { url: permalink, token };
}
