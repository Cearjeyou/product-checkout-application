export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`The API responded with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getFromApi<T>(path: string, signal?: AbortSignal) {
  return request<T>(path, { signal });
}

export function postToApi<T>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
) {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${path}`, init);

  if (!response.ok) {
    throw new ApiError(response.status);
  }

  return (await response.json()) as T;
}
