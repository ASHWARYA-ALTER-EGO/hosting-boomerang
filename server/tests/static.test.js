import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';

// A tiny stand-in for the built client, so no real build is needed.
const dist = mkdtempSync(join(tmpdir(), 'boomerang-dist-'));
mkdirSync(join(dist, 'assets'));
writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Boomerang</title>');
writeFileSync(join(dist, 'assets', 'app-abc123.js'), 'console.log(1)');

const app = createApp({ clientOrigin: 'http://localhost:5173', clientDist: dist });

describe('serving the built client', () => {
  it('serves index.html at / and refuses to cache it', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Boomerang</title>');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('falls back to index.html for client-side routes', async () => {
    const res = await request(app).get('/events/some-route').set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Boomerang</title>');
  });

  it('caches fingerprinted assets for a year', async () => {
    const res = await request(app).get('/assets/app-abc123.js');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('immutable');
  });

  it('keeps unknown API paths as JSON 404s, not the HTML page', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('still answers /health as JSON', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });
});

describe('without a built client', () => {
  it('stays API-only', async () => {
    const res = await request(createApp({ clientOrigin: 'http://localhost:5173' })).get('/');
    expect(res.status).toBe(404);
  });
});
