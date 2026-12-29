import { Column, Entity, PrimaryColumn } from 'typeorm';
import { bigintTransformer } from '../../../../shared/infrastructure/database/bigint.transformer';

@Entity('products')
export class ProductEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  description: string;

  @Column({
    name: 'price_in_cents',
    type: 'bigint',
    transformer: bigintTransformer,
  })
  priceInCents: number;

  @Column({ type: 'varchar' })
  currency: string;

  @Column({ name: 'is_active', type: 'boolean' })
  isActive: boolean;
}
