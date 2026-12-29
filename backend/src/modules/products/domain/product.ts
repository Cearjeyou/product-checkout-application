import type { ProductImage } from './product-image';
import type { ProductVariant } from './product-variant';

export interface ProductProps {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly priceInCents: number;
  readonly currency: string;
  readonly images: readonly ProductImage[];
  readonly variants: readonly ProductVariant[];
}

export class Product {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly priceInCents: number;
  readonly currency: string;
  readonly images: readonly ProductImage[];
  readonly variants: readonly ProductVariant[];

  constructor(props: ProductProps) {
    this.id = props.id;
    this.name = props.name;
    this.description = props.description;
    this.priceInCents = props.priceInCents;
    this.currency = props.currency;
    this.images = props.images;
    this.variants = props.variants;
  }

  get availableVariants(): readonly ProductVariant[] {
    return this.variants.filter((variant) => !variant.isSoldOut);
  }

  get availableUnits(): number {
    return this.variants.reduce(
      (total, variant) => total + variant.availableUnits,
      0,
    );
  }

  get isSoldOut(): boolean {
    return this.availableUnits === 0;
  }
}
