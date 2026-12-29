import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../../config/env.schema';
import { createTypeOrmOptions } from './typeorm-options';

const env: Env = {
  PORT: 3000,
  DB_HOST: 'database.test',
  DB_PORT: 6543,
  DB_NAME: 'shop',
  DB_USER: 'api',
  DB_PASSWORD: 'example',
  PRODUCT_IMAGES_BASE_URL: 'https://images.example.com',
  ORDER_EXPIRATION_MINUTES: 15,
  ORDER_ACCESS_TOKEN_SECRET: 'example-secret-of-at-least-32-characters',
  PAYMENT_GATEWAY_BASE_URL: 'https://sandbox.payment-gateway.example/v1',
  PAYMENT_GATEWAY_PUBLIC_KEY: 'example-public-key',
  PAYMENT_GATEWAY_PRIVATE_KEY: 'example-private-key',
  PAYMENT_GATEWAY_INTEGRITY_SECRET: 'example-integrity-secret',
};

const config = {
  get: (name: keyof Env) => env[name],
} as unknown as ConfigService<Env, true>;

describe('createTypeOrmOptions', () => {
  it('connects to PostgreSQL with the database variables', () => {
    expect(createTypeOrmOptions(config)).toMatchObject({
      type: 'postgres',
      host: 'database.test',
      port: 6543,
      database: 'shop',
      username: 'api',
      password: 'example',
    });
  });

  it('loads the table classes that each module registers', () => {
    expect(createTypeOrmOptions(config)).toMatchObject({
      autoLoadEntities: true,
    });
  });

  it('never lets TypeORM create or alter the schema', () => {
    expect(createTypeOrmOptions(config)).toMatchObject({ synchronize: false });
  });
});
