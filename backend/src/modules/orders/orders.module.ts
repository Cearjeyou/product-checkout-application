import { HttpModule, HttpService } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../../config/env.schema';
import { CityEntity } from '../locations/infrastructure/persistence/city.entity';
import { DepartmentEntity } from '../locations/infrastructure/persistence/department.entity';
import { ProductVariantEntity } from '../products/infrastructure/persistence/product-variant.entity';
import { StockEntity } from '../products/infrastructure/persistence/stock.entity';
import {
  FEE_REPOSITORY,
  type FeeRepository,
} from './application/ports/fee.repository';
import {
  ORDER_REPOSITORY,
  type OrderRepository,
} from './application/ports/order.repository';
import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from './application/ports/payment-gateway';
import {
  PAYMENT_REPOSITORY,
  type PaymentRepository,
} from './application/ports/payment.repository';
import {
  REFERENCE_GENERATOR,
  type ReferenceGenerator,
} from './application/ports/reference.generator';
import {
  VARIANT_REPOSITORY,
  type VariantRepository,
} from './application/ports/variant.repository';
import { CancelOrderUseCase } from './application/use-cases/cancel-order.use-case';
import { CreateOrderUseCase } from './application/use-cases/create-order.use-case';
import { ExpireOrdersUseCase } from './application/use-cases/expire-orders.use-case';
import { GetCardEncryptionKeyUseCase } from './application/use-cases/get-card-encryption-key.use-case';
import { GetOrderCustomerUseCase } from './application/use-cases/get-order-customer.use-case';
import { GetOrderDeliveryUseCase } from './application/use-cases/get-order-delivery.use-case';
import { GetOrderUseCase } from './application/use-cases/get-order.use-case';
import { GetPaymentContractsUseCase } from './application/use-cases/get-payment-contracts.use-case';
import { GetPaymentUseCase } from './application/use-cases/get-payment.use-case';
import { PayTransactionUseCase } from './application/use-cases/pay-transaction.use-case';
import { QuotePurchaseUseCase } from './application/use-cases/quote-purchase.use-case';
import { ResolvePaymentsUseCase } from './application/use-cases/resolve-payments.use-case';
import { RetryPaymentUseCase } from './application/use-cases/retry-payment.use-case';
import { HttpPaymentGateway } from './infrastructure/gateway/http-payment-gateway';
import { createPaymentGatewayHttpOptions } from './infrastructure/gateway/payment-gateway-http.options';
import { OrderAccessToken } from './infrastructure/http/order-access-token';
import { OrderCustomerController } from './infrastructure/http/order-customer.controller';
import { OrderDeliveryController } from './infrastructure/http/order-delivery.controller';
import { OrdersController } from './infrastructure/http/orders.controller';
import { PaymentContractsController } from './infrastructure/http/payment-contracts.controller';
import { PaymentGatewayController } from './infrastructure/http/payment-gateway.controller';
import { QuotesController } from './infrastructure/http/quotes.controller';
import { TransactionsController } from './infrastructure/http/transactions.controller';
import { BaseFeeEntity } from './infrastructure/persistence/base-fee.entity';
import { CustomerEntity } from './infrastructure/persistence/customer.entity';
import { DeliveryFeeEntity } from './infrastructure/persistence/delivery-fee.entity';
import { DeliveryEntity } from './infrastructure/persistence/delivery.entity';
import { OrderItemEntity } from './infrastructure/persistence/order-item.entity';
import { OrderEntity } from './infrastructure/persistence/order.entity';
import { TransactionEntity } from './infrastructure/persistence/transaction.entity';
import { TypeOrmFeeRepository } from './infrastructure/persistence/typeorm-fee.repository';
import { TypeOrmOrderRepository } from './infrastructure/persistence/typeorm-order.repository';
import { TypeOrmPaymentRepository } from './infrastructure/persistence/typeorm-payment.repository';
import { TypeOrmVariantRepository } from './infrastructure/persistence/typeorm-variant.repository';
import { RandomReferenceGenerator } from './infrastructure/random-reference.generator';
import { ExpireOrdersTask } from './infrastructure/scheduling/expire-orders.task';
import { ResolvePaymentsTask } from './infrastructure/scheduling/resolve-payments.task';

