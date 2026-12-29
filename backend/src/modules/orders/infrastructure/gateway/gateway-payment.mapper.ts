import { z } from 'zod';
import { CardBrand } from '../../domain/card-brand';
import type { GatewayPayment } from '../../domain/gateway-payment';
import { TransactionStatus } from '../../domain/transaction-status';

const STATUS_BY_GATEWAY_STATUS: Partial<Record<string, TransactionStatus>> = {
  APPROVED: TransactionStatus.Approved,
  DECLINED: TransactionStatus.Declined,
  VOIDED: TransactionStatus.Error,
  ERROR: TransactionStatus.Error,
};

const cardSchema = z.object({
  brand: z.enum(CardBrand).optional().catch(undefined),
  last_four: z
    .string()
    .regex(/^\d{4}$/)
    .optional()
    .catch(undefined),
});

export const gatewayPaymentSchema = z.object({
  id: z.string().min(1),
  reference: z.string(),
  status: z.string().min(1),
  status_message: z.string().nullish(),
  payment_method: cardSchema
    .extend({ extra: cardSchema.optional().catch(undefined) })
    .optional()
    .catch(undefined),
});

export type GatewayPaymentBody = z.infer<typeof gatewayPaymentSchema>;

export class GatewayPaymentMapper {
  static toDomain(body: GatewayPaymentBody): GatewayPayment {
    const card = body.payment_method;

    return {
      id: body.id,
      status:
        STATUS_BY_GATEWAY_STATUS[body.status] ?? TransactionStatus.Pending,
      gatewayStatus: body.status,
      statusMessage: body.status_message ?? undefined,
      cardBrand: card?.extra?.brand ?? card?.brand,
      cardLastFour: card?.extra?.last_four ?? card?.last_four,
    };
  }
}
