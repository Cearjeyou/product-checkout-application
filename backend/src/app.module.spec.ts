import { ConfigModule, type ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { z } from 'zod';
import type { Env } from './config/env.schema';

async function readPortFromAppModule(): Promise<number> {
  let port = 0;

  await jest.isolateModulesAsync(async () => {
    const config = await import('@nestjs/config');
    const testing = await import('@nestjs/testing');
    const { AppModule } = await import('./app.module');

    const moduleRef = await testing.Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    port = moduleRef
      .get<ConfigService<Env, true>>(config.ConfigService)
      .get('PORT', { infer: true });
  });

  return port;
}

function compileWithRequiredVariable() {
  return Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        ignoreEnvFile: true,
        validationSchema: z.object({ REQUIRED_VARIABLE: z.string() }),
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
      jest.replaceProperty(process, 'env', { PORT: '4321' });

      await expect(readPortFromAppModule()).resolves.toBe(4321);
    });

    it('does not start when a variable is not valid', async () => {
      jest.replaceProperty(process, 'env', { PORT: 'abc' });

      await expect(readPortFromAppModule()).rejects.toThrow(
        'Config validation error: PORT',
      );
    });

    it('does not show the rejected value in the error', async () => {
      jest.replaceProperty(process, 'env', { PORT: 'abc' });

      await expect(readPortFromAppModule()).rejects.not.toThrow('abc');
    });
  });

  describe('a schema with a required variable', () => {
    it('starts when the variable is set', async () => {
      jest.replaceProperty(process, 'env', { REQUIRED_VARIABLE: 'value' });

      await expect(compileWithRequiredVariable()).resolves.toBeDefined();
    });

    it('does not start when the variable is missing', async () => {
      jest.replaceProperty(process, 'env', {});

      await expect(compileWithRequiredVariable()).rejects.toThrow(
        'Config validation error: REQUIRED_VARIABLE',
      );
    });
  });
});
