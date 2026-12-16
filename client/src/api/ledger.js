import { request } from './client.js';

export function getLedger() {
  return request('/api/ledger');
}
