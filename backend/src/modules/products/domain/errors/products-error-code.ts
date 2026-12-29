export const ProductErrorCode = {
  NotFound: 'PRODUCT.NOT_FOUND',
} as const;

export type ProductErrorCode =
  (typeof ProductErrorCode)[keyof typeof ProductErrorCode];
