import { request } from './client.js';

export function runProof() {
  return request('/api/proof/run', { method: 'POST' });
}

export function getProof() {
  return request('/api/proof');
}
