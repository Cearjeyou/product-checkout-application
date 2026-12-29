export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`The API responded with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function getFromApi<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/v1${path}`, { signal });

  if (!response.ok) {
    throw new ApiError(response.status);
  }

  return (await response.json()) as T;
}
