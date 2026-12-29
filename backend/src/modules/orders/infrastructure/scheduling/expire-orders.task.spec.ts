import { Logger } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { ExpireOrdersUseCase } from '../../application/use-cases/expire-orders.use-case';
import { ExpireOrdersTask } from './expire-orders.task';

describe('ExpireOrdersTask', () => {
  const execute = jest.fn();
  let task: ExpireOrdersTask;

  beforeEach(() => {
    execute.mockReset().mockResolvedValue([]);
    task = new ExpireOrdersTask({ execute } as unknown as ExpireOrdersUseCase);
  });

  it('looks for expired orders every minute', async () => {
    const setInterval = jest.spyOn(global, 'setInterval');
    const moduleRef = await Test.createTestingModule({
      imports: [ScheduleModule.forRoot()],
      providers: [
        ExpireOrdersTask,
        { provide: ExpireOrdersUseCase, useValue: { execute } },
      ],
    }).compile();
    const app = await moduleRef.init();
    const [run] =
      setInterval.mock.calls.find(([, delay]) => delay === 60_000) ?? [];

    expect(run).toBeDefined();
    run?.();
    expect(execute).toHaveBeenCalledTimes(1);

    await app.close();
    setInterval.mockRestore();
  });

  it('does not start again until the previous run ends', async () => {
    let finish = (_failures: []) => {};
    execute.mockReturnValueOnce(
      new Promise<[]>((resolve) => {
        finish = resolve;
      }),
    );

    const first = task.run();
    await task.run();
    expect(execute).toHaveBeenCalledTimes(1);

    finish([]);
    await first;
    await task.run();
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('runs again after a failure', async () => {
    execute.mockRejectedValueOnce(new Error('connection lost'));

    await expect(task.run()).rejects.toThrow('connection lost');
    await task.run();

    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('logs the orders that could not be expired', async () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockReturnValue();
    const cause = new Error('Variant variant-a has no stock');
    execute.mockResolvedValue([
      { orderReference: 'ORD-A', cause },
      { orderReference: 'ORD-B', cause: 'unknown' },
    ]);

    await task.run();

    expect(logged.mock.calls).toEqual([
      ['Order ORD-A could not be expired', cause.stack],
      ['Order ORD-B could not be expired', 'unknown'],
    ]);
    logged.mockRestore();
  });
});
