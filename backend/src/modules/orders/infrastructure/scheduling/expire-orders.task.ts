import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { ExpireOrdersUseCase } from '../../application/use-cases/expire-orders.use-case';

const INTERVAL_IN_MS = 60_000;

@Injectable()
export class ExpireOrdersTask {
  private readonly logger = new Logger(ExpireOrdersTask.name);
  private isRunning = false;

  constructor(private readonly expireOrders: ExpireOrdersUseCase) {}

  @Interval(INTERVAL_IN_MS)
  async run(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;

    try {
      for (const {
        orderReference,
        cause,
      } of await this.expireOrders.execute()) {
        this.logger.error(
          `Order ${orderReference} could not be expired`,
          cause instanceof Error ? cause.stack : cause,
        );
      }
    } finally {
      this.isRunning = false;
    }
  }
}
