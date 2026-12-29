import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('product_images')
export class ProductImageEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @Column({ name: 'image_key', type: 'text' })
  imageKey: string;

  @Column({ name: 'alt_text', type: 'text' })
  altText: string;

  @Column({ type: 'smallint' })
  position: number;

  @Column({ type: 'integer' })
  width: number;

  @Column({ type: 'integer' })
  height: number;
}
