import { ScheduleModule } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { ResolvePaymentsUseCase } from '../../application/use-cases/resolve-payments.use-case';
import { ResolvePaymentsTask } from './resolve-payments.task';

describe('ResolvePaymentsTask', () => {
  const execute = jest.fn();

  beforeEach(() => {
    execute.mockReset().mockResolvedValue(undefined);
  });

  it('looks for results every three seconds', async () => {
    const setInterval = jest.spyOn(global, 'setInterval');
    const moduleRef = await Test.createTestingModule({
      imports: [ScheduleModule.forRoot()],
      providers: [
        ResolvePaymentsTask,
        { provide: ResolvePaymentsUseCase, useValue: { execute } },
      ],
    }).compile();
    const app = await moduleRef.init();
    const [run] =
      setInterval.mock.calls.find(([, delay]) => delay === 3_000) ?? [];

    expect(run).toBeDefined();
    run?.();
    expect(execute).toHaveBeenCalledTimes(1);

    await app.close();
    setInterval.mockRestore();
  });

  it('does not start again until the previous run ends', async () => {
    const task = new ResolvePaymentsTask({
      execute,
    } as unknown as ResolvePaymentsUseCase);
    let finish = () => {};
    execute.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );

    const first = task.run();
    await task.run();
    expect(execute).toHaveBeenCalledTimes(1);

    finish();
    await first;
    await task.run();
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('runs again after a failure', async () => {
    const task = new ResolvePaymentsTask({
      execute,
    } as unknown as ResolvePaymentsUseCase);
    execute.mockRejectedValueOnce(new Error('connection lost'));

    await expect(task.run()).rejects.toThrow('connection lost');
    await task.run();

    expect(execute).toHaveBeenCalledTimes(2);
  });
});
