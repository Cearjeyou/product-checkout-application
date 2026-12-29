import { Payment, type PaymentOrder } from '../../domain/payment';
import type { OrderEntity } from './order.entity';
import type { TransactionEntity } from './transaction.entity';

export class PaymentMapper {
  static toDomain(transaction: TransactionEntity, order: OrderEntity): Payment {
    return new Payment({
      order: PaymentMapper.toOrder(order),
      reference: transaction.reference,
      status: transaction.status,
      amountInCents: transaction.amountInCents,
      currency: transaction.currency,
      installments: transaction.installments ?? undefined,
      cardBrand: transaction.cardBrand ?? undefined,
      cardLastFour: transaction.cardLastFour ?? undefined,
      submittedAt: transaction.submittedAt ?? undefined,
      gatewayTransactionId: transaction.gatewayTransactionId ?? undefined,
      gatewayStatus: transaction.gatewayStatus ?? undefined,
      gatewayStatusMessage: transaction.gatewayStatusMessage ?? undefined,
      finalizedAt: transaction.finalizedAt ?? undefined,
    });
  }

  static toOrder(order: OrderEntity): PaymentOrder {
    return {
      reference: order.reference,
      status: order.status,
      expiresAt: order.expiresAt,
      customerEmail: order.customerEmail,
    };
  }
}
