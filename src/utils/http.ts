export class ApiError extends Error {
  status: number;
  payload?: any;
  constructor(message: string, status: number, payload?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export async function parseApiJson<T = any>(
  res: Response,
  fallbackError = 'Request failed. Please try again.'
): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const data = await res.json();
      if (!res.ok) {
        throw new ApiError(data?.error || fallbackError, res.status, data);
      }
      return data as T;
    } catch (err) {
      if (err instanceof ApiError) {
        throw err;
      }
      if (err instanceof Error && err.message !== 'Unexpected end of JSON input') {
        throw err;
      }
      throw new ApiError(fallbackError, res.status);
    }
  }
  const text = await res.text().catch(() => '');
  if (!res.ok) {
    throw new Error(
      res.status === 413
        ? 'That photo is too large. Please try a smaller image.'
        : text && text.length < 180 && !text.trim().startsWith('<')
        ? text.trim()
        : fallbackError
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(fallbackError);
  }
}
