import { randomUUID } from 'node:crypto';

import { Event } from '../models/Event.js';
import { Attempt } from '../models/Attempt.js';
import { nextAttemptDate } from './backoff.js';

/**
 * Takes ownership of one due event, atomically.
 *
 * findOneAndUpdate finds and writes in a single database operation, so two
 * workers racing for the same event cannot both win: the second one's filter
 * no longer matches and it gets null.
 *
 * An event is due when it is pending and its time has come, or when it is
 * stuck in delivering with an expired lease, which is how a worker that
 * crashed mid-delivery is recovered.
 */
export async function claimDueEvent({ now = new Date(), leaseMs }) {
  const leaseToken = randomUUID();

  return Event.findOneAndUpdate(
    {
      $or: [
        { status: 'pending', nextAttemptAt: { $lte: now } },
        { status: 'delivering', leaseUntil: { $lte: now } },
      ],
    },
    {
      $set: {
        status: 'delivering',
        leaseToken,
        leaseUntil: new Date(now.getTime() + leaseMs),
      },
    },
    { returnDocument: 'after', sort: { nextAttemptAt: 1 } },
  );
}

/** Posts the event to the receiver, giving up after timeoutMs. */
export async function callReceiver({ event, receiverUrl, secret, timeoutMs }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = new Date();

  try {
    const response = await fetch(receiverUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-receiver-secret': secret },
      body: JSON.stringify({
        eventId: event.eventId,
        type: event.type,
        payload: event.payload,
        attempt: event.attemptCount + 1,
      }),
      signal: controller.signal,
    });

    return {
      startedAt,
      durationMs: Date.now() - startedAt.getTime(),
      httpStatus: response.status,
      error: null,
    };
  } catch (error) {
    // A timeout and a dropped connection both land here, with no status.
    return {
      startedAt,
      durationMs: Date.now() - startedAt.getTime(),
      httpStatus: null,
      error: error.name === 'AbortError' ? 'Timed out waiting for the receiver' : error.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 2xx is done. 4xx is the receiver's final answer. Everything else retries
 * until the cap.
 *
 * attemptInRound counts attempts since the last replay; it falls back to
 * attemptNumber for an event that has never been replayed, so the cap means
 * the same thing in both cases.
 */
export function decideOutcome({ httpStatus, attemptNumber, maxAttempts, attemptInRound }) {
  if (httpStatus !== null && httpStatus >= 200 && httpStatus < 300) {
    return 'delivered';
  }
  if (httpStatus !== null && httpStatus >= 400 && httpStatus < 500) {
    return 'failed';
  }
  return (attemptInRound ?? attemptNumber) >= maxAttempts ? 'failed' : 'retrying';
}

/**
 * Writes the result of one attempt.
 *
 * Every write is filtered on leaseToken. A worker whose lease expired while it
 * was waiting has already lost the event to somebody else, and must not write
 * a stale result over the new owner's work.
 */
export async function recordAttempt({ event, result, trigger, config }) {
  const attemptNumber = event.attemptCount + 1;
  // Attempts made since the last replay. Without the offset a replayed event
  // would be at its cap immediately and fail on the first try.
  const attemptInRound = attemptNumber - (event.replayOffset ?? 0);
  const outcome = decideOutcome({
    httpStatus: result.httpStatus,
    attemptNumber,
    maxAttempts: config.maxAttempts,
    attemptInRound,
  });

  const update = {
    $set: { status: outcome === 'retrying' ? 'pending' : outcome, lastError: result.error },
    $inc: { attemptCount: 1 },
  };

  if (outcome === 'retrying') {
    update.$set.nextAttemptAt = nextAttemptDate(attemptNumber, config.backoff);
    update.$set.leaseToken = null;
    update.$set.leaseUntil = null;
  } else {
    update.$set.leaseToken = null;
    update.$set.leaseUntil = null;
  }

  const updated = await Event.findOneAndUpdate(
    { eventId: event.eventId, leaseToken: event.leaseToken },
    update,
    { returnDocument: 'after' },
  );

  // Lost the lease: somebody else owns this event now, so write nothing.
  if (!updated) return null;

  await Attempt.create({
    eventId: event.eventId,
    number: attemptNumber,
    trigger,
    startedAt: result.startedAt,
    durationMs: result.durationMs,
    httpStatus: result.httpStatus,
    error: result.error,
    outcome,
  });

  return { event: updated, outcome, attemptNumber };
}

/** One full delivery: call the receiver, then record what happened. */
export async function deliverEvent({ event, receiverUrl, secret, config, trigger = 'auto' }) {
  const result = await callReceiver({
    event,
    receiverUrl,
    secret,
    timeoutMs: config.timeoutMs,
  });

  return recordAttempt({ event, result, trigger, config });
}
