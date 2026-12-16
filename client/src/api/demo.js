import { request } from './client.js';

export function resetDemo() {
  return request('/api/demo/reset', { method: 'POST' });
}

export function stormIngest(body) {
  return request('/api/demo/storm/ingest', { method: 'POST', body: JSON.stringify(body) });
}

export function stormReceiver(body) {
  return request('/api/demo/storm/receiver', { method: 'POST', body: JSON.stringify(body) });
}
