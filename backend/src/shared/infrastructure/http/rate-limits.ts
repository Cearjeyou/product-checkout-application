const ONE_MINUTE_IN_MS = 60_000;

export const RATE_LIMIT = { ttl: ONE_MINUTE_IN_MS, limit: 120 };
export const PAYMENT_RATE_LIMIT = { ttl: ONE_MINUTE_IN_MS, limit: 10 };
