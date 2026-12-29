export const DeliveryStatus = {
  Pending: 'PENDING',
  Assigned: 'ASSIGNED',
  Cancelled: 'CANCELLED',
} as const;

export type DeliveryStatus =
  (typeof DeliveryStatus)[keyof typeof DeliveryStatus];
