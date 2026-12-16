import { Router } from 'express';
import { z } from 'zod';

import { Event } from '../models/Event.js';
import { Attempt } from '../models/Attempt.js';
import { Effect } from '../models/Effect.js';
import { Settings } from '../models/Settings.js';
import { ingestEvent } from '../services/ingest.js';
import { validate } from '../middleware/validate.js';
import { writeLimiter } from '../middleware/rateLimit.js';

const stormSchema = z.object({
  eventId: z.string().min(1).max(200),
  type: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  count: z.coerce.number().int().positive().max(100).default(50),
});

export function createDemoRouter({ receiverUrl, secret }) {
  const router = Router();

  /** Wipes demo data and restores the safe defaults: healthy and protected. */
  router.post('/reset', writeLimiter, async (req, res, next) => {
    try {
      await Promise.all([
        Event.deleteMany({}),
        Attempt.deleteMany({}),
        Effect.deleteMany({}),
        Settings.deleteMany({}),
      ]);
      res.json({ data: { reset: true, receiverMode: 'healthy', protection: true } });
    } catch (error) {
      next(error);
    }
  });

  /** Sends one eventId many times at once. Exactly one record should survive. */
  router.post('/storm/ingest', writeLimiter, validate(stormSchema), async (req, res, next) => {
    try {
      const { eventId, type, payload, count } = req.body;

      const results = await Promise.allSettled(
        Array.from({ length: count }, () => ingestEvent({ eventId, type, payload })),
      );

      const stored = results.filter((r) => r.status === 'fulfilled' && !r.value.isDuplicate).length;
      const duplicates = results.filter(
        (r) => r.status === 'fulfilled' && r.value.isDuplicate,
      ).length;

      res.json({ data: { sent: count, stored, duplicates } });
    } catch (error) {
      next(error);
    }
  });

  /** Hammers the receiver directly. With protection on, one effect should exist. */
  router.post('/storm/receiver', writeLimiter, validate(stormSchema), async (req, res, next) => {
    try {
      const { eventId, type, payload, count } = req.body;

      const calls = Array.from({ length: count }, (unused, index) =>
        fetch(receiverUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-receiver-secret': secret },
          // Attempt 2 keeps reply_lost from dropping the connection mid-storm.
          body: JSON.stringify({ eventId, type, payload, attempt: index + 2 }),
        }).then((response) => response.status),
      );

      const statuses = await Promise.all(calls);
      const effects = await Effect.countDocuments({ eventId });

      res.json({
        data: {
          sent: count,
          accepted: statuses.filter((s) => s === 200).length,
          effects,
          turnedAway: count - effects,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
