export const OrderStatus = {
  Pending: 'PENDING',
  Paid: 'PAID',
  Cancelled: 'CANCELLED',
  Expired: 'EXPIRED',
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];
