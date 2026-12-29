import { z } from 'zod';

const errorBodySchema = z.object({ errorCode: z.string().optional() });

interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export class ApiError extends Error {
  readonly status: number;
  readonly errorCode?: string;

  constructor(status: number, errorCode?: string) {
    super(`The API responded with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

export function getFromApi<T>(
  path: string,
  signal?: AbortSignal,
  headers?: Record<string, string>,
) {
  return request<T>(path, { headers, signal });
}

export function postToApi<T>(
  path: string,
  body: unknown,
  { headers, signal }: RequestOptions = {},
) {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
  });
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${path}`, init);

  if (!response.ok) {
    throw new ApiError(response.status, await readErrorCode(response));
  }

  return (await response.json()) as T;
}

async function readErrorCode(response: Response) {
  try {
    return errorBodySchema.safeParse(await response.json()).data?.errorCode;
  } catch {
    return undefined;
  }
}
