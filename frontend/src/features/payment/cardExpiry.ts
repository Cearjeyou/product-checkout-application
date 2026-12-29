import { getDigits } from '@/shared/getDigits.ts';

const EXPIRY_PATTERN = /^(0[1-9]|1[0-2]) \/ (\d{2})$/;
const DIGITS_WITH_FULL_YEAR = 6;

export function formatExpiry(value: string) {
  const digits = getDigits(value);
  const month = digits.slice(0, 2);
  const year =
    digits.length === DIGITS_WITH_FULL_YEAR
      ? digits.slice(4)
      : digits.slice(2, 4);

  return year ? `${month} / ${year}` : month;
}

export function parseExpiry(value: string) {
  const [, month, year] = EXPIRY_PATTERN.exec(value) ?? [];

  return month && year ? { month, year } : undefined;
}

export function isExpired(value: string, now = new Date()) {
  const expiry = parseExpiry(value);

  return (
    expiry !== undefined &&
    now >= new Date(2000 + Number(expiry.year), Number(expiry.month))
  );
}
