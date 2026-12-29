import { Injectable } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { ResolvePaymentsUseCase } from '../../application/use-cases/resolve-payments.use-case';

const INTERVAL_IN_MS = 3_000;

@Injectable()
export class ResolvePaymentsTask {
  private isRunning = false;

  constructor(private readonly resolvePayments: ResolvePaymentsUseCase) {}

  @Interval(INTERVAL_IN_MS)
  async run(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;

    try {
      await this.resolvePayments.execute();
    } finally {
      this.isRunning = false;
    }
  }
}
