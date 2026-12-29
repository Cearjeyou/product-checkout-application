import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { ProductEntity } from './product.entity';
import { StockEntity } from './stock.entity';

@Entity('product_variants')
export class ProductVariantEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @Column({ type: 'text' })
  sku: string;

  @Column({ type: 'text' })
  size: string;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: 'product_id' })
  product: Relation<ProductEntity>;

  @OneToOne(() => StockEntity, (stock) => stock.variant)
  stock: Relation<StockEntity> | null;
}
