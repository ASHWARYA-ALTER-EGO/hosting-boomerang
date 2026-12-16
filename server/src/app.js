import express from 'express';
import helmet from 'helmet';
import cors from 'cors';

import { dbState } from './config/db.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { eventsRouter } from './routes/events.js';

/**
 * Builds the Express app without listening, so tests can drive it directly.
 */
export function createApp({ clientOrigin }) {
  const app = express();

  // Railway terminates TLS in front of us, so trust its proxy headers.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '32kb' }));

  app.get('/health', (req, res) => {
    res.status(200).json({
      data: { status: 'ok', db: dbState(), uptimeSeconds: Math.round(process.uptime()) },
    });
  });

  app.use('/api/events', eventsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
