import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { bigintTransformer } from '../../../../shared/infrastructure/database/bigint.transformer';

@Entity('order_items')
export class OrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @Column({ name: 'product_variant_id', type: 'uuid' })
  variantId: string;

  @Column({ name: 'product_name', type: 'text' })
  productName: string;

  @Column({ name: 'variant_sku', type: 'text' })
  sku: string;

  @Column({ name: 'variant_size', type: 'text' })
  size: string;

  @Column({ type: 'integer' })
  quantity: number;

  @Column({
    name: 'unit_price_in_cents',
    type: 'bigint',
    transformer: bigintTransformer,
  })
  unitPriceInCents: number;
}
