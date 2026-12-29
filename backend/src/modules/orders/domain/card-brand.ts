export const CardBrand = {
  Visa: 'VISA',
  Mastercard: 'MASTERCARD',
} as const;

export type CardBrand = (typeof CardBrand)[keyof typeof CardBrand];
