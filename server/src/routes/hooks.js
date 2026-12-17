import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';

import { validate } from '../middleware/validate.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import { AppError } from '../middleware/errors.js';
import { CATCHER_MODES } from '../config/relay.js';
import { replayEvent } from '../services/events.js';
import {
  createHook,
  loadHook,
  updateHook,
  resetHook,
  publicHook,
  ingestRelayEvent,
  listHookEvents,
  getHookEvent,
  cancelEvent,
  listHits,
  buildHookLedger,
} from '../services/relay.js';

// A blank box means "use the built-in catcher", the same as leaving it out.
const destination = z
  .string()
  .max(500)
  .nullable()
  .optional()
  .transform((value) => (value && value.trim() ? value.trim() : null));

const createSchema = z.object({ destinationUrl: destination });

const patchSchema = z
  .object({
    destinationUrl: destination,
    catcherMode: z.enum(CATCHER_MODES),
    catcherIdempotent: z.boolean(),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'Nothing to change');

const listSchema = z.object({ limit: z.coerce.number().int().positive().max(100).default(50) });

/** Everything a visitor does with their own endpoint, under /api/hooks/:token. */
export function createHooksRouter({ allowPrivateDestinations = false, createLimit = 30 } = {}) {
  const router = Router();

  // Making an endpoint is the one thing a stranger can do for free, so it is
  // the one thing with its own, much tighter, limit. Tests raise it.
  const createLimiter = rateLimit({
    windowMs: 60 * 60_000,
    limit: createLimit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: { code: 'RATE_LIMITED', message: 'Too many endpoints created, try again later', details: null },
    },
  });

  const options = { allowPrivate: allowPrivateDestinations };

  router.post('/', createLimiter, validate(createSchema), async (req, res, next) => {
    try {
      const hook = await createHook(req.body, options);
      res.status(201).json({ data: { hook: publicHook(hook) } });
    } catch (error) {
      next(error);
    }
  });

  // Every route below needs a real hook, found by the token in the path.
  router.use('/:token', async (req, res, next) => {
    try {
      req.hook = await loadHook(req.params.token);
      next();
    } catch (error) {
      next(error);
    }
  });

  router.get('/:token', (req, res) => {
    res.json({ data: { hook: publicHook(req.hook) } });
  });

  router.patch('/:token', writeLimiter, validate(patchSchema), async (req, res, next) => {
    try {
      const hook = await updateHook(req.hook, req.body, options);
      res.json({ data: { hook: publicHook(hook) } });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:token/events', validate(listSchema, 'query'), async (req, res, next) => {
    try {
      res.json({ data: await listHookEvents(req.hook.token, req.validatedQuery) });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:token/events/:eventId', async (req, res, next) => {
    try {
      res.json({ data: { event: await getHookEvent(req.hook.token, req.params.eventId) } });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:token/events/:eventId/cancel', writeLimiter, async (req, res, next) => {
    try {
      res.json({ data: await cancelEvent(req.hook.token, req.params.eventId) });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:token/events/:eventId/replay', writeLimiter, async (req, res, next) => {
    try {
      res.json({ data: { event: await replayEvent(req.params.eventId, req.hook.token) } });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:token/hits', async (req, res, next) => {
    try {
      res.json({ data: { hits: await listHits(req.hook.token) } });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:token/ledger', async (req, res, next) => {
    try {
      res.json({ data: { ledger: await buildHookLedger(req.hook.token) } });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:token/reset', writeLimiter, async (req, res, next) => {
    try {
      await resetHook(req.hook.token);
      res.json({ data: { reset: true } });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

/**
 * The public endpoint a visitor's own systems post to: POST /in/:token.
 *
 * Anything JSON is accepted. The event id comes from an Idempotency-Key or
 * X-Event-Id header, or an eventId or id field in the body, and is made up if
 * the sender gave none (in which case nothing can be deduplicated).
 */
export function createIngestRouter() {
  const router = Router();

  router.post('/:token', writeLimiter, async (req, res, next) => {
    try {
      const hook = await loadHook(req.params.token);
      const payload = req.body ?? {};

      const candidates = [req.get('idempotency-key'), req.get('x-event-id'), payload.eventId, payload.id];
      const supplied = candidates.find((value) => typeof value === 'string' || typeof value === 'number');
      const eventId = supplied === undefined ? `evt_${randomBytes(6).toString('hex')}` : String(supplied).trim();

      if (eventId.length === 0 || eventId.length > 200) {
        throw new AppError('INVALID_EVENT_ID', 'The event id must be between 1 and 200 characters', 400);
      }

      const { event, isDuplicate } = await ingestRelayEvent({ hook, eventId, payload });

      // 202 says "accepted for delivery", 200 says "we already had this one".
      res.status(isDuplicate ? 200 : 202).json({
        data: {
          eventId: event.eventId,
          duplicate: isDuplicate,
          status: event.status,
          message: isDuplicate
            ? 'Already stored. This copy was not queued again.'
            : 'Stored and queued for delivery.',
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
