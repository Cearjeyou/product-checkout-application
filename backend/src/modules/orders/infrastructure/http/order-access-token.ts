import { createHmac, timingSafeEqual } from 'node:crypto';

export class OrderAccessToken {
  constructor(private readonly secret: string) {}

  sign(orderReference: string): string {
    return this.digest(orderReference).toString('base64url');
  }

  matches(orderReference: string, token: string): boolean {
    const expected = this.digest(orderReference);
    const received = Buffer.from(token, 'base64url');

    return (
      received.length === expected.length && timingSafeEqual(received, expected)
    );
  }

  private digest(orderReference: string): Buffer {
    return createHmac('sha256', this.secret).update(orderReference).digest();
  }
}
