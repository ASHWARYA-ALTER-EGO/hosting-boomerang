// Empty means the same origin: the deployed app is served by the API itself,
// and in development Vite forwards API calls to the server.
const BASE_URL = import.meta.env.VITE_API_URL ?? '';

/** Where the API is, as a full URL, for showing people the address to post to. */
export const apiOrigin = () => BASE_URL || window.location.origin;

/** One fetch wrapper for the whole app. */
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
