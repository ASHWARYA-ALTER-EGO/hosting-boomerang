import { request } from './client.js';

const hookPath = (token) => `/api/hooks/${token}`;
const eventPath = (token, eventId) => `${hookPath(token)}/events/${encodeURIComponent(eventId)}`;
const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const createHook = (destinationUrl = null) => request('/api/hooks', json('POST', { destinationUrl }));
export const getHook = (token) => request(hookPath(token));
export const patchHook = (token, patch) => request(hookPath(token), json('PATCH', patch));
export const resetHook = (token) => request(`${hookPath(token)}/reset`, { method: 'POST' });

export const listEvents = (token) => request(`${hookPath(token)}/events?limit=50`);
export const getEvent = (token, eventId) => request(eventPath(token, eventId));
export const cancelEvent = (token, eventId) => request(`${eventPath(token, eventId)}/cancel`, { method: 'POST' });
export const replayEvent = (token, eventId) => request(`${eventPath(token, eventId)}/replay`, { method: 'POST' });

export const listHits = (token) => request(`${hookPath(token)}/hits`);
export const getLedger = (token) => request(`${hookPath(token)}/ledger`);

/**
 * Posts an event to a visitor's own public endpoint, exactly as their systems
 * would. The id goes in the Idempotency-Key header, which is how a real sender
 * tells Boomerang "this is the same event as before".
 */
export function sendEvent(token, body, eventId) {
  return request(`/in/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(eventId ? { 'Idempotency-Key': eventId } : {}) },
    body: JSON.stringify(body),
  });
}
