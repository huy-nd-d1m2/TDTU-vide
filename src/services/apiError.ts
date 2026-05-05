export interface ApiErrorPayload {
  code?: string;
  message?: string;
  details?: unknown;
}

export class ApiError extends Error {
  readonly code: string;
  readonly details?: unknown;
  readonly status: number;

  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function parseApiError(
  response: Response,
  fallbackMessage: string,
  fallbackCode: string = 'HTTP_ERROR'
): Promise<ApiError> {
  let payload: ApiErrorPayload | null = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  const message = payload?.message || fallbackMessage;
  const code = payload?.code || fallbackCode;
  const details = payload?.details;
  return new ApiError(message, code, response.status, details);
}

export function getUserErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return `[${error.code}] ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Unexpected error occurred.';
}
