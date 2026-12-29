import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ProductVariantEntity } from '../../../products/infrastructure/persistence/product-variant.entity';
import type { VariantRepository } from '../../application/ports/variant.repository';
import type { SellableVariant } from '../../domain/sellable-variant';

@Injectable()
export class TypeOrmVariantRepository implements VariantRepository {
  constructor(
    @InjectRepository(ProductVariantEntity)
    private readonly repository: Repository<ProductVariantEntity>,
  ) {}

  async findSellableByIds(ids: readonly string[]): Promise<SellableVariant[]> {
    const entities = await this.repository.find({
      where: { id: In(ids), product: { isActive: true } },
      relations: { product: true },
    });

    return entities.map(({ id, sku, size, product }) => ({
      id,
      sku,
      size,
      productName: product.name,
      priceInCents: product.priceInCents,
    }));
  }
}
