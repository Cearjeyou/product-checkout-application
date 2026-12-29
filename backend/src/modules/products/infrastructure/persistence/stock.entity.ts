import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { ProductVariantEntity } from './product-variant.entity';

@Entity('stocks')
export class StockEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ type: 'integer' })
  quantity: number;

  @Column({ name: 'reserved_quantity', type: 'integer' })
  reservedQuantity: number;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToOne(() => ProductVariantEntity, (variant) => variant.stock)
  @JoinColumn({ name: 'product_variant_id' })
  variant: Relation<ProductVariantEntity>;
}
