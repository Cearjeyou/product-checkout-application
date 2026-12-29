import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { ReferenceGenerator } from '../application/ports/reference.generator';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const LENGTH = 10;

@Injectable()
export class RandomReferenceGenerator implements ReferenceGenerator {
  orderReference(): string {
    return `ORD-${randomCode()}`;
  }

  transactionReference(): string {
    return `TRX-${randomCode()}`;
  }
}

function randomCode(): string {
  return Array.from(
    { length: LENGTH },
    () => ALPHABET[randomInt(ALPHABET.length)],
  ).join('');
}
