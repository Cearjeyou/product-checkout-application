import { ConfigModule, type ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { envSchema, type Env } from './config/env.schema';

const environment = {
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_NAME: 'shop',
  DB_USER: 'api',
  DB_PASSWORD: 'example',
  PRODUCT_IMAGES_BASE_URL: 'https://images.example.com',
  ORDER_EXPIRATION_MINUTES: '15',
  ORDER_ACCESS_TOKEN_SECRET: 'example-secret-of-at-least-32-characters',
  PAYMENT_GATEWAY_BASE_URL: 'https://sandbox.payment-gateway.example/v1',
  PAYMENT_GATEWAY_PUBLIC_KEY: 'example-public-key',
  PAYMENT_GATEWAY_PRIVATE_KEY: 'example-private-key',
  PAYMENT_GATEWAY_INTEGRITY_SECRET: 'example-integrity-secret',
};

const requiredVariables = Object.keys(environment);

const dataSourceWithoutConnection = {
  options: {},
  entityMetadatas: [],
  getRepository: () => ({}),
};

function without(name: string) {
  return Object.fromEntries(
    Object.entries(environment).filter(([key]) => key !== name),
  );
}

async function readPortFromAppModule(): Promise<number> {
  let port = 0;

  await jest.isolateModulesAsync(async () => {
    const config = await import('@nestjs/config');
    const testing = await import('@nestjs/testing');
    const { DataSource } = await import('typeorm');
    const { AppModule } = await import('./app.module');

    const moduleRef = await testing.Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DataSource)
      .useValue(dataSourceWithoutConnection)
      .compile();

    port = moduleRef
      .get<ConfigService<Env, true>>(config.ConfigService)
      .get('PORT', { infer: true });
  });

  return port;
}

function compileWithoutEnvFile() {
  return Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        ignoreEnvFile: true,
        validationSchema: envSchema,
      }),
    ],
  }).compile();
}

describe('configuration at startup', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('AppModule', () => {
    it('serves the validated variables', async () => {
      jest.replaceProperty(process, 'env', { ...environment, PORT: '4321' });

      await expect(readPortFromAppModule()).resolves.toBe(4321);
    });

    it('does not start when a variable is not valid', async () => {
      jest.replaceProperty(process, 'env', { ...environment, PORT: 'abc' });

      await expect(readPortFromAppModule()).rejects.toThrow(
        'Config validation error: PORT',
      );
    });

    it('does not show the rejected value in the error', async () => {
      jest.replaceProperty(process, 'env', { ...environment, PORT: 'abc' });

      await expect(readPortFromAppModule()).rejects.not.toThrow('abc');
    });
  });

  describe('required variables', () => {
    it('starts when the required variables are set', async () => {
      jest.replaceProperty(process, 'env', environment);

      await expect(compileWithoutEnvFile()).resolves.toBeDefined();
    });

    it.each(requiredVariables)(
      'does not start when %s is missing',
      async (name) => {
        jest.replaceProperty(process, 'env', without(name));

        await expect(compileWithoutEnvFile()).rejects.toThrow(
          `Config validation error: ${name}`,
        );
      },
    );
  });
});
