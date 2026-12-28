import { Injectable, Logger } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { DataSource } from 'typeorm';

@Injectable()
export class DatabaseHealthIndicator {
  private readonly logger = new Logger(DatabaseHealthIndicator.name);

  constructor(
    private readonly indicators: HealthIndicatorService,
    private readonly dataSource: DataSource,
  ) {}

  isHealthy(key: string) {
    return this.indicators
      .check(key)
      .attempt(() => this.ping())
      .withTimeout('1s');
  }

  private async ping(): Promise<void> {
    try {
      await this.dataSource.query('SELECT 1');
    } catch (error) {
      this.logger.error('The database did not answer the health check', error);
      throw new Error('Database is not available');
    }
  }
}
