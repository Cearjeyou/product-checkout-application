import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { bigintTransformer } from '../../../../shared/infrastructure/database/bigint.transformer';
import type { CardBrand } from '../../domain/card-brand';
import type { TransactionStatus } from '../../domain/transaction-status';
import { OrderEntity } from './order.entity';

@Entity('transactions')
export class TransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @ManyToOne(() => OrderEntity)
  @JoinColumn({ name: 'order_id' })
  order: Relation<OrderEntity>;

  @Column({ type: 'text' })
  reference: string;

  @Column({ name: 'idempotency_key', type: 'uuid' })
  idempotencyKey: string;

  @Column({ type: 'text' })
  status: TransactionStatus;

  @Column({
    name: 'amount_in_cents',
    type: 'bigint',
    transformer: bigintTransformer,
  })
  amountInCents: number;

  @Column({ type: 'varchar' })
  currency: string;

  @Column({ type: 'smallint', nullable: true })
  installments: number | null;

  @Column({ name: 'card_brand', type: 'text', nullable: true })
  cardBrand: CardBrand | null;

  @Column({ name: 'card_last_four', type: 'varchar', nullable: true })
  cardLastFour: string | null;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ name: 'gateway_transaction_id', type: 'text', nullable: true })
  gatewayTransactionId: string | null;

  @Column({ name: 'gateway_status', type: 'text', nullable: true })
  gatewayStatus: string | null;

  @Column({ name: 'gateway_status_message', type: 'text', nullable: true })
  gatewayStatusMessage: string | null;

  @Column({ name: 'finalized_at', type: 'timestamptz', nullable: true })
  finalizedAt: Date | null;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
