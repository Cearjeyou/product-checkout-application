import { ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TerminusModule } from '@nestjs/terminus';
import { DataSource } from 'typeorm';
import { DatabaseHealthIndicator } from '../indicators/database.health';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const query = jest.fn();
  let controller: HealthController;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TerminusModule],
      controllers: [HealthController],
      providers: [
        DatabaseHealthIndicator,
        { provide: DataSource, useValue: { query } },
      ],
    }).compile();

    moduleRef.useLogger(false);
    controller = moduleRef.get(HealthController);
  });

  beforeEach(() => {
    query.mockReset();
  });

  describe('live', () => {
    it('reports the process as running without asking the database', async () => {
      await expect(controller.live()).resolves.toEqual({
        status: 'ok',
        info: {},
        error: {},
        details: {},
      });
      expect(query).not.toHaveBeenCalled();
    });
  });

  describe('ready', () => {
    it('reports the API as ready when the database answers', async () => {
      query.mockResolvedValue([{ '?column?': 1 }]);

      await expect(controller.ready()).resolves.toMatchObject({
        status: 'ok',
        info: { database: { status: 'up' } },
        error: {},
      });
    });

    it('fails when the database does not answer', async () => {
      query.mockRejectedValue(new Error('connect ECONNREFUSED'));

      await expect(controller.ready()).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });
});
