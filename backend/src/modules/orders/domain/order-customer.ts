import type { CustomerDocument } from './customer-document';

export interface OrderCustomer {
  readonly document: CustomerDocument;
  readonly name: string;
  readonly email: string;
  readonly phone: string;
}
