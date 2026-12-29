import { z } from 'zod';
import { getDigits } from '@/shared/getDigits.ts';
import { isExpired, parseExpiry } from './cardExpiry.ts';
import {
  CARD_NUMBER_LENGTH,
  detectCardBrand,
  hasValidCheckDigit,
} from './cardNumber.ts';

export const MAX_INSTALLMENTS = 36;
export const SECURITY_CODE_LENGTH = 3;
const MAX_HOLDER_LENGTH = 100;

export const cardSchema = z.object({
  number: z
    .string()
    .refine((value) => getDigits(value).length === CARD_NUMBER_LENGTH, {
      error: `Escribe los ${CARD_NUMBER_LENGTH} dígitos de la tarjeta.`,
    })
    .refine((value) => detectCardBrand(value) !== undefined, {
      error: 'Solo aceptamos tarjetas VISA o MasterCard.',
    })
    .refine(hasValidCheckDigit, {
      error: 'Este número no es válido. Revísalo.',
    }),
  holder: z
    .string()
    .trim()
    .regex(/^\D+$/, { error: 'Escribe el nombre como aparece en la tarjeta.' })
    .max(MAX_HOLDER_LENGTH, {
      error: `Escribe máximo ${MAX_HOLDER_LENGTH} caracteres.`,
    }),
  expiry: z
    .string()
    .refine((value) => parseExpiry(value) !== undefined, {
      error: 'Escribe el vencimiento como MM / AA.',
    })
    .refine((value) => !isExpired(value), {
      error: 'Esta tarjeta está vencida.',
    }),
  securityCode: z
    .string()
    .regex(/^\d{3}$/, { error: 'Escribe los 3 dígitos del código.' }),
  installments: z
    .string()
    .transform(Number)
    .pipe(z.int().min(1).max(MAX_INSTALLMENTS, { error: 'Elige las cuotas.' })),
});

export type CardFormValues = z.input<typeof cardSchema>;
export type Card = z.output<typeof cardSchema>;
