import { envSchema } from './env.schema';

const database = {
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_NAME: 'shop',
  DB_USER: 'api',
  DB_PASSWORD: 'example',
};

const databaseVariables = Object.keys(database);

function without(name: string) {
  return Object.fromEntries(
    Object.entries(database).filter(([key]) => key !== name),
  );
}

describe('envSchema', () => {
  describe('PORT', () => {
    it('is 3000 when it is not set', () => {
      expect(envSchema.parse(database)).toMatchObject({ PORT: 3000 });
    });

    it('is converted to a number', () => {
      expect(envSchema.parse({ ...database, PORT: '8080' })).toMatchObject({
        PORT: 8080,
      });
    });

    it.each(['1', '65535'])('accepts the limit %j', (value) => {
      expect(envSchema.safeParse({ ...database, PORT: value }).success).toBe(
        true,
      );
    });

    it.each(['abc', '', '0', '65536', '80.5'])('rejects %j', (value) => {
      expect(envSchema.safeParse({ ...database, PORT: value }).success).toBe(
        false,
      );
    });
  });

  describe('database variables', () => {
    it('are served with the port converted to a number', () => {
      expect(envSchema.parse(database)).toEqual({
        PORT: 3000,
        DB_HOST: 'localhost',
        DB_PORT: 5432,
        DB_NAME: 'shop',
        DB_USER: 'api',
        DB_PASSWORD: 'example',
      });
    });

    it.each(databaseVariables)('requires %s', (name) => {
      const result = envSchema.safeParse(without(name));

      expect(result.error?.issues.map((issue) => issue.path)).toEqual([[name]]);
    });

    it.each(databaseVariables)('rejects an empty %s', (name) => {
      expect(envSchema.safeParse({ ...database, [name]: '' }).success).toBe(
        false,
      );
    });

    it.each(['abc', '0', '65536', '54.32'])('rejects the port %j', (value) => {
      expect(envSchema.safeParse({ ...database, DB_PORT: value }).success).toBe(
        false,
      );
    });
  });
});
