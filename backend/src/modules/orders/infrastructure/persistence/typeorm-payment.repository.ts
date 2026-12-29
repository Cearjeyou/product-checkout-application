import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager, IsNull, Not } from 'typeorm';
import { err, ok, type Result } from '../../../../shared/domain/result';
import type {
  PaymentKey,
  PaymentRepository,
  SendPaymentError,
} from '../../application/ports/payment.repository';
import { PaymentAlreadySentError } from '../../domain/errors/payment-already-sent.error';
import { TransactionNotFoundError } from '../../domain/errors/transaction-not-found.error';
import type { Payment } from '../../domain/payment';
import { TransactionStatus } from '../../domain/transaction-status';
import { OrderEntity } from './order.entity';
import { PaymentMapper } from './payment.mapper';
import { TransactionEntity } from './transaction.entity';

@Injectable()
export class TypeOrmPaymentRepository implements PaymentRepository {
  constructor(private readonly dataSource: DataSource) {}

  async find({
    orderReference,
    transactionReference,
  }: PaymentKey): Promise<Payment | undefined> {
    const transaction = await this.dataSource.manager.findOne(
      TransactionEntity,
      {
        where: {
          reference: transactionReference,
          order: { reference: orderReference },
        },
        relations: { order: true },
      },
    );

    return transaction
      ? PaymentMapper.toDomain(transaction, transaction.order)
      : undefined;
  }

  async findWithoutResult(limit: number): Promise<Payment[]> {
    const transactions = await this.dataSource.manager.find(TransactionEntity, {
      where: { status: TransactionStatus.Pending, submittedAt: Not(IsNull()) },
      relations: { order: true },
      order: { submittedAt: 'ASC' },
      take: limit,
    });

    return transactions.map((transaction) =>
      PaymentMapper.toDomain(transaction, transaction.order),
    );
  }

  send(
    key: PaymentKey,
    installments: number,
    now: Date,
  ): Promise<Result<Payment, SendPaymentError>> {
    return this.dataSource.transaction(async (manager) => {
      const payment = await this.lock(manager, key);

      if (!payment) {
        return err(new TransactionNotFoundError());
      }

      const sent = payment.send(installments, now);

      return sent.isOk() ? this.markAsSent(manager, sent.value) : sent;
    });
  }

  async saveResult(payment: Payment): Promise<void> {
    await this.dataSource.manager.update(
      TransactionEntity,
      { reference: payment.reference, status: TransactionStatus.Pending },
      {
        status: payment.status,
        cardBrand: payment.cardBrand ?? null,
        cardLastFour: payment.cardLastFour ?? null,
        gatewayTransactionId: payment.gatewayTransactionId ?? null,
        gatewayStatus: payment.gatewayStatus ?? null,
        gatewayStatusMessage: payment.gatewayStatusMessage ?? null,
        finalizedAt: payment.finalizedAt ?? null,
        updatedAt: () => 'now()',
      },
    );
  }

  private async lock(
    manager: EntityManager,
    { orderReference, transactionReference }: PaymentKey,
  ): Promise<Payment | undefined> {
    const order = await manager.findOne(OrderEntity, {
      where: { reference: orderReference },
      lock: { mode: 'pessimistic_write' },
    });

    if (!order) {
      return undefined;
    }

    const transaction = await manager.findOneBy(TransactionEntity, {
      reference: transactionReference,
      orderId: order.id,
    });

    return transaction ? PaymentMapper.toDomain(transaction, order) : undefined;
  }

  private async markAsSent(
    manager: EntityManager,
    payment: Payment,
  ): Promise<Result<Payment, PaymentAlreadySentError>> {
    const { affected } = await manager.update(
      TransactionEntity,
      {
        reference: payment.reference,
        status: TransactionStatus.Pending,
        submittedAt: IsNull(),
      },
      {
        installments: payment.installments,
        submittedAt: payment.submittedAt,
        updatedAt: () => 'now()',
      },
    );

    return affected === 1 ? ok(payment) : err(new PaymentAlreadySentError());
  }
}
