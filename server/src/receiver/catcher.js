import { Router } from 'express';

import { Hook } from '../models/Hook.js';
import { Hit } from '../models/Hit.js';
import { verifySignature } from '../services/relay.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Boomerang's own destination, for anyone without a server to point at.
 *
 * It is the per visitor version of the receiver simulator: the visitor picks
 * how it behaves, and it keeps a row for every request that reaches it. It is
 * the only place in the relay that performs a "real world" action, so any
 * duplicate here has exactly one possible cause.
 */
export function createCatcherRouter({ slowDelayMs }) {
  const router = Router();

  router.post('/:token', async (req, res, next) => {
    try {
      const hook = await Hook.findOne({ token: req.params.token }).lean();
      if (!hook) {
        return res.status(404).json({
          error: { code: 'HOOK_NOT_FOUND', message: 'No catcher with that token', details: null },
        });
      }

      const rawBody = req.rawBody ? req.rawBody.toString('utf8') : '';
      const eventId = req.get('x-boomerang-event-id') ?? null;
      const attempt = Number(req.get('x-boomerang-attempt')) || 1;
      const amount = req.body?.amountPaise;

      const record = (outcome, status, extra = {}) =>
        Hit.create({
          hookToken: hook.token,
          eventId,
          attempt,
          mode: hook.catcherMode,
          idempotent: hook.catcherIdempotent,
          outcome,
          status,
          signatureValid: verifySignature(
            hook.secret,
            req.get('x-boomerang-timestamp'),
            rawBody,
            req.get('x-boomerang-signature'),
          ),
          body: rawBody.slice(0, 500),
          amountPaise: Number.isFinite(amount) ? amount : null,
          ...extra,
        });

      switch (hook.catcherMode) {
        // Down. Nothing is saved, and 503 is retryable.
        case 'offline':
          await record('refused', 503);
          return res.status(503).json({
            error: { code: 'CATCHER_OFFLINE', message: 'The catcher is offline', details: null },
          });

        // Business rejection. Nothing is saved, and a 4xx must not be retried.
        case 'rejects':
          await record('rejected', 400);
          return res.status(400).json({
            error: { code: 'CATCHER_REJECTED', message: 'The catcher rejected this event', details: null },
          });

        // Answers only after the caller has given up. Saves nothing.
        case 'slow':
          await record('late', 200);
          await sleep(slowDelayMs);
          return res.status(200).json({ data: { ok: true, late: true } });

        // The nastiest case: the work happens, then the answer is lost.
        // Boomerang cannot tell this apart from "never arrived", so it retries.
        case 'reply_lost': {
          const result = await apply({ hook, eventId, record });
          if (attempt === 1) {
            req.socket.destroy();
            return undefined;
          }
          return res.status(200).json({ data: result });
        }

        case 'healthy':
        default:
          return res.status(200).json({ data: await apply({ hook, eventId, record }) });
      }
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

/**
 * Performs the real world action, once or twice depending on protection.
 *
 * With protection on, dedupeKey is set and the unique sparse index refuses a
 * second write. With it off the field is left out entirely, so the index
 * ignores the row and the duplicate goes through. That is the bug this whole
 * project exists to demonstrate, so it is allowed to happen here on purpose.
 */
async function apply({ hook, eventId, record }) {
  const protectedByKey = hook.catcherIdempotent && eventId !== null;

  try {
    await record('applied', 200, protectedByKey ? { dedupeKey: `${hook.token}:${eventId}` } : {});
    return { ok: true, applied: true };
  } catch (error) {
    // Already applied. The work is done, so this is a success, not a failure.
    if (error?.code === 11000) {
      await record('duplicate_blocked', 200);
      return { ok: true, applied: false, duplicateBlocked: true };
    }
    throw error;
  }
}
