import { API_BASE_URL } from './config';

const REQUEST_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function request<T>(
  path: string,
  init?: RequestInit,
  token?: string | null
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError(
      `Cannot reach the PayChain API at ${API_BASE_URL}. Start the Flask backend and check EXPO_PUBLIC_API_URL.`,
      0
    );
  } finally {
    clearTimeout(timeout);
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body.error === 'string'
        ? body.error
        : body && typeof body.msg === 'string'
          ? body.msg
          : `Request failed with status ${response.status}.`;
    throw new ApiError(message, response.status);
  }

  return body as T;
}
