import { request } from './client.js';

export const listScenarios = () => request('/api/proof');
export const runScenario = (id) => request(`/api/proof/${id}`, { method: 'POST' });
