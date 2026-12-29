import type { Customer } from './customer';
import { DeliveryStatus } from './delivery-status';

export interface DeliveryAddress {
  readonly cityId: string;
  readonly addressLine: string;
  readonly additionalDetails?: string;
}

export interface DeliveryProps extends DeliveryAddress {
  readonly recipientName: string;
  readonly recipientPhone: string;
  readonly status: DeliveryStatus;
}

export class Delivery {
  readonly cityId: string;
  readonly addressLine: string;
  readonly additionalDetails?: string;
  readonly recipientName: string;
  readonly recipientPhone: string;
  readonly status: DeliveryStatus;

  constructor(props: DeliveryProps) {
    this.cityId = props.cityId;
    this.addressLine = props.addressLine;
    this.additionalDetails = props.additionalDetails;
    this.recipientName = props.recipientName;
    this.recipientPhone = props.recipientPhone;
    this.status = props.status;
  }

  static to(customer: Customer, address: DeliveryAddress): Delivery {
    return new Delivery({
      cityId: address.cityId,
      addressLine: address.addressLine,
      additionalDetails: address.additionalDetails,
      recipientName: customer.fullName,
      recipientPhone: customer.phone,
      status: DeliveryStatus.Pending,
    });
  }

  hasSameDestination(other: Delivery): boolean {
    return (
      this.cityId === other.cityId &&
      this.addressLine === other.addressLine &&
      this.additionalDetails === other.additionalDetails &&
      this.recipientName === other.recipientName &&
      this.recipientPhone === other.recipientPhone
    );
  }
}
