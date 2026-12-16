import express from 'express';
import helmet from 'helmet';
import cors from 'cors';

import { dbState } from './config/db.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { eventsRouter } from './routes/events.js';
import { settingsRouter } from './routes/settings.js';
import { ledgerRouter } from './routes/ledger.js';
import { createDemoRouter } from './routes/demo.js';
import { proofRouter } from './routes/proof.js';
import { createReceiverRouter } from './receiver/index.js';

/**
 * Builds the Express app without listening, so tests can drive it directly.
 */
export function createApp({
  clientOrigin,
  receiverSecret = 'test-secret',
  slowDelayMs = 5000,
  receiverUrl = null,
}) {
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
  app.use('/api/settings', settingsRouter);
  app.use('/api/ledger', ledgerRouter);
  app.use('/api/proof', proofRouter);
  app.use(
    '/api/demo',
    createDemoRouter({
      receiverUrl: receiverUrl ?? `http://127.0.0.1:${process.env.PORT ?? 4000}/receiver/webhook`,
      secret: receiverSecret,
    }),
  );
  app.use('/receiver', createReceiverRouter({ secret: receiverSecret, slowDelayMs }));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
