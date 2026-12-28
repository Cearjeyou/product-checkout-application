import { envSchema } from './env.schema';

describe('envSchema', () => {
  describe('PORT', () => {
    it('is 3000 when it is not set', () => {
      expect(envSchema.parse({})).toEqual({ PORT: 3000 });
    });

    it('is converted to a number', () => {
      expect(envSchema.parse({ PORT: '8080' })).toEqual({ PORT: 8080 });
    });

    it.each(['1', '65535'])('accepts the limit %j', (value) => {
      expect(envSchema.safeParse({ PORT: value }).success).toBe(true);
    });

    it.each(['abc', '', '0', '65536', '80.5'])('rejects %j', (value) => {
      expect(envSchema.safeParse({ PORT: value }).success).toBe(false);
    });
  });
});
