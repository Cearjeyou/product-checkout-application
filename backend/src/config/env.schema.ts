import { z } from 'zod';

export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  PRODUCT_IMAGES_BASE_URL: z
    .url({ protocol: /^https?$/ })
    .transform((url) => url.replace(/\/+$/, '')),
  ORDER_EXPIRATION_MINUTES: z.coerce.number().int().min(1),
  ORDER_ACCESS_TOKEN_SECRET: z.string().min(32),
});

export type Env = z.infer<typeof envSchema>;
