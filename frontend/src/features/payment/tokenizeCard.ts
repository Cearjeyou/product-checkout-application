import { CompactEncrypt, importSPKI } from 'jose';
import { z } from 'zod';
import { getDigits } from '@/shared/getDigits.ts';
import { parseExpiry } from './cardExpiry.ts';
import type { Card } from './cardSchema.ts';

const KEY_ALGORITHM = 'RSA-OAEP-256';
const CONTENT_ALGORITHM = 'A256GCM';
const TIMEOUT_IN_MS = 20_000;
const REJECTED_STATUSES = [400, 422];

const encryptionKeySchema = z.object({
  data: z.object({ publicKey: z.string().min(1) }),
});
const cardTokenSchema = z.object({
  data: z.object({ id: z.string().min(1) }),
});

export interface PaymentGatewayAccess {
  url: string;
  publicKey: string;
}

export class CardRejectedError extends Error {
  constructor() {
    super('The payment gateway rejected the card');
    this.name = 'CardRejectedError';
  }
}

export async function tokenizeCard(card: Card, gateway: PaymentGatewayAccess) {
  const encryptionKey = await callGateway(
    gateway,
    '/tokens/keys/tokenization',
    encryptionKeySchema,
  );
  const cardToken = await callGateway(
    gateway,
    '/tokens/cards',
    cardTokenSchema,
    { payload: await encryptCard(card, encryptionKey.data.publicKey) },
  );

  return cardToken.data.id;
}

async function encryptCard(card: Card, publicKey: string) {
  const expiry = parseExpiry(card.expiry);
  const content = JSON.stringify({
    number: getDigits(card.number),
    cvc: card.securityCode,
    exp_month: expiry?.month,
    exp_year: expiry?.year,
    card_holder: card.holder,
  });

  return new CompactEncrypt(new TextEncoder().encode(content))
    .setProtectedHeader({ alg: KEY_ALGORITHM, enc: CONTENT_ALGORITHM })
    .encrypt(await importSPKI(publicKey, KEY_ALGORITHM));
}

async function callGateway<T>(
  { url, publicKey }: PaymentGatewayAccess,
  path: string,
  schema: z.ZodType<T>,
  body?: object,
) {
  const response = await fetch(`${url}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${publicKey}`,
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_IN_MS),
  });

  if (body && REJECTED_STATUSES.includes(response.status)) {
    throw new CardRejectedError();
  }

  if (!response.ok) {
    throw new Error(`The payment gateway responded with ${response.status}`);
  }

  return schema.parse(await response.json());
}
