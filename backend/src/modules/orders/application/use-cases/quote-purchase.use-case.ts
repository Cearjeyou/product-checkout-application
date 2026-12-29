import {
  err,
  ok,
  ResultAsync,
  type Result,
} from '../../../../shared/domain/result';
import { CityNotFoundError } from '../../domain/errors/city-not-found.error';
import type { VariantNotFoundError } from '../../domain/errors/variant-not-found.error';
import type { OrderFees } from '../../domain/order-fees';
import type { PurchaseLine } from '../../domain/purchase';
import { Quote } from '../../domain/quote';
import type { FeeRepository } from '../ports/fee.repository';
import type { VariantRepository } from '../ports/variant.repository';

export interface QuotePurchaseQuery {
  readonly cityId: string;
  readonly lines: readonly PurchaseLine[];
}

export type QuotePurchaseError = CityNotFoundError | VariantNotFoundError;

export class QuotePurchaseUseCase {
  constructor(
    private readonly variants: VariantRepository,
    private readonly fees: FeeRepository,
  ) {}

  execute({
    cityId,
    lines,
  }: QuotePurchaseQuery): Promise<Result<Quote, QuotePurchaseError>> {
    return new ResultAsync(this.findFees(cityId))
      .andThen((fees) => this.quote(lines, fees))
      .toPromise();
  }

  private async findFees(
    cityId: string,
  ): Promise<Result<OrderFees, CityNotFoundError>> {
    const fees = await this.fees.findByCityId(cityId, new Date());

    return fees ? ok(fees) : err(new CityNotFoundError());
  }

  private async quote(
    lines: readonly PurchaseLine[],
    fees: OrderFees,
  ): Promise<Result<Quote, VariantNotFoundError>> {
    const variants = await this.variants.findSellableByIds(
      lines.map(({ variantId }) => variantId),
    );

    return Quote.of({ lines, variants, fees });
  }
}
