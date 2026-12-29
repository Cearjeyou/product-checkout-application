import { Customer } from '../../domain/customer';
import { CustomerDocument } from '../../domain/customer-document';
import { Delivery } from '../../domain/delivery';
import { Order } from '../../domain/order';
import { OrderItem } from '../../domain/order-item';
import type { CustomerEntity } from './customer.entity';
import type { DeliveryEntity } from './delivery.entity';
import type { OrderItemEntity } from './order-item.entity';
import type { OrderEntity } from './order.entity';
import type { TransactionEntity } from './transaction.entity';

export interface OrderRows {
  readonly order: OrderEntity;
  readonly customer: CustomerEntity;
  readonly items: readonly OrderItemEntity[];
  readonly delivery: DeliveryEntity;
  readonly transaction: TransactionEntity;
}

export class OrderMapper {
  static toDomain({
    order,
    customer,
    items,
    delivery,
    transaction,
  }: OrderRows): Order {
    return new Order({
      reference: order.reference,
      idempotencyKey: order.idempotencyKey,
      status: order.status,
      customer: new Customer({
        document: new CustomerDocument({
          type: customer.documentType,
          number: customer.documentNumber,
          verificationDigit: customer.verificationDigit ?? undefined,
        }),
        firstName: customer.firstName ?? undefined,
        lastName: customer.lastName ?? undefined,
        businessName: customer.businessName ?? undefined,
        email: order.customerEmail,
        phone: delivery.recipientPhone,
      }),
      delivery: new Delivery({
        cityId: delivery.cityId,
        addressLine: delivery.addressLine,
        additionalDetails: delivery.additionalDetails ?? undefined,
        recipientName: delivery.recipientName,
        recipientPhone: delivery.recipientPhone,
        status: delivery.status,
      }),
      items: items.map(
        (item) =>
          new OrderItem({
            variantId: item.variantId,
            productName: item.productName,
            sku: item.sku,
            size: item.size,
            quantity: item.quantity,
            unitPriceInCents: item.unitPriceInCents,
          }),
      ),
      subtotalInCents: order.subtotalInCents,
      baseFeeInCents: order.baseFeeInCents,
      deliveryFeeInCents: order.deliveryFeeInCents,
      totalInCents: order.totalInCents,
      currency: order.currency,
      termsAcceptedAt: order.termsAcceptedAt,
      expiresAt: order.expiresAt,
      transaction: {
        reference: transaction.reference,
        status: transaction.status,
        amountInCents: transaction.amountInCents,
      },
    });
  }
}
