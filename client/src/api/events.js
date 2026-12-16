import { request } from './client.js';

export function createEvent(body) {
  return request('/api/events', { method: 'POST', body: JSON.stringify(body) });
}

export function listEvents(params = {}) {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== '' && value != null)
  );
  return request(`/api/events?${query}`);
}

export function getEvent(eventId) {
  return request(`/api/events/${encodeURIComponent(eventId)}`);
}

export function replayEvent(eventId) {
  return request(`/api/events/${encodeURIComponent(eventId)}/replay`, { method: 'POST' });
}
