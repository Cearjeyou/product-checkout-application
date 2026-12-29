import { Customer, type NewCustomer } from './customer';
import { InvalidCustomerNameError } from './errors/invalid-customer-name.error';
import { InvalidDocumentError } from './errors/invalid-document.error';

const CONTACT = { email: 'ana@example.com', phone: '+573001234567' };
const CC = { type: 'CC', number: '1020304050' } as const;
const NIT = {
  type: 'NIT',
  number: '800197268',
  verificationDigit: '4',
} as const;

function errorOf(props: NewCustomer) {
  return Customer.create(props).match(
    () => undefined,
    (error) => error,
  );
}

describe('Customer', () => {
  it('is a person with first and last name', () => {
    const result = Customer.create({
      ...CONTACT,
      document: CC,
      firstName: 'Ana',
      lastName: 'Pérez',
    });

    expect(result.isOk() && result.value).toMatchObject({
      ...CONTACT,
      document: CC,
      firstName: 'Ana',
      lastName: 'Pérez',
      fullName: 'Ana Pérez',
    });
  });

  it('is a company with a business name when the document is a NIT', () => {
    const result = Customer.create({
      ...CONTACT,
      document: NIT,
      businessName: 'Zapatos del Norte S.A.S.',
    });

    expect(result.isOk() && result.value.fullName).toBe(
      'Zapatos del Norte S.A.S.',
    );
  });

  it.each([
    { document: NIT },
    { document: NIT, firstName: 'Ana', lastName: 'Pérez' },
    { document: NIT, businessName: 'Zapatos', firstName: 'Ana' },
    { document: NIT, businessName: 'Zapatos', lastName: 'Pérez' },
  ])('rejects the names of a company %j', (props) => {
    const error = errorOf({ ...CONTACT, ...props });

    expect(error).toBeInstanceOf(InvalidCustomerNameError);
    expect(error?.message).toBe(
      'A customer with a NIT needs a business name and no first or last name',
    );
  });

  it.each([
    { document: CC, firstName: 'Ana' },
    { document: CC, lastName: 'Pérez' },
    { document: CC, businessName: 'Zapatos' },
    {
      document: CC,
      firstName: 'Ana',
      lastName: 'Pérez',
      businessName: 'Zapatos',
    },
  ])('rejects the names of a person %j', (props) => {
    const error = errorOf({ ...CONTACT, ...props });

    expect(error).toBeInstanceOf(InvalidCustomerNameError);
    expect(error?.message).toBe(
      'A person needs a first name and a last name and no business name',
    );
  });

  it('rejects a document that is not valid', () => {
    expect(
      errorOf({
        ...CONTACT,
        document: { type: 'CC', number: '1' },
        firstName: 'Ana',
        lastName: 'Pérez',
      }),
    ).toBeInstanceOf(InvalidDocumentError);
  });
});