@Module({
  imports: [
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: createPaymentGatewayHttpOptions,
    }),
    TypeOrmModule.forFeature([
      CustomerEntity,
      OrderEntity,
      OrderItemEntity,
      TransactionEntity,
      DeliveryEntity,
      BaseFeeEntity,
      DeliveryFeeEntity,
      CityEntity,
      DepartmentEntity,
      ProductVariantEntity,
      StockEntity,
    ]),
  ],
  controllers: [
    OrdersController,
    OrderCustomerController,
    OrderDeliveryController,
    TransactionsController,
    QuotesController,
    PaymentContractsController,
    PaymentGatewayController,
  ],
  providers: [
    { provide: ORDER_REPOSITORY, useClass: TypeOrmOrderRepository },
    { provide: PAYMENT_REPOSITORY, useClass: TypeOrmPaymentRepository },
    { provide: VARIANT_REPOSITORY, useClass: TypeOrmVariantRepository },
    { provide: FEE_REPOSITORY, useClass: TypeOrmFeeRepository },
    { provide: REFERENCE_GENERATOR, useClass: RandomReferenceGenerator },
    {
      provide: PAYMENT_GATEWAY,
      useFactory: (http: HttpService, config: ConfigService<Env, true>) =>
        new HttpPaymentGateway(
          http,
          config.get('PAYMENT_GATEWAY_INTEGRITY_SECRET', { infer: true }),
          config.get('PAYMENT_GATEWAY_PUBLIC_KEY', { infer: true }),
        ),
      inject: [HttpService, ConfigService],
    },
    {
      provide: OrderAccessToken,
      useFactory: (config: ConfigService<Env, true>) =>
        new OrderAccessToken(
          config.get('ORDER_ACCESS_TOKEN_SECRET', { infer: true }),
        ),
      inject: [ConfigService],
    },
    {
      provide: CreateOrderUseCase,
      useFactory: (
        orders: OrderRepository,
        variants: VariantRepository,
        fees: FeeRepository,
        references: ReferenceGenerator,
        config: ConfigService<Env, true>,
      ) =>
        new CreateOrderUseCase(
          orders,
          variants,
          fees,
          references,
          config.get('ORDER_EXPIRATION_MINUTES', { infer: true }),
        ),
      inject: [
        ORDER_REPOSITORY,
        VARIANT_REPOSITORY,
        FEE_REPOSITORY,
        REFERENCE_GENERATOR,
        ConfigService,
      ],
    },
    {
      provide: QuotePurchaseUseCase,
      useFactory: (variants: VariantRepository, fees: FeeRepository) =>
        new QuotePurchaseUseCase(variants, fees),
      inject: [VARIANT_REPOSITORY, FEE_REPOSITORY],
    },
    {
      provide: GetPaymentContractsUseCase,
      useFactory: (gateway: PaymentGateway) =>
        new GetPaymentContractsUseCase(gateway),
      inject: [PAYMENT_GATEWAY],
    },
    {
      provide: GetCardEncryptionKeyUseCase,
      useFactory: (gateway: PaymentGateway) =>
        new GetCardEncryptionKeyUseCase(gateway),
      inject: [PAYMENT_GATEWAY],
    },
    {
      provide: GetOrderUseCase,
      useFactory: (orders: OrderRepository) => new GetOrderUseCase(orders),
      inject: [ORDER_REPOSITORY],
    },
    {
      provide: GetOrderCustomerUseCase,
      useFactory: (orders: OrderRepository) =>
        new GetOrderCustomerUseCase(orders),
      inject: [ORDER_REPOSITORY],
    },
    {
      provide: GetOrderDeliveryUseCase,
      useFactory: (orders: OrderRepository) =>
        new GetOrderDeliveryUseCase(orders),
      inject: [ORDER_REPOSITORY],
    },
    {
      provide: CancelOrderUseCase,
      useFactory: (orders: OrderRepository) => new CancelOrderUseCase(orders),
      inject: [ORDER_REPOSITORY],
    },
    {
      provide: ExpireOrdersUseCase,
      useFactory: (orders: OrderRepository) => new ExpireOrdersUseCase(orders),
      inject: [ORDER_REPOSITORY],
    },
    {
      provide: PayTransactionUseCase,
      useFactory: (payments: PaymentRepository, gateway: PaymentGateway) =>
        new PayTransactionUseCase(payments, gateway),
      inject: [PAYMENT_REPOSITORY, PAYMENT_GATEWAY],
    },
    {
      provide: RetryPaymentUseCase,
      useFactory: (
        payments: PaymentRepository,
        references: ReferenceGenerator,
      ) => new RetryPaymentUseCase(payments, references),
      inject: [PAYMENT_REPOSITORY, REFERENCE_GENERATOR],
    },
    {
      provide: GetPaymentUseCase,
      useFactory: (payments: PaymentRepository) =>
        new GetPaymentUseCase(payments),
      inject: [PAYMENT_REPOSITORY],
    },
    {
      provide: ResolvePaymentsUseCase,
      useFactory: (payments: PaymentRepository, gateway: PaymentGateway) =>
        new ResolvePaymentsUseCase(payments, gateway),
      inject: [PAYMENT_REPOSITORY, PAYMENT_GATEWAY],
    },
    ResolvePaymentsTask,
    ExpireOrdersTask,
  ],
})
export class OrdersModule {}
