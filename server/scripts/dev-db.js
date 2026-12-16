/**
 * Runs the server against a temporary in-memory MongoDB.
 *
 * Lets a fresh clone run the whole app with no database installed.
 * Data disappears when the process stops, which is fine for a demo.
 */
import { spawn } from 'node:child_process';
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
console.log('Temporary MongoDB started');

const server = spawn(process.execPath, ['--watch', 'src/index.js'], {
  env: {
    ...process.env,
    PORT: process.env.PORT ?? '4555',
    MONGO_URI: mongo.getUri(),
    CLIENT_ORIGIN: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
    RECEIVER_SECRET: process.env.RECEIVER_SECRET ?? 'local-dev-secret',
    // Overridable, so a demo can be slowed down to watch retries wait.
    DELIVERY_TIMEOUT_MS: process.env.DELIVERY_TIMEOUT_MS ?? '2000',
    LEASE_MS: process.env.LEASE_MS ?? '8000',
    BACKOFF_BASE_MS: process.env.BACKOFF_BASE_MS ?? '1000',
    BACKOFF_MAX_MS: process.env.BACKOFF_MAX_MS ?? '8000',
  },
  stdio: 'inherit',
});

async function shutdown() {
  server.kill('SIGTERM');
  await mongo.stop();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
