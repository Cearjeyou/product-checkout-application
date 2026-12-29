import { envSchema } from './env.schema';

const database = {
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_NAME: 'shop',
  DB_USER: 'api',
  DB_PASSWORD: 'example',
};

const environment = {
  ...database,
  PRODUCT_IMAGES_BASE_URL: 'https://images.example.com',
  ORDER_EXPIRATION_MINUTES: '15',
  ORDER_ACCESS_TOKEN_SECRET: 'example-secret-of-at-least-32-characters',
  PAYMENT_GATEWAY_BASE_URL: 'https://sandbox.payment-gateway.example/v1',
  PAYMENT_GATEWAY_PUBLIC_KEY: 'example-public-key',
  PAYMENT_GATEWAY_PRIVATE_KEY: 'example-private-key',
  PAYMENT_GATEWAY_INTEGRITY_SECRET: 'example-integrity-secret',
};

const databaseVariables = Object.keys(database);
const gatewayVariables = [
  'PAYMENT_GATEWAY_BASE_URL',
  'PAYMENT_GATEWAY_PUBLIC_KEY',
  'PAYMENT_GATEWAY_PRIVATE_KEY',
  'PAYMENT_GATEWAY_INTEGRITY_SECRET',
];

function without(name: string) {
  return Object.fromEntries(
    Object.entries(environment).filter(([key]) => key !== name),
  );
}

describe('envSchema', () => {
  describe('PORT', () => {
    it('is 3000 when it is not set', () => {
      expect(envSchema.parse(environment)).toMatchObject({ PORT: 3000 });
    });

    it('is converted to a number', () => {
      expect(envSchema.parse({ ...environment, PORT: '8080' })).toMatchObject({
        PORT: 8080,
      });
    });

    it.each(['1', '65535'])('accepts the limit %j', (value) => {
      expect(envSchema.safeParse({ ...environment, PORT: value }).success).toBe(
        true,
      );
    });

    it.each(['abc', '', '0', '65536', '80.5'])('rejects %j', (value) => {
      expect(envSchema.safeParse({ ...environment, PORT: value }).success).toBe(
        false,
      );
    });
  });

  describe('database variables', () => {
    it('are served with the port converted to a number', () => {
      expect(envSchema.parse(environment)).toEqual({
        PORT: 3000,
        TRUSTED_PROXIES: 0,
        DB_HOST: 'localhost',
        DB_PORT: 5432,
        DB_NAME: 'shop',
        DB_USER: 'api',
        DB_PASSWORD: 'example',
        DB_SSL: false,
        PRODUCT_IMAGES_BASE_URL: 'https://images.example.com',
        ORDER_EXPIRATION_MINUTES: 15,
        ORDER_ACCESS_TOKEN_SECRET: 'example-secret-of-at-least-32-characters',
        PAYMENT_GATEWAY_BASE_URL: 'https://sandbox.payment-gateway.example/v1',
        PAYMENT_GATEWAY_PUBLIC_KEY: 'example-public-key',
        PAYMENT_GATEWAY_PRIVATE_KEY: 'example-private-key',
        PAYMENT_GATEWAY_INTEGRITY_SECRET: 'example-integrity-secret',
      });
    });

    it.each(databaseVariables)('requires %s', (name) => {
      const result = envSchema.safeParse(without(name));

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([[name]]);
    });

    it.each(databaseVariables)('rejects an empty %s', (name) => {
      expect(envSchema.safeParse({ ...environment, [name]: '' }).success).toBe(
        false,
      );
    });

    it.each(['abc', '0', '65536', '54.32'])('rejects the port %j', (value) => {
      expect(
        envSchema.safeParse({ ...environment, DB_PORT: value }).success,
      ).toBe(false);
    });
  });

  describe('DB_SSL', () => {
    it('is false when it is not set', () => {
      expect(envSchema.parse(environment)).toMatchObject({ DB_SSL: false });
    });

    it.each([
      ['true', true],
      ['false', false],
    ])('converts %j to a boolean', (value, expected) => {
      expect(envSchema.parse({ ...environment, DB_SSL: value })).toMatchObject({
        DB_SSL: expected,
      });
    });

    it.each(['', '1', 'yes', 'require'])('rejects %j', (value) => {
      expect(
        envSchema.safeParse({ ...environment, DB_SSL: value }).success,
      ).toBe(false);
    });
  });

  describe('ORDER_EXPIRATION_MINUTES', () => {
    it('is required', () => {
      const result = envSchema.safeParse(without('ORDER_EXPIRATION_MINUTES'));

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        ['ORDER_EXPIRATION_MINUTES'],
      ]);
    });

    it.each(['abc', '', '0', '-5', '7.5'])('rejects %j', (value) => {
      expect(
        envSchema.safeParse({ ...environment, ORDER_EXPIRATION_MINUTES: value })
          .success,
      ).toBe(false);
    });
  });

  describe('ORDER_ACCESS_TOKEN_SECRET', () => {
    it('is required', () => {
      const result = envSchema.safeParse(without('ORDER_ACCESS_TOKEN_SECRET'));

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        ['ORDER_ACCESS_TOKEN_SECRET'],
      ]);
    });

    it('rejects less than 32 characters', () => {
      expect(
        envSchema.safeParse({
          ...environment,
          ORDER_ACCESS_TOKEN_SECRET: 'a'.repeat(31),
        }).success,
      ).toBe(false);
    });
  });

  describe('payment gateway variables', () => {
    it.each(gatewayVariables)('requires %s', (name) => {
      const result = envSchema.safeParse(without(name));

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([[name]]);
    });

    it.each(gatewayVariables)('rejects an empty %s', (name) => {
      expect(envSchema.safeParse({ ...environment, [name]: '' }).success).toBe(
        false,
      );
    });

    it('rejects a base URL without HTTPS', () => {
      expect(
        envSchema.safeParse({
          ...environment,
          PAYMENT_GATEWAY_BASE_URL: 'http://payment-gateway.example/v1',
        }).success,
      ).toBe(false);
    });

    it('serves the base URL without the slash at the end', () => {
      expect(
        envSchema.parse({
          ...environment,
          PAYMENT_GATEWAY_BASE_URL: 'https://payment-gateway.example/v1/',
        }).PAYMENT_GATEWAY_BASE_URL,
      ).toBe('https://payment-gateway.example/v1');
    });
  });

  describe('PRODUCT_IMAGES_BASE_URL', () => {
    function parse(value: string) {
      return envSchema.safeParse({
        ...environment,
        PRODUCT_IMAGES_BASE_URL: value,
      });
    }

    it('is required', () => {
      const result = envSchema.safeParse(without('PRODUCT_IMAGES_BASE_URL'));

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([
        ['PRODUCT_IMAGES_BASE_URL'],
      ]);
    });

    it.each(['http://localhost:5173', 'https://images.example.com/catalog'])(
      'accepts %j',
      (value) => {
        expect(parse(value).data?.PRODUCT_IMAGES_BASE_URL).toBe(value);
      },
    );

    it.each([
      ['https://images.example.com/', 'https://images.example.com'],
      [
        'https://images.example.com/catalog//',
        'https://images.example.com/catalog',
      ],
    ])('serves %j without the slash at the end', (value, expected) => {
      expect(parse(value).data?.PRODUCT_IMAGES_BASE_URL).toBe(expected);
    });

    it.each(['', 'images', 'ftp://images.example.com', 'javascript:alert(1)'])(
      'rejects %j',
      (value) => {
        expect(parse(value).success).toBe(false);
      },
    );
  });
});
