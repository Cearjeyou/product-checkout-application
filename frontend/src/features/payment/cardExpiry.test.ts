import { formatExpiry, isExpired, parseExpiry } from './cardExpiry.ts';

describe('cardExpiry', () => {
  it.each([
    ['0', '0'],
    ['08', '08'],
    ['082', '08 / 2'],
    ['0829', '08 / 29'],
    ['08/2029', '08 / 29'],
    ['08299', '08 / 29'],
  ])('formats "%s" as "%s"', (value, formatted) => {
    expect(formatExpiry(value)).toBe(formatted);
  });

  it('reads the month and the year', () => {
    expect(parseExpiry('08 / 29')).toEqual({ month: '08', year: '29' });
  });

  it.each(['', '08', '13 / 29', '00 / 29'])('rejects "%s"', (value) => {
    expect(parseExpiry(value)).toBeUndefined();
  });

  it('accepts a card until the last day of its month', () => {
    expect(isExpired('08 / 29', new Date(2029, 7, 31, 23, 59))).toBe(false);
    expect(isExpired('08 / 29', new Date(2029, 8, 1))).toBe(true);
    expect(isExpired('12 / 28', new Date(2028, 11, 31))).toBe(false);
    expect(isExpired('12 / 28', new Date(2029, 0, 1))).toBe(true);
  });

  it('leaves an incomplete date to the format rule', () => {
    expect(isExpired('08')).toBe(false);
  });
});
