import {
  detectCardBrand,
  formatCardNumber,
  hasValidCheckDigit,
} from './cardNumber.ts';

describe('cardNumber', () => {
  it.each([
    ['4', 'VISA'],
    ['4242 4242 4242 4242', 'VISA'],
    ['51', 'MASTERCARD'],
    ['5555 5555 5555 4444', 'MASTERCARD'],
    ['2221', 'MASTERCARD'],
    ['2720', 'MASTERCARD'],
    ['50', undefined],
    ['56', undefined],
    ['2220', undefined],
    ['2721', undefined],
    ['3782', undefined],
    ['', undefined],
  ])('recognises the brand of "%s" as %s', (number, brand) => {
    expect(detectCardBrand(number)).toBe(brand);
  });

  it.each([
    ['4242 4242 4242 4242', true],
    ['5555 5555 5555 4444', true],
    ['4242 4242 4242 4241', false],
    ['0000 0000 0000 0000', false],
  ])('checks the last digit of "%s"', (number, isValid) => {
    expect(hasValidCheckDigit(number)).toBe(isValid);
  });

  it.each([
    ['', ''],
    ['42424', '4242 4'],
    ['4242-4242-4242-4242-99', '4242 4242 4242 4242'],
  ])('formats "%s" in groups of four digits', (value, formatted) => {
    expect(formatCardNumber(value)).toBe(formatted);
  });
});
