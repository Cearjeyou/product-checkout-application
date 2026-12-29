export class Stock {
  constructor(
    readonly quantity: number,
    readonly reservedQuantity: number,
  ) {}

  get availableUnits(): number {
    return this.quantity - this.reservedQuantity;
  }
}
