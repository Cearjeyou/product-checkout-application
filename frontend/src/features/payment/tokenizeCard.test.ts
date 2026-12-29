import { compactDecrypt, exportSPKI, generateKeyPair } from 'jose';
import type { Card } from './cardSchema.ts';
import { CardRejectedError, tokenizeCard } from './tokenizeCard.ts';

const gateway = {
  url: 'https://gateway.test/v1',
  publicKey: 'example-public-key',
};
const card: Card = {
  number: '4242 4242 4242 4242',
  holder: 'Ana Pérez',
  expiry: '08 / 29',
  securityCode: '123',
  installments: 3,
};

describe('tokenizeCard', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  let keys: CryptoKeyPair;
  let publicKey: string;

  beforeAll(async () => {
    keys = await generateKeyPair('RSA-OAEP-256');
    publicKey = (await exportSPKI(keys.publicKey)).replaceAll('\n', ' ');
  });

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(Response.json({ data: { publicKey } }));
  });

  it('sends the card encrypted and gives its token', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ data: { id: 'card-token' } }, { status: 201 }),
    );

    await expect(tokenizeCard(card, gateway)).resolves.toBe('card-token');

    const [[keyUrl, keyRequest], [cardUrl, cardRequest]] = fetchMock.mock.calls;
    expect(keyUrl).toBe('https://gateway.test/v1/tokens/keys/tokenization');
    expect(keyRequest?.headers).toEqual({
      Authorization: 'Bearer example-public-key',
    });
    expect(cardUrl).toBe('https://gateway.test/v1/tokens/cards');
    expect(cardRequest).toMatchObject({
      method: 'POST',
      headers: { Authorization: 'Bearer example-public-key' },
    });

    const body = cardRequest?.body as string;
    const { payload } = JSON.parse(body) as { payload: string };
    const { plaintext, protectedHeader } = await compactDecrypt(
      payload,
      keys.privateKey,
    );

    expect(body).not.toContain('4242');
    expect(protectedHeader).toEqual({ alg: 'RSA-OAEP-256', enc: 'A256GCM' });
    expect(JSON.parse(new TextDecoder().decode(plaintext))).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '08',
      exp_year: '29',
      card_holder: 'Ana Pérez',
    });
  });

  it('says when the gateway rejects the card', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 422 }));

    await expect(tokenizeCard(card, gateway)).rejects.toBeInstanceOf(
      CardRejectedError,
    );
  });

  it.each([
    ['fails', new Response(null, { status: 500 })],
    ['answers something else', Response.json({ data: {} })],
  ])('fails when the gateway %s', async (_case, response) => {
    fetchMock.mockResolvedValueOnce(response);

    const tokenization = tokenizeCard(card, gateway);

    await expect(tokenization).rejects.toThrow();
    await expect(tokenization).rejects.not.toBeInstanceOf(CardRejectedError);
  });
});
