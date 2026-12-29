import type { SellableVariant } from '../../domain/sellable-variant';

export interface VariantRepository {
  findSellableByIds(ids: readonly string[]): Promise<SellableVariant[]>;
}

export const VARIANT_REPOSITORY = Symbol('VariantRepository');
