export const DOCUMENT_TYPES = ['CC', 'CE', 'NIT', 'PP'] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_TYPE_NAMES: Record<DocumentType, string> = {
  CC: 'Cédula de ciudadanía',
  CE: 'Cédula de extranjería',
  NIT: 'NIT',
  PP: 'Pasaporte',
};

export const TAX_ID: DocumentType = 'NIT';

const TAX_ID_WEIGHTS = [41, 37, 29, 23, 19, 17, 13, 7, 3];

const letterOrDigitRule = {
  pattern: /^[A-Z0-9]{3,20}$/,
  error: 'Escribe entre 3 y 20 letras o números.',
};

const NUMBER_RULES: Record<DocumentType, { pattern: RegExp; error: string }> = {
  CC: { pattern: /^\d{3,10}$/, error: 'Escribe entre 3 y 10 dígitos.' },
  CE: letterOrDigitRule,
  PP: letterOrDigitRule,
  NIT: {
    pattern: /^\d{9}$/,
    error: 'Escribe los 9 dígitos, sin el de verificación.',
  },
};

function normalize(number: string) {
  return number.replace(/[.\s-]/g, '').toUpperCase();
}

export function findDocumentNumberError(type: DocumentType, number: string) {
  const { pattern, error } = NUMBER_RULES[type];

  return pattern.test(normalize(number)) ? undefined : error;
}

export function findVerificationDigitError(taxId: string, digit: string) {
  if (!/^\d$/.test(digit)) {
    return 'Escribe el dígito de verificación.';
  }

  const isTaxIdComplete = findDocumentNumberError(TAX_ID, taxId) === undefined;

  return isTaxIdComplete && digit !== calculateVerificationDigit(taxId)
    ? 'Este dígito no corresponde al NIT.'
    : undefined;
}

function calculateVerificationDigit(taxId: string) {
  const number = normalize(taxId);
  const sum = TAX_ID_WEIGHTS.reduce(
    (total, weight, index) => total + weight * Number(number[index]),
    0,
  );
  const remainder = sum % 11;

  return String(remainder < 2 ? remainder : 11 - remainder);
}
