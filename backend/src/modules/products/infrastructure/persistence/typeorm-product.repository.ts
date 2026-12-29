import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type {
  ProductPageRequest,
  ProductRepository,
} from '../../application/ports/product.repository';
import type { Product } from '../../domain/product';
import type { ProductPage } from '../../domain/product-page';
import { ProductImageEntity } from './product-image.entity';
import { ProductVariantEntity } from './product-variant.entity';
import { ProductEntity } from './product.entity';
import { ProductMapper } from './product.mapper';

@Injectable()
export class TypeOrmProductRepository implements ProductRepository {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly products: Repository<ProductEntity>,
    @InjectRepository(ProductVariantEntity)
    private readonly variants: Repository<ProductVariantEntity>,
    @InjectRepository(ProductImageEntity)
    private readonly images: Repository<ProductImageEntity>,
  ) {}

  async findActivePage({
    limit,
    offset,
  }: ProductPageRequest): Promise<ProductPage> {
    const [entities, total] = await this.products.findAndCount({
      where: { isActive: true },
      order: { name: 'ASC', id: 'ASC' },
      take: limit,
      skip: offset,
    });

    return { products: await this.toDomain(entities), total };
  }

  async findActiveById(id: string): Promise<Product | undefined> {
    const entity = await this.products.findOneBy({ id, isActive: true });
    const [product] = await this.toDomain(entity ? [entity] : []);

    return product;
  }

  private async toDomain(entities: ProductEntity[]): Promise<Product[]> {
    if (entities.length === 0) {
      return [];
    }

    const productId = In(entities.map(({ id }) => id));
    const [variants, images] = await Promise.all([
      this.variants.find({
        where: { productId },
        relations: { stock: true },
        order: { size: 'ASC' },
      }),
      this.images.find({ where: { productId }, order: { position: 'ASC' } }),
    ]);

    return entities.map((entity) =>
      ProductMapper.toDomain(
        entity,
        variants.filter((variant) => variant.productId === entity.id),
        images.filter((image) => image.productId === entity.id),
      ),
    );
  }
}
