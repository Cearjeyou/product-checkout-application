import {
  Column,
  Entity,
  OneToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { StockEntity } from './stock.entity';

@Entity('product_variants')
export class ProductVariantEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @Column({ type: 'text' })
  size: string;

  @OneToOne(() => StockEntity, (stock) => stock.variant)
  stock: Relation<StockEntity> | null;
}
