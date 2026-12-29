import { z } from 'zod';

const baseUrl = (protocol: RegExp) =>
  z.url({ protocol }).transform((url) => url.replace(/\/+$/, ''));

export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  TRUSTED_PROXIES: z.coerce.number().int().min(0).default(0),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_SSL: z
    .stringbool({ truthy: ['true'], falsy: ['false'], case: 'sensitive' })
    .default(false),
  PRODUCT_IMAGES_BASE_URL: baseUrl(/^https?$/),
  ORDER_EXPIRATION_MINUTES: z.coerce.number().int().min(1),
  ORDER_ACCESS_TOKEN_SECRET: z.string().min(32),
  PAYMENT_GATEWAY_BASE_URL: baseUrl(/^https$/),
  PAYMENT_GATEWAY_PUBLIC_KEY: z.string().min(1),
  PAYMENT_GATEWAY_PRIVATE_KEY: z.string().min(1),
  PAYMENT_GATEWAY_INTEGRITY_SECRET: z.string().min(1),
});

export type Env = z.infer<typeof envSchema>;
