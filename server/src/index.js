import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { env } from './config/env.js';
import { createApp } from './app.js';
import { connectDb, disconnectDb, syncAllIndexes } from './config/db.js';
import { createWorker } from './worker/index.js';
import { createTargetResolver, purgeExpiredHooks } from './services/relay.js';

// The one-service Docker image copies the built client to ./public next to src.
// Locally that folder is absent, so the server stays API-only.
const clientDir = fileURLToPath(new URL('../public', import.meta.url));

async function start() {
  await connectDb(env.MONGO_URI);
  await syncAllIndexes();

  const app = createApp({
    clientOrigin: env.CLIENT_ORIGIN,
    clientDist: existsSync(clientDir) ? clientDir : null,
    allowPrivateDestinations: env.ALLOW_PRIVATE_DESTINATIONS,
    receiverSecret: env.RECEIVER_SECRET,
    // Slow mode must outlast the delivery timeout, or it would not be slow.
    slowDelayMs: env.DELIVERY_TIMEOUT_MS * 2,
  });

  // Host 0.0.0.0 so the container accepts traffic from outside itself.
  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`Boomerang API listening on port ${env.PORT}`);
  });

  // The worker delivers to our own receiver over real HTTP, in this process.
  const worker = createWorker({
    receiverUrl: `http://127.0.0.1:${env.PORT}/receiver/webhook`,
    secret: env.RECEIVER_SECRET,
    resolveTarget: createTargetResolver({
      selfBaseUrl: `http://127.0.0.1:${env.PORT}`,
      allowPrivateDestinations: env.ALLOW_PRIVATE_DESTINATIONS,
    }),
    config: {
      timeoutMs: env.DELIVERY_TIMEOUT_MS,
      leaseMs: env.LEASE_MS,
      maxAttempts: env.MAX_ATTEMPTS,
      backoff: {
        baseMs: env.BACKOFF_BASE_MS,
        factor: env.BACKOFF_FACTOR,
        maxMs: env.BACKOFF_MAX_MS,
      },
    },
  }).start();

  // Endpoints nobody has used for a day are deleted, with everything they own.
  const purge = () =>
    purgeExpiredHooks().catch((error) => console.error('Purge failed:', error.message));
  purge();
  const purgeTimer = setInterval(purge, 10 * 60_000);
  purgeTimer.unref();

  async function shutdown(signal) {
    console.log(`${signal} received, shutting down`);
    clearInterval(purgeTimer);
    await worker.stop();
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
    // Do not hang forever if a connection refuses to close.
    setTimeout(() => process.exit(1), 10000).unref();
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});
