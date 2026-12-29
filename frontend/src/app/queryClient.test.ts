import { ApiError } from '@/shared/api/apiClient.ts';
import { createQueryClient } from './queryClient.ts';

describe('createQueryClient', () => {
  async function countAttempts(error: Error) {
    const queryFn = jest.fn().mockRejectedValue(error);

    await expect(
      createQueryClient().fetchQuery({
        queryKey: ['test'],
        queryFn,
        retryDelay: 0,
      }),
    ).rejects.toBe(error);

    return queryFn.mock.calls.length;
  }

  it('retries once when the API cannot be reached', async () => {
    await expect(countAttempts(new TypeError('Failed to fetch'))).resolves.toBe(
      2,
    );
  });

  it('retries once when the API fails', async () => {
    await expect(countAttempts(new ApiError(503))).resolves.toBe(2);
  });

  it('does not retry a request that the API rejects', async () => {
    await expect(countAttempts(new ApiError(404))).resolves.toBe(1);
  });
});
