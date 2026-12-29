import type { DeliveryStatus } from './delivery-status';

export interface OrderDelivery {
  readonly status: DeliveryStatus;
  readonly recipientName: string;
  readonly recipientPhone: string;
  readonly department: string;
  readonly city: string;
  readonly addressLine: string;
  readonly additionalDetails?: string;
  readonly assignedAt?: Date;
}
