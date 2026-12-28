import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { HealthCheckService, TerminusModule } from '@nestjs/terminus';
import { DataSource } from 'typeorm';
import { DatabaseHealthIndicator } from './database.health';

describe('DatabaseHealthIndicator', () => {
  const query = jest.fn();
  let indicator: DatabaseHealthIndicator;
  let health: HealthCheckService;
  let logError: jest.SpyInstance;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [TerminusModule],
      providers: [
        DatabaseHealthIndicator,
        { provide: DataSource, useValue: { query } },
      ],
    }).compile();

    indicator = moduleRef.get(DatabaseHealthIndicator);
    health = moduleRef.get(HealthCheckService);
  });

  beforeEach(() => {
    query.mockReset();
    logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  function check() {
    return health.check([() => indicator.isHealthy('database')]);
  }

  async function failedCheck(): Promise<unknown> {
    const failure = await check().catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ServiceUnavailableException);

    return (failure as ServiceUnavailableException).getResponse();
  }

  it('is up when the database answers', async () => {
    query.mockResolvedValue([{ '?column?': 1 }]);

    await expect(check()).resolves.toMatchObject({
      status: 'ok',
      info: { database: { status: 'up' } },
    });
    expect(query).toHaveBeenCalledWith('SELECT 1');
  });

  it('is down when the database does not answer', async () => {
    query.mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.5:5432'));

    await expect(failedCheck()).resolves.toMatchObject({
      status: 'error',
      error: {
        database: { status: 'down', message: 'Database is not available' },
      },
    });
  });

  it('does not show the driver message in the answer', async () => {
    query.mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.5:5432'));

    expect(JSON.stringify(await failedCheck())).not.toContain('10.0.0.5');
  });

  it('logs the driver error', async () => {
    const error = new Error('connect ECONNREFUSED 10.0.0.5:5432');
    query.mockRejectedValue(error);

    await failedCheck();

    expect(logError).toHaveBeenCalledWith(
      'The database did not answer the health check',
      error,
    );
  });
});
