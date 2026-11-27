export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    cache: 'no-store',
  });
  if (!r.ok) {
    // Surface the server's explanation (e.g. "your code ran too long") when it sends one.
    let detail = '';
    try {
      const body = await r.json();
      if (typeof body?.detail === 'string') detail = body.detail;
    } catch { /* body was not JSON */ }
    throw new ApiError(r.status, detail || `API ${r.status}`);
  }
  return r.json();
}

export async function apiSafe<T>(path: string, options?: RequestInit): Promise<{ data: T | null; error: string | null }> {
  try {
    const data = await api<T>(path, options);
    return { data, error: null };
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return { data: null, error: msg };
  }
}
