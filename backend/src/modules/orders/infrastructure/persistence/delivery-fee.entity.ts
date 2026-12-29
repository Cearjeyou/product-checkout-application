import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintTransformer } from '../../../../shared/infrastructure/database/bigint.transformer';

@Entity('delivery_fees')
export class DeliveryFeeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'shipping_zone_id', type: 'uuid' })
  shippingZoneId: string;

  @Column({
    name: 'amount_in_cents',
    type: 'bigint',
    transformer: bigintTransformer,
  })
  amountInCents: number;

  @Column({ name: 'valid_from', type: 'timestamptz' })
  validFrom: Date;

  @Column({ name: 'valid_to', type: 'timestamptz', nullable: true })
  validTo: Date | null;
}
