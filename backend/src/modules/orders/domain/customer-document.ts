import { err, ok, type Result } from '../../../shared/domain/result';
import { DocumentType } from './document-type';
import { InvalidDocumentError } from './errors/invalid-document.error';

export interface CustomerDocumentProps {
  readonly type: DocumentType;
  readonly number: string;
  readonly verificationDigit?: string;
}

const NUMBER_FORMAT: Record<DocumentType, RegExp> = {
  [DocumentType.CitizenshipCard]: /^[0-9]{3,10}$/,
  [DocumentType.ForeignerCard]: /^[A-Z0-9]{3,20}$/,
  [DocumentType.TaxId]: /^[0-9]{9}$/,
  [DocumentType.Passport]: /^[A-Z0-9]{3,20}$/,
};

const MAX_VISIBLE_CHARACTERS = 4;

const TAX_ID_WEIGHTS = [41, 37, 29, 23, 19, 17, 13, 7, 3];

export class CustomerDocument {
  readonly type: DocumentType;
  readonly number: string;
  readonly verificationDigit?: string;

  constructor(props: CustomerDocumentProps) {
    this.type = props.type;
    this.number = props.number;
    this.verificationDigit = props.verificationDigit;
  }

  static create(
    props: CustomerDocumentProps,
  ): Result<CustomerDocument, InvalidDocumentError> {
    const number = normalize(props.number);

    if (!NUMBER_FORMAT[props.type].test(number)) {
      return err(
        new InvalidDocumentError(
          `The document number is not valid for type ${props.type}`,
        ),
      );
    }

    if (props.verificationDigit !== expectedDigit(props.type, number)) {
      return err(
        new InvalidDocumentError(
          props.type === DocumentType.TaxId
            ? 'The verification digit does not match the NIT'
            : 'Only a NIT has a verification digit',
        ),
      );
    }

    return ok(new CustomerDocument({ ...props, number }));
  }

  get maskedNumber(): string {
    const visible = Math.min(
      MAX_VISIBLE_CHARACTERS,
      Math.floor(this.number.length / 2),
    );

    return this.number.slice(-visible).padStart(this.number.length, '*');
  }

  equals(other: CustomerDocument): boolean {
    return this.type === other.type && this.number === other.number;
  }
}

function normalize(number: string): string {
  return number.replace(/[.\s-]/g, '').toUpperCase();
}

function expectedDigit(type: DocumentType, number: string): string | undefined {
  if (type !== DocumentType.TaxId) {
    return undefined;
  }

  const sum = TAX_ID_WEIGHTS.reduce(
    (total, weight, index) => total + weight * Number(number[index]),
    0,
  );
  const remainder = sum % 11;

  return String(remainder < 2 ? remainder : 11 - remainder);
}
