export type CardBrand = 'VISA' | 'MASTERCARD';

export const CARD_NUMBER_LENGTH = 16;

const BRAND_PATTERNS: [CardBrand, RegExp][] = [
  ['VISA', /^4/],
  ['MASTERCARD', /^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/],
];

export function getDigits(value: string) {
  return value.replace(/\D/g, '');
}

export function detectCardBrand(number: string) {
  const digits = getDigits(number);

  return BRAND_PATTERNS.find(([, pattern]) => pattern.test(digits))?.[0];
}

export function hasValidCheckDigit(number: string) {
  const sum = Array.from(getDigits(number), Number)
    .reverse()
    .reduce((total, digit, index) => {
      const weighted = index % 2 === 0 ? digit : digit * 2;

      return total + (weighted > 9 ? weighted - 9 : weighted);
    }, 0);

  return sum > 0 && sum % 10 === 0;
}

export function formatCardNumber(value: string) {
  return groupByFour(getDigits(value).slice(0, CARD_NUMBER_LENGTH));
}

export function groupByFour(characters: string) {
  return characters.match(/.{1,4}/g)?.join(' ') ?? '';
}
