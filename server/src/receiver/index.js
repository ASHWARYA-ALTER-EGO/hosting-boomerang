import { Router } from 'express';

import { Effect } from '../models/Effect.js';
import { getSettings } from '../models/Settings.js';
import { getEventType } from '../config/eventTypes.js';

/**
 * A stand-in for somebody else's webhook endpoint.
 *
 * It is deliberately the only place that performs a "real world" action, so
 * every duplicate charge in this project has exactly one possible cause.
 */
export function createReceiverRouter({ secret, slowDelayMs }) {
  const router = Router();

  router.post('/webhook', async (req, res, next) => {
    if (req.get('x-receiver-secret') !== secret) {
      return res.status(401).json({
        error: { code: 'BAD_SECRET', message: 'Missing or wrong receiver secret', details: null },
      });
    }

    const { eventId, type, payload, attempt } = req.body ?? {};
    const eventType = getEventType(type);
    if (!eventType) {
      return res.status(400).json({
        error: { code: 'UNKNOWN_TYPE', message: `Unknown event type: ${type}`, details: null },
      });
    }

    try {
      const settings = await getSettings();

      switch (settings.receiverMode) {
        // Down. Nothing is saved, and 503 is retryable.
        case 'offline':
          return res.status(503).json({
            error: { code: 'RECEIVER_OFFLINE', message: 'Receiver is offline', details: null },
          });

        // Business rejection. Nothing is saved, and 4xx must not be retried.
        case 'rejects':
          return res.status(400).json({
            error: {
              code: 'RECEIVER_REJECTED',
              message: 'Receiver rejected this event',
              details: null,
            },
          });

        // Answers only after the caller has already given up. Saves nothing.
        case 'slow':
          await new Promise((resolve) => setTimeout(resolve, slowDelayMs));
          return res.status(200).json({ data: { ok: true, late: true } });

        // The nastiest case: the work happens, then the answer is lost.
        // Boomerang cannot tell this apart from "never arrived", so it retries.
        case 'reply_lost': {
          const result = await saveEffect({ eventId, type, payload, settings });
          if (attempt === 1) {
            req.socket.destroy();
            return undefined;
          }
          return res.status(200).json({ data: result });
        }

        case 'healthy':
        default: {
          const result = await saveEffect({ eventId, type, payload, settings });
          return res.status(200).json({ data: result });
        }
      }
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

/**
 * Performs the real-world action, once or twice depending on protection.
 *
 * With protection on, dedupeKey is set and the unique sparse index rejects a
 * second write. With it off the field is omitted entirely, so the index
 * ignores the row and the duplicate goes through, which is the bug we exist
 * to demonstrate.
 */
async function saveEffect({ eventId, type, payload, settings }) {
  const quantity = getEventType(type).quantity(payload);

  const effect = { eventId, type, quantity };
  if (settings.protection) {
    effect.dedupeKey = `${type}:${eventId}`;
  }

  try {
    await Effect.create(effect);
    return { ok: true, applied: true };
  } catch (error) {
    // Already applied. The work is done, so this is a success, not a failure.
    if (error?.code === 11000) {
      return { ok: true, applied: false, duplicateBlocked: true };
    }
    throw error;
  }
}
