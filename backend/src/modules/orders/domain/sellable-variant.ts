export interface SellableVariant {
  readonly id: string;
  readonly sku: string;
  readonly size: string;
  readonly productName: string;
  readonly priceInCents: number;
}
