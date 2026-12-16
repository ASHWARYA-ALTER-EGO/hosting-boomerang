const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

/**
 * One fetch wrapper for the whole app. Unwraps { data } and turns
 * { error } into a thrown Error so callers only handle one shape.
 */
export async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const message = body?.error?.message ?? `Request failed with status ${response.status}`;
    const error = new Error(message);
    error.code = body?.error?.code ?? 'UNKNOWN';
    error.details = body?.error?.details ?? null;
    throw error;
  }

  return body?.data;
}
