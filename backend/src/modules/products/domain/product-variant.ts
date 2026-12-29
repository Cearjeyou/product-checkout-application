import type { Stock } from './stock';

export class ProductVariant {
  constructor(
    readonly id: string,
    readonly size: string,
    private readonly stock?: Stock,
  ) {}

  get availableUnits(): number {
    return this.stock?.availableUnits ?? 0;
  }

  get isSoldOut(): boolean {
    return this.availableUnits === 0;
  }
}
