import { ApiError, getFromApi, postToApi } from './apiClient.ts';

describe('getFromApi', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');

  afterEach(() => {
    fetchMock.mockReset();
  });

  it('returns the body of a successful response', async () => {
    fetchMock.mockResolvedValue(Response.json({ total: 21 }));
    const { signal } = new AbortController();

    await expect(getFromApi('/products', signal)).resolves.toEqual({
      total: 21,
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/products', { signal });
  });

  it('fails with the status when the API responds with an error', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 404 }));

    const request = getFromApi('/products/unknown');

    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({ status: 404 });
  });

  it('fails when the API cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(getFromApi('/products')).rejects.toThrow('Failed to fetch');
  });
});

describe('postToApi', () => {
  it('sends the body as JSON', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ total: 1 }));

    await expect(postToApi('/quotes', { cityId: 'city' })).resolves.toEqual({
      total: 1,
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"cityId":"city"}',
      signal: undefined,
    });
  });
});
