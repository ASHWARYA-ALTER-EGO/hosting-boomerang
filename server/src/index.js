import { env } from './config/env.js';
import { createApp } from './app.js';
import { connectDb, disconnectDb } from './config/db.js';

async function start() {
  await connectDb(env.MONGO_URI);

  const app = createApp({ clientOrigin: env.CLIENT_ORIGIN });
  // Host 0.0.0.0 so the container accepts traffic from outside itself.
  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`Boomerang API listening on port ${env.PORT}`);
  });

  async function shutdown(signal) {
    console.log(`${signal} received, shutting down`);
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
