import {
  CustomerDocument,
  type CustomerDocumentProps,
} from './customer-document';
import { InvalidDocumentError } from './errors/invalid-document.error';

function create(props: CustomerDocumentProps) {
  return CustomerDocument.create(props).match(
    ({ type, number, verificationDigit }) => ({
      type,
      number,
      verificationDigit,
    }),
    (error) => error,
  );
}

describe('CustomerDocument', () => {
  it.each<[CustomerDocumentProps, string]>([
    [{ type: 'CC', number: '1020304050' }, '1020304050'],
    [{ type: 'CC', number: '1.020.304-050' }, '1020304050'],
    [{ type: 'CC', number: '123' }, '123'],
    [{ type: 'CE', number: ' e 123456 ' }, 'E123456'],
    [{ type: 'PP', number: 'ab-123456' }, 'AB123456'],
    [
      { type: 'NIT', number: '800.197.268', verificationDigit: '4' },
      '800197268',
    ],
  ])('accepts %j and stores the number as %s', (props, number) => {
    expect(create(props)).toEqual({
      type: props.type,
      number,
      verificationDigit: props.verificationDigit,
    });
  });

  it.each<CustomerDocumentProps>([
    { type: 'CC', number: '12' },
    { type: 'CC', number: '10203040506' },
    { type: 'CC', number: 'A123456' },
    { type: 'CE', number: '12' },
    { type: 'PP', number: 'AB123456789012345678901' },
    { type: 'PP', number: 'AB_123' },
    { type: 'NIT', number: '80019726', verificationDigit: '4' },
  ])('rejects the number of %j', (props) => {
    const error = create(props);

    expect(error).toBeInstanceOf(InvalidDocumentError);
    expect(error).toMatchObject({
      message: `The document number is not valid for type ${props.type}`,
    });
  });

  it.each([
    ['800197268', '4'],
    ['900000001', '2'],
    ['100000001', '0'],
    ['100000005', '1'],
  ])(
    'calculates the verification digit of the NIT %s as %s',
    (number, digit) => {
      const accepted = Array.from({ length: 10 }, (_, index) =>
        String(index),
      ).filter((verificationDigit) =>
        CustomerDocument.create({
          type: 'NIT',
          number,
          verificationDigit,
        }).isOk(),
      );

      expect(accepted).toEqual([digit]);
    },
  );

  it('rejects a NIT without its verification digit', () => {
    expect(create({ type: 'NIT', number: '800197268' })).toMatchObject({
      message: 'The verification digit does not match the NIT',
    });
  });

  it('rejects a verification digit in a document that is not a NIT', () => {
    expect(
      create({ type: 'CC', number: '1020304050', verificationDigit: '4' }),
    ).toMatchObject({ message: 'Only a NIT has a verification digit' });
  });

  it.each([
    ['1020304050', '******4050'],
    ['12345678', '****5678'],
    ['123456', '***456'],
    ['123', '**3'],
  ])('masks the number %s as %s', (number, maskedNumber) => {
    expect(new CustomerDocument({ type: 'CC', number }).maskedNumber).toBe(
      maskedNumber,
    );
  });

  it('is equal to another document with the same type and number', () => {
    const document = new CustomerDocument({ type: 'CC', number: '1020304050' });

    expect(
      document.equals(
        new CustomerDocument({ type: 'CC', number: '1020304050' }),
      ),
    ).toBe(true);
    expect(
      document.equals(
        new CustomerDocument({ type: 'CE', number: '1020304050' }),
      ),
    ).toBe(false);
    expect(
      document.equals(new CustomerDocument({ type: 'CC', number: '99887766' })),
    ).toBe(false);
  });
});
