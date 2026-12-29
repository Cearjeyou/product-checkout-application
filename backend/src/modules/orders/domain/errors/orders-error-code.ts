export const OrderErrorCode = {
  NotFound: 'ORDER.NOT_FOUND',
  InvalidDocument: 'ORDER.INVALID_DOCUMENT',
  InvalidCustomerName: 'ORDER.INVALID_CUSTOMER_NAME',
  VariantNotFound: 'ORDER.VARIANT_NOT_FOUND',
  CityNotFound: 'ORDER.CITY_NOT_FOUND',
  InsufficientStock: 'ORDER.INSUFFICIENT_STOCK',
  NotCancellable: 'ORDER.NOT_CANCELLABLE',
  Duplicate: 'ORDER.DUPLICATE',
  IdempotencyKeyReused: 'ORDER.IDEMPOTENCY_KEY_REUSED',
  TransactionNotFound: 'PAYMENT.TRANSACTION_NOT_FOUND',
  PaymentAlreadySent: 'PAYMENT.ALREADY_SENT',
  PaymentInProgress: 'PAYMENT.IN_PROGRESS',
  OrderNotPayable: 'PAYMENT.ORDER_NOT_PAYABLE',
  PaymentContractsUnavailable: 'PAYMENT.CONTRACTS_UNAVAILABLE',
  CardEncryptionKeyUnavailable: 'PAYMENT.ENCRYPTION_KEY_UNAVAILABLE',
  PaymentGatewayUnavailable: 'PAYMENT.GATEWAY_UNAVAILABLE',
} as const;

export type OrderErrorCode =
  (typeof OrderErrorCode)[keyof typeof OrderErrorCode];
