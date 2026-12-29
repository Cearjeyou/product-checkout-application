export interface ReferenceGenerator {
  orderReference(): string;
  transactionReference(): string;
}

export const REFERENCE_GENERATOR = Symbol('ReferenceGenerator');
