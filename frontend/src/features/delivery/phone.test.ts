import { formatPhone } from './phone.ts';

describe('formatPhone', () => {
  it.each([
    ['', ''],
    ['3001', '300 1'],
    ['3001234567', '300 123 4567'],
    ['+57 300 123 4567', '300 123 4567'],
    ['300123456789', '300 123 4567'],
  ])('formats "%s" as "%s"', (value, formatted) => {
    expect(formatPhone(value)).toBe(formatted);
  });
});
