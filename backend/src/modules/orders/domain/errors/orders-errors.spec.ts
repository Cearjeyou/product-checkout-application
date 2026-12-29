import { DomainError } from '../../../../shared/domain/domain-error';
import { CityNotFoundError } from './city-not-found.error';
import { DuplicateOrderError } from './duplicate-order.error';
import { IdempotencyKeyReusedError } from './idempotency-key-reused.error';
import { InsufficientStockError } from './insufficient-stock.error';
import { InvalidCustomerNameError } from './invalid-customer-name.error';
import { InvalidDocumentError } from './invalid-document.error';
import { OrderNotCancellableError } from './order-not-cancellable.error';
import { OrderNotFoundError } from './order-not-found.error';
import { OrderNotPayableError } from './order-not-payable.error';
import { PaymentAlreadySentError } from './payment-already-sent.error';
import { PaymentGatewayUnavailableError } from './payment-gateway-unavailable.error';
import { PaymentInProgressError } from './payment-in-progress.error';
import { TransactionNotFoundError } from './transaction-not-found.error';
import { VariantNotFoundError } from './variant-not-found.error';

describe('order errors', () => {
  it.each([
    {
      error: new OrderNotFoundError(),
      code: 'ORDER.NOT_FOUND',
      kind: 'not_found',
      message: 'Order not found',
    },
    {
      error: new InvalidDocumentError('The document is not valid'),
      code: 'ORDER.INVALID_DOCUMENT',
      kind: 'invalid',
      message: 'The document is not valid',
    },
    {
      error: new InvalidCustomerNameError('The name is not valid'),
      code: 'ORDER.INVALID_CUSTOMER_NAME',
      kind: 'invalid',
      message: 'The name is not valid',
    },
    {
      error: new VariantNotFoundError('variant-1'),
      code: 'ORDER.VARIANT_NOT_FOUND',
      kind: 'not_found',
      message: 'Product variant variant-1 not found',
    },
    {
      error: new CityNotFoundError(),
      code: 'ORDER.CITY_NOT_FOUND',
      kind: 'not_found',
      message: 'City not found',
    },
    {
      error: new InsufficientStockError('Tenis Retro 74', '39'),
      code: 'ORDER.INSUFFICIENT_STOCK',
      kind: 'conflict',
      message: 'Not enough units of Tenis Retro 74, size 39',
    },
    {
      error: new OrderNotCancellableError(),
      code: 'ORDER.NOT_CANCELLABLE',
      kind: 'conflict',
      message: 'The order is already paid or expired',
    },
    {
      error: new DuplicateOrderError(),
      code: 'ORDER.DUPLICATE',
      kind: 'conflict',
      message: 'An order with this idempotency key already exists',
    },
    {
      error: new IdempotencyKeyReusedError(),
      code: 'ORDER.IDEMPOTENCY_KEY_REUSED',
      kind: 'unprocessable',
      message: 'The idempotency key was already used with a different request',
    },
    {
      error: new TransactionNotFoundError(),
      code: 'PAYMENT.TRANSACTION_NOT_FOUND',
      kind: 'not_found',
      message: 'Transaction not found in this order',
    },
    {
      error: new PaymentAlreadySentError(),
      code: 'PAYMENT.ALREADY_SENT',
      kind: 'conflict',
      message: 'The payment of this transaction was already sent',
    },
    {
      error: new PaymentInProgressError(),
      code: 'PAYMENT.IN_PROGRESS',
      kind: 'conflict',
      message: 'The order already has a payment in progress',
    },
    {
      error: new OrderNotPayableError(),
      code: 'PAYMENT.ORDER_NOT_PAYABLE',
      kind: 'conflict',
      message: 'The order is not pending or its time limit has passed',
    },
    {
      error: new PaymentGatewayUnavailableError(),
      code: 'PAYMENT.GATEWAY_UNAVAILABLE',
      kind: 'unavailable',
      message:
        'The payment gateway did not answer, the payment is being verified',
    },
  ])('$code has its kind and its message', ({ error, code, kind, message }) => {
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe(code);
    expect(error.kind).toBe(kind);
    expect(error.message).toBe(message);
  });
});
