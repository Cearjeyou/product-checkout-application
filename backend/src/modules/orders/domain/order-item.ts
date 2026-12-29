export interface OrderItemProps {
  readonly variantId: string;
  readonly productName: string;
  readonly sku: string;
  readonly size: string;
  readonly quantity: number;
  readonly unitPriceInCents: number;
}

export class OrderItem {
  readonly variantId: string;
  readonly productName: string;
  readonly sku: string;
  readonly size: string;
  readonly quantity: number;
  readonly unitPriceInCents: number;

  constructor(props: OrderItemProps) {
    this.variantId = props.variantId;
    this.productName = props.productName;
    this.sku = props.sku;
    this.size = props.size;
    this.quantity = props.quantity;
    this.unitPriceInCents = props.unitPriceInCents;
  }

  get totalInCents(): number {
    return this.quantity * this.unitPriceInCents;
  }
}
