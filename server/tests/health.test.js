import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp({ clientOrigin: 'http://localhost:5173' });

describe('GET /health', () => {
  it('returns ok with a db state', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
    expect(typeof res.body.data.db).toBe('string');
  });
});

describe('unknown routes', () => {
  it('returns a 404 in the standard error shape', async () => {
    const res = await request(app).get('/nope');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
