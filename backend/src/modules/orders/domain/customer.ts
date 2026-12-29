import { err, ok, type Result } from '../../../shared/domain/result';
import {
  CustomerDocument,
  type CustomerDocumentProps,
} from './customer-document';
import { DocumentType } from './document-type';
import { InvalidCustomerNameError } from './errors/invalid-customer-name.error';
import type { InvalidDocumentError } from './errors/invalid-document.error';

interface CustomerDetails {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly businessName?: string;
  readonly email: string;
  readonly phone: string;
}

export interface CustomerProps extends CustomerDetails {
  readonly document: CustomerDocument;
}

export interface NewCustomer extends CustomerDetails {
  readonly document: CustomerDocumentProps;
}

export class Customer {
  readonly document: CustomerDocument;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly businessName?: string;
  readonly email: string;
  readonly phone: string;

  constructor(props: CustomerProps) {
    this.document = props.document;
    this.firstName = props.firstName;
    this.lastName = props.lastName;
    this.businessName = props.businessName;
    this.email = props.email;
    this.phone = props.phone;
  }

  static create(
    props: NewCustomer,
  ): Result<Customer, InvalidDocumentError | InvalidCustomerNameError> {
    return CustomerDocument.create(props.document)
      .map((document) => new Customer({ ...props, document }))
      .andThen(checkName);
  }

  get fullName(): string {
    return this.businessName ?? `${this.firstName} ${this.lastName}`;
  }
}

function checkName(
  customer: Customer,
): Result<Customer, InvalidCustomerNameError> {
  const { firstName, lastName, businessName } = customer;

  if (customer.document.type === DocumentType.TaxId) {
    return businessName && !firstName && !lastName
      ? ok(customer)
      : err(
          new InvalidCustomerNameError(
            'A customer with a NIT needs a business name and no first or last name',
          ),
        );
  }

  return firstName && lastName && !businessName
    ? ok(customer)
    : err(
        new InvalidCustomerNameError(
          'A person needs a first name and a last name and no business name',
        ),
      );
}
