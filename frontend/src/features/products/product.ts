export interface ProductImage {
  url: string;
  altText: string;
  width: number;
  height: number;
}

export interface ProductVariantSummary {
  id: string;
  size: string;
}

export interface ProductVariant extends ProductVariantSummary {
  availableUnits: number;
  isSoldOut: boolean;
}

export interface ProductSummary {
  id: string;
  name: string;
  priceInCents: number;
  currency: string;
  availableUnits: number;
  isSoldOut: boolean;
  images: ProductImage[];
  variants: ProductVariantSummary[];
}

export interface Product extends Omit<ProductSummary, 'variants'> {
  description: string;
  variants: ProductVariant[];
}

export interface ProductList {
  data: ProductSummary[];
  total: number;
}
