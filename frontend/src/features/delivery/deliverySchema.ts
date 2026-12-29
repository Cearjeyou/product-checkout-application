import { z } from 'zod';
import {
  DOCUMENT_TYPES,
  findDocumentNumberError,
  findVerificationDigitError,
  TAX_ID,
} from './customerDocument.ts';
import { isColombianPhone } from './phone.ts';

const MAX_PERSON_NAME_LENGTH = 100;
const MAX_BUSINESS_NAME_LENGTH = 200;
const MAX_EMAIL_LENGTH = 254;
const MAX_ADDRESS_LENGTH = 200;

function textUpTo(maxLength: number) {
  return z
    .string()
    .trim()
    .max(maxLength, { error: `Escribe máximo ${maxLength} caracteres.` });
}

const fieldsSchema = z.object({
  documentType: z.enum(DOCUMENT_TYPES),
  documentNumber: z.string(),
  verificationDigit: z.string(),
  firstName: textUpTo(MAX_PERSON_NAME_LENGTH),
  lastName: textUpTo(MAX_PERSON_NAME_LENGTH),
  businessName: textUpTo(MAX_BUSINESS_NAME_LENGTH),
  email: z
    .string()
    .trim()
    .pipe(
      z
        .email({ error: 'Escribe un correo válido.' })
        .max(MAX_EMAIL_LENGTH, { error: 'Escribe un correo válido.' }),
    ),
  phone: z.string().refine(isColombianPhone, {
    error: 'Escribe un celular o un fijo de 10 dígitos.',
  }),
  departmentId: z.uuid({ error: 'Elige un departamento.' }),
  cityId: z.uuid({ error: 'Elige una ciudad.' }),
  addressLine: textUpTo(MAX_ADDRESS_LENGTH).min(1, {
    error: 'Escribe la dirección de entrega.',
  }),
  additionalDetails: textUpTo(MAX_ADDRESS_LENGTH),
});

export type Delivery = z.infer<typeof fieldsSchema>;

const customerShape = z.object({
  documentType: z.enum(DOCUMENT_TYPES),
  documentNumber: z.string(),
  verificationDigit: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  businessName: z.string(),
});

export const deliveryDraftSchema: z.ZodType<Delivery> = customerShape.extend({
  email: z.string(),
  phone: z.string(),
  departmentId: z.string(),
  cityId: z.string(),
  addressLine: z.string(),
  additionalDetails: z.string(),
});

export const deliverySchema = fieldsSchema.check(
  z.superRefine(
    (delivery: Delivery, context) => {
      Object.entries(findCustomerErrors(delivery)).forEach(
        ([field, message]) => {
          if (message) {
            context.addIssue({ code: 'custom', path: [field], message });
          }
        },
      );
    },
    { when: ({ value }) => customerShape.safeParse(value).success },
  ),
);

function findCustomerErrors(
  delivery: z.infer<typeof customerShape>,
): Partial<Record<keyof Delivery, string>> {
  const { documentType, documentNumber, verificationDigit } = delivery;
  const numberError = {
    documentNumber: findDocumentNumberError(documentType, documentNumber),
  };

  if (documentType === TAX_ID) {
    return {
      ...numberError,
      verificationDigit: findVerificationDigitError(
        documentNumber,
        verificationDigit,
      ),
      businessName: requireText(
        delivery.businessName,
        'Escribe la razón social.',
      ),
    };
  }

  return {
    ...numberError,
    firstName: requireText(delivery.firstName, 'Escribe tus nombres.'),
    lastName: requireText(delivery.lastName, 'Escribe tus apellidos.'),
  };
}

function requireText(value: string, error: string) {
  return value.trim() ? undefined : error;
}
