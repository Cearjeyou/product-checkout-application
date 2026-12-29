import { cardSchema, type CardFormValues } from './cardSchema.ts';

const valid: CardFormValues = {
  number: '4242 4242 4242 4242',
  holder: ' Ana Pérez ',
  expiry: '08 / 29',
  securityCode: '123',
  installments: '3',
};

describe('cardSchema', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2027, 0, 15) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function findError(values: Partial<CardFormValues>) {
    return cardSchema.safeParse({ ...valid, ...values }).error?.issues[0]
      .message;
  }

  it('accepts a valid card', () => {
    expect(cardSchema.parse(valid)).toEqual({
      ...valid,
      holder: 'Ana Pérez',
      installments: 3,
    });
  });

  it.each<[Partial<CardFormValues>, string]>([
    [{ number: '' }, 'Escribe los 16 dígitos de la tarjeta.'],
    [{ number: '4242 4242' }, 'Escribe los 16 dígitos de la tarjeta.'],
    [
      { number: '6011 1111 1111 1117' },
      'Solo aceptamos tarjetas VISA o MasterCard.',
    ],
    [{ number: '4242 4242 4242 4241' }, 'Este número no es válido. Revísalo.'],
    [{ holder: '  ' }, 'Escribe el nombre como aparece en la tarjeta.'],
    [{ holder: 'Ana 2' }, 'Escribe el nombre como aparece en la tarjeta.'],
    [{ holder: 'a'.repeat(101) }, 'Escribe máximo 100 caracteres.'],
    [{ expiry: '13 / 29' }, 'Escribe el vencimiento como MM / AA.'],
    [{ expiry: '12 / 26' }, 'Esta tarjeta está vencida.'],
    [{ securityCode: '12' }, 'Escribe los 3 dígitos del código.'],
    [{ installments: '37' }, 'Elige las cuotas.'],
  ])('rejects %j', (values, message) => {
    expect(findError(values)).toBe(message);
  });
});
