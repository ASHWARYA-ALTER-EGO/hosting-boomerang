import { randomUUID } from 'node:crypto';

import { Event } from '../models/Event.js';
import { Attempt } from '../models/Attempt.js';
import { nextAttemptDate } from './backoff.js';
import { postJson } from './httpPost.js';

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

/**
 * What to send and where, for the built-in demo receiver.
 *
 * A target is plain data: url, headers, body, and whether a private address is
 * acceptable. Relay events build theirs from the visitor's hook instead.
 */
export function legacyTarget({ event, receiverUrl, secret }) {
  return {
    url: receiverUrl,
    headers: { 'Content-Type': 'application/json', 'x-receiver-secret': secret },
    body: JSON.stringify({
      eventId: event.eventId,
      type: event.type,
      payload: event.payload,
      attempt: event.attemptCount + 1,
    }),
    // The demo receiver lives on this same server, so loopback is expected.
    allowPrivate: true,
    label: null,
    recordHeaders: null,
  };
}

/** Posts the event to its target, giving up after timeoutMs. */
export function callTarget({ target, timeoutMs }) {
  return postJson({
    url: target.url,
    headers: target.headers,
    body: target.body,
    timeoutMs,
    allowPrivate: target.allowPrivate,
  });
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
export async function recordAttempt({ event, result, trigger, config, target = null }) {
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

  // Someone cancelled while this attempt was in flight. It could not be
  // recalled, so it ran; if it did not deliver, stop here rather than retry.
  let finalEvent = updated;
  if (outcome === 'retrying' && updated.cancelRequested) {
    finalEvent = await Event.findOneAndUpdate(
      { _id: updated._id, status: 'pending' },
      { $set: { status: 'cancelled', cancelledAt: new Date(), cancelRequested: false } },
      { returnDocument: 'after' },
    );
  }

  await Attempt.create({
    eventId: event.eventId,
    hookToken: event.hookToken ?? null,
    number: attemptNumber,
    trigger,
    startedAt: result.startedAt,
    durationMs: result.durationMs,
    httpStatus: result.httpStatus,
    error: result.error,
    outcome,
    destination: target?.label ?? null,
    requestHeaders: target?.recordHeaders ?? null,
    responseSnippet: result.responseSnippet ?? null,
  });

  return { event: finalEvent ?? updated, outcome, attemptNumber };
}

/**
 * One full delivery: send to the target, then record what happened.
 *
 * Callers either pass a ready made target, or receiverUrl and secret for the
 * built-in demo receiver.
 */
export async function deliverEvent({ event, receiverUrl, secret, target, config, trigger = 'auto' }) {
  const resolved = target ?? legacyTarget({ event, receiverUrl, secret });
  const result = await callTarget({ target: resolved, timeoutMs: config.timeoutMs });

  return recordAttempt({ event, result, trigger, config, target: resolved });
}
