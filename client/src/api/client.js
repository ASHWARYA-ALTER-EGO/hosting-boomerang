const configured = import.meta.env.VITE_API_URL;

// The one-service build serves this client from the API itself, so an empty
// base URL (same origin) is intended there rather than a mistake.
const sameOrigin = import.meta.env.VITE_SAME_ORIGIN === 'true';

/** Where the API lives. */
export const apiMisconfigured = !configured && import.meta.env.PROD && !sameOrigin;

const BASE_URL = configured ?? (import.meta.env.PROD ? '' : 'http://localhost:4000');

/** Where the API is, as a full URL, for showing people the address to post to. */
export const apiOrigin = () => BASE_URL || window.location.origin;

if (apiMisconfigured) {
  console.error(
    'VITE_API_URL was not set when this build was made. Rebuild with VITE_API_URL pointing at the API.'
  );
}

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
