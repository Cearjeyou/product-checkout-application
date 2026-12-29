import { deliverySchema, type Delivery } from './deliverySchema.ts';

const person: Delivery = {
  documentType: 'CC',
  documentNumber: '1.020.304.050',
  verificationDigit: '',
  firstName: 'Ana',
  lastName: 'Pérez',
  businessName: '',
  email: 'ana@example.com',
  phone: '300 123 4567',
  departmentId: '01a2be39-0700-7000-8000-000000000001',
  cityId: '01a2be39-0700-7000-8000-000000000002',
  addressLine: 'Calle 10 # 20-30',
  additionalDetails: '',
};
const company: Delivery = {
  ...person,
  documentType: 'NIT',
  documentNumber: '900.373.115',
  verificationDigit: '3',
  firstName: '',
  lastName: '',
  businessName: 'Zapatos SAS',
};

describe('deliverySchema', () => {
  function findErrors(delivery: unknown) {
    return Object.fromEntries(
      (deliverySchema.safeParse(delivery).error?.issues ?? []).map((issue) => [
        issue.path.join('.'),
        issue.message,
      ]),
    );
  }

  it.each([
    ['a person', person],
    ['a company', company],
    ['a foreigner', { ...person, documentType: 'CE', documentNumber: 'e-123' }],
    ['a passport', { ...person, documentType: 'PP', documentNumber: 'AB1234' }],
    ['a landline', { ...person, phone: '604 123 4567' }],
  ])('accepts %s', (_case, delivery) => {
    expect(findErrors(delivery)).toEqual({});
  });

  it('removes the spaces around the texts', () => {
    expect(
      deliverySchema.parse({
        ...person,
        firstName: ' Ana ',
        email: ' ana@example.com ',
      }),
    ).toEqual(person);
  });

  it('shows every error of an empty form at once', () => {
    expect(
      findErrors({
        ...person,
        documentNumber: '',
        firstName: '',
        lastName: ' ',
        email: '',
        phone: '',
        departmentId: '',
        cityId: '',
        addressLine: ' ',
      }),
    ).toEqual({
      documentNumber: 'Escribe entre 3 y 10 dígitos.',
      firstName: 'Escribe tus nombres.',
      lastName: 'Escribe tus apellidos.',
      email: 'Escribe un correo válido.',
      phone: 'Escribe un celular o un fijo de 10 dígitos.',
      departmentId: 'Elige un departamento.',
      cityId: 'Elige una ciudad.',
      addressLine: 'Escribe la dirección de entrega.',
    });
  });

  it('asks a company for its name and its verification digit', () => {
    expect(
      findErrors({
        ...company,
        documentNumber: '90037311',
        verificationDigit: '',
        businessName: '',
      }),
    ).toEqual({
      documentNumber: 'Escribe los 9 dígitos, sin el de verificación.',
      verificationDigit: 'Escribe el dígito de verificación.',
      businessName: 'Escribe la razón social.',
    });
  });

  it.each([
    ['900373115', '4', 'Este dígito no corresponde al NIT.'],
    ['90037311', '4', undefined],
    ['800000002', '1', 'Este dígito no corresponde al NIT.'],
  ])(
    'checks the digit of the NIT %s-%s',
    (documentNumber, verificationDigit, error) => {
      expect(
        findErrors({ ...company, documentNumber, verificationDigit })
          .verificationDigit,
      ).toBe(error);
    },
  );

  it.each<[Partial<Delivery>, string]>([
    [
      { documentType: 'PP', documentNumber: 'A_1' },
      'Escribe entre 3 y 20 letras o números.',
    ],
    [{ phone: '200 123 4567' }, 'Escribe un celular o un fijo de 10 dígitos.'],
    [{ addressLine: 'a'.repeat(201) }, 'Escribe máximo 200 caracteres.'],
  ])('rejects %j', (values, message) => {
    expect(Object.values(findErrors({ ...person, ...values }))).toEqual([
      message,
    ]);
  });

  it.each([null, {}, { ...person, documentType: 'XX' }])(
    'rejects a value with another shape',
    (value) => {
      expect(deliverySchema.safeParse(value).success).toBe(false);
    },
  );
});
