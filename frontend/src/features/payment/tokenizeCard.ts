import { CompactEncrypt, importSPKI } from 'jose';
import { z } from 'zod';
import { getDigits } from '@/shared/getDigits.ts';
import { parseExpiry } from './cardExpiry.ts';
import type { Card } from './cardSchema.ts';

const KEY_ALGORITHM = 'RSA-OAEP-256';
const CONTENT_ALGORITHM = 'A256GCM';
const TIMEOUT_IN_MS = 20_000;
const REJECTED_STATUSES = [400, 422];

const cardTokenSchema = z.object({
  data: z.object({ id: z.string().min(1) }),
});

export interface PaymentGatewayAccess {
  url: string;
  publicKey: string;
  encryptionKey: string;
}

export class CardRejectedError extends Error {
  constructor() {
    super('The payment gateway rejected the card');
    this.name = 'CardRejectedError';
  }
}

export async function tokenizeCard(
  card: Card,
  { url, publicKey, encryptionKey }: PaymentGatewayAccess,
) {
  const response = await fetch(`${url}/tokens/cards`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${publicKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ payload: await encryptCard(card, encryptionKey) }),
    signal: AbortSignal.timeout(TIMEOUT_IN_MS),
  });

  if (REJECTED_STATUSES.includes(response.status)) {
    throw new CardRejectedError();
  }

  if (!response.ok) {
    throw new Error(`The payment gateway responded with ${response.status}`);
  }

  return cardTokenSchema.parse(await response.json()).data.id;
}

async function encryptCard(card: Card, encryptionKey: string) {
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
    .encrypt(await importSPKI(encryptionKey, KEY_ALGORITHM));
}
