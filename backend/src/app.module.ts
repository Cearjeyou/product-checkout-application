import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { envSchema } from './config/env.schema';
import { HealthModule } from './modules/health/health.module';
import { LocationsModule } from './modules/locations/locations.module';
import { OrdersModule } from './modules/orders/orders.module';
import { ProductsModule } from './modules/products/products.module';
import { DatabaseModule } from './shared/infrastructure/database/database.module';
import { RATE_LIMIT } from './shared/infrastructure/http/rate-limits';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot({
      throttlers: [RATE_LIMIT],
      errorMessage: 'Too many requests',
    }),
    DatabaseModule,
    HealthModule,
    LocationsModule,
    OrdersModule,
    ProductsModule,
  ],
  providers: [
    ThrottlerGuard,
    { provide: APP_GUARD, useExisting: ThrottlerGuard },
  ],
})
export class AppModule {}
