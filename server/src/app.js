import { join } from 'node:path';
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
import { createCatcherRouter } from './receiver/catcher.js';
import { createHooksRouter, createIngestRouter } from './routes/hooks.js';

/**
 * Builds the Express app without listening, so tests can drive it directly.
 */
export function createApp({
  clientOrigin,
  receiverSecret = 'test-secret',
  slowDelayMs = 5000,
  receiverUrl = null,
  clientDist = null,
  // Local development only: lets the relay reach a server on the same machine.
  allowPrivateDestinations = false,
  hookCreateLimit = 30,
}) {
  const app = express();

  // Railway terminates TLS in front of us, so trust its proxy headers.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: clientOrigin }));
  app.use(
    express.json({
      limit: '32kb',
      // The catcher checks signatures against the exact bytes that arrived,
      // and re-serialising the parsed body would not always match them.
      verify: (req, res, buffer) => {
        req.rawBody = buffer;
      },
    }),
  );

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

  // The relay: private endpoints, the public URL events are posted to, and the
  // built-in destination for anyone without a server of their own.
  app.use('/api/hooks', createHooksRouter({ allowPrivateDestinations, createLimit: hookCreateLimit }));
  app.use('/in', createIngestRouter());
  app.use('/catch', createCatcherRouter({ slowDelayMs }));

  // One-service deployment: when a built client sits beside the API, serve it
  // from the same origin. Unknown API paths still fall through to the JSON 404.
  if (clientDist) {
    app.use(
      express.static(clientDist, {
        index: false,
        setHeaders(res, filePath) {
          // Vite fingerprints everything under /assets, so it can be cached forever.
          if (filePath.includes(`${join(clientDist, 'assets')}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.use((req, res, next) => {
      const isApiPath = /^\/(api|receiver|health)(\/|$)/.test(req.path);
      if ((req.method !== 'GET' && req.method !== 'HEAD') || isApiPath) return next();
      // index.html must never be cached, or a new deploy would not be picked up.
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(join(clientDist, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
