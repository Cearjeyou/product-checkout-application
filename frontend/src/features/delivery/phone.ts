import { getDigits } from '@/shared/getDigits.ts';

export const PHONE_PREFIX = '+57';

const PHONE_LENGTH = 10;
const PHONE_PATTERN = /^(3\d{9}|60\d{8})$/;

export function formatPhone(value: string) {
  const digits = getDigits(value);
  const local =
    digits.length > PHONE_LENGTH && digits.startsWith('57')
      ? digits.slice(2)
      : digits;

  return [local.slice(0, 3), local.slice(3, 6), local.slice(6, PHONE_LENGTH)]
    .filter(Boolean)
    .join(' ');
}

export function isColombianPhone(value: string) {
  return PHONE_PATTERN.test(getDigits(value));
}
