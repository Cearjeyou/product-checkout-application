export const DocumentType = {
  CitizenshipCard: 'CC',
  ForeignerCard: 'CE',
  TaxId: 'NIT',
  Passport: 'PP',
} as const;

export type DocumentType = (typeof DocumentType)[keyof typeof DocumentType];
