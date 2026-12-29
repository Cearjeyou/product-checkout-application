import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { CacheControlInterceptor } from './cache-control.interceptor';

describe('CacheControlInterceptor', () => {
  const setHeader = jest.fn();
  const context = {
    switchToHttp: () => ({ getResponse: () => ({ setHeader }) }),
  } as unknown as ExecutionContext;
  const interceptor = new CacheControlInterceptor('public, max-age=3600');

  function handlerThat(handle: CallHandler['handle']): CallHandler {
    return { handle };
  }

  beforeEach(() => {
    setHeader.mockReset();
  });

  it('adds the header when the handler answers', async () => {
    const handler = handlerThat(() => of({ data: [] }));

    await expect(
      lastValueFrom(interceptor.intercept(context, handler)),
    ).resolves.toEqual({ data: [] });
    expect(setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'public, max-age=3600',
    );
  });

  it('adds no header when the handler fails', async () => {
    const failure = new Error('connect ECONNREFUSED');
    const handler = handlerThat(() => throwError(() => failure));

    await expect(
      lastValueFrom(interceptor.intercept(context, handler)),
    ).rejects.toBe(failure);
    expect(setHeader).not.toHaveBeenCalled();
  });

  it('adds no header before the handler runs', () => {
    const handle = jest.fn(() => of({ data: [] }));

    interceptor.intercept(context, handlerThat(handle));

    expect(setHeader).not.toHaveBeenCalled();
  });
});
