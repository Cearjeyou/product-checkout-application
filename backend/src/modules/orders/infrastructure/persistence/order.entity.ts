import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintTransformer } from '../../../../shared/infrastructure/database/bigint.transformer';
import type { OrderStatus } from '../../domain/order-status';

@Entity('orders')
export class OrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  reference: string;

  @Column({ name: 'idempotency_key', type: 'uuid' })
  idempotencyKey: string;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId: string;

  @Column({ name: 'customer_email', type: 'varchar' })
  customerEmail: string;

  @Column({ type: 'text' })
  status: OrderStatus;

  @Column({ name: 'terms_accepted_at', type: 'timestamptz' })
  termsAcceptedAt: Date;

  @Column({
    name: 'subtotal_in_cents',
    type: 'bigint',
    transformer: bigintTransformer,
  })
  subtotalInCents: number;

  @Column({
    name: 'base_fee_in_cents',
    type: 'bigint',
    transformer: bigintTransformer,
  })
  baseFeeInCents: number;

  @Column({
    name: 'delivery_fee_in_cents',
    type: 'bigint',
    transformer: bigintTransformer,
  })
  deliveryFeeInCents: number;

  @Column({
    name: 'total_in_cents',
    type: 'bigint',
    transformer: bigintTransformer,
  })
  totalInCents: number;

  @Column({ type: 'varchar' })
  currency: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
