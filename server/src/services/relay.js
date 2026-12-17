import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import { Hook } from '../models/Hook.js';
import { Hit } from '../models/Hit.js';
import { Event } from '../models/Event.js';
import { Attempt } from '../models/Attempt.js';
import { AppError } from '../middleware/errors.js';
import { assertSafeDestination } from './netGuard.js';
import { RELAY_TYPE, MAX_EVENTS_PER_HOOK, HOOK_TTL_MS } from '../config/relay.js';

// ---------------------------------------------------------------- signing

/**
 * The signature a receiver can use to check a request really came from this
 * hook and was not altered on the way. The timestamp is part of what is
 * signed, so an old captured request cannot be replayed with a fresh date.
 */
export function sign(secret, timestamp, body) {
  return createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
}

export function verifySignature(secret, timestamp, body, header) {
  if (!timestamp || !header) return false;
  const expected = Buffer.from(`sha256=${sign(secret, timestamp, body)}`);
  const given = Buffer.from(String(header));
  // timingSafeEqual throws on a length mismatch, so compare lengths first.
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// ------------------------------------------------------------------ hooks

const TOKEN_PATTERN = /^[a-f0-9]{36}$/;

/** What the browser is allowed to see of a hook. */
export function publicHook(hook) {
  return {
    token: hook.token,
    ingestPath: `/in/${hook.token}`,
    catchPath: `/catch/${hook.token}`,
    secret: hook.secret,
    destinationUrl: hook.destinationUrl,
    catcherMode: hook.catcherMode,
    catcherIdempotent: hook.catcherIdempotent,
    createdAt: hook.createdAt,
    expiresAt: new Date(hook.lastUsedAt.getTime() + HOOK_TTL_MS),
  };
}

export async function createHook({ destinationUrl }, { allowPrivate = false } = {}) {
  const destination = destinationUrl ? await assertSafeDestination(destinationUrl, { allowPrivate }) : null;

  return Hook.create({
    // 18 random bytes is 36 hex characters: far too many to guess.
    token: randomBytes(18).toString('hex'),
    secret: `whsec_${randomBytes(24).toString('hex')}`,
    destinationUrl: destination,
  });
}

/** Finds a hook by its token and marks it as used, or throws a 404. */
export async function loadHook(token) {
  const hook = TOKEN_PATTERN.test(token)
    ? await Hook.findOneAndUpdate({ token }, { $set: { lastUsedAt: new Date() } }, { returnDocument: 'after' })
    : null;

  if (!hook) {
    throw new AppError('HOOK_NOT_FOUND', 'No endpoint with that token. It may have expired.', 404);
  }
  return hook;
}

export async function updateHook(hook, patch, { allowPrivate = false } = {}) {
  const changes = {};

  if ('destinationUrl' in patch) {
    changes.destinationUrl = patch.destinationUrl
      ? await assertSafeDestination(patch.destinationUrl, { allowPrivate })
      : null;
  }
  if ('catcherMode' in patch) changes.catcherMode = patch.catcherMode;
  if ('catcherIdempotent' in patch) changes.catcherIdempotent = patch.catcherIdempotent;

  return Hook.findOneAndUpdate({ token: hook.token }, { $set: changes }, { returnDocument: 'after' });
}

/** Everything a hook owns goes together. */
async function deleteOwnedBy(tokens) {
  const owned = { hookToken: { $in: tokens } };
  await Promise.all([Event.deleteMany(owned), Attempt.deleteMany(owned), Hit.deleteMany(owned)]);
}

export async function resetHook(token) {
  await deleteOwnedBy([token]);
}

/** Deletes hooks nobody has used for a day, and everything they own. */
export async function purgeExpiredHooks({ now = Date.now(), ttlMs = HOOK_TTL_MS } = {}) {
  const expired = await Hook.find({ lastUsedAt: { $lt: new Date(now - ttlMs) } }).select('token').lean();
  if (expired.length === 0) return 0;

  const tokens = expired.map((hook) => hook.token);
  await deleteOwnedBy(tokens);
  await Hook.deleteMany({ token: { $in: tokens } });
  return tokens.length;
}

// ----------------------------------------------------------------- events

/**
 * Stores an event for a hook once, however many times it is sent.
 *
 * The same rule as the original ingest: the unique index decides, not a check
 * made beforehand. Two requests can both find nothing and both try to insert;
 * exactly one wins and the loser gets duplicate key error 11000, which means
 * "already stored".
 */
export async function ingestRelayEvent({ hook, eventId, payload }) {
  const stored = await Event.countDocuments({ hookToken: hook.token });
  if (stored >= MAX_EVENTS_PER_HOOK) {
    throw new AppError(
      'HOOK_FULL',
      `This endpoint holds ${MAX_EVENTS_PER_HOOK} events, which is its limit. Reset it to continue.`,
      429,
    );
  }

  try {
    const event = await Event.create({ eventId, hookToken: hook.token, type: RELAY_TYPE, payload });
    return { event, isDuplicate: false };
  } catch (error) {
    if (error?.code !== 11000) throw error;

    const existing = await Event.findOneAndUpdate(
      { hookToken: hook.token, eventId },
      { $inc: { duplicateCount: 1 } },
      { returnDocument: 'after' },
    );
    return { event: existing, isDuplicate: true };
  }
}

export async function listHookEvents(token, { limit = 50 } = {}) {
  const filter = { hookToken: token };
  const [events, total] = await Promise.all([
    Event.find(filter).select('-leaseToken').sort({ createdAt: -1 }).limit(limit).lean(),
    Event.countDocuments(filter),
  ]);

  // How each event's latest attempt ended, so the map can show a delivery and
  // a bounce differently without fetching every event one by one.
  const latest = await Attempt.aggregate([
    { $match: { hookToken: token, eventId: { $in: events.map((event) => event.eventId) } } },
    { $sort: { number: -1 } },
    {
      $group: {
        _id: '$eventId',
        number: { $first: '$number' },
        httpStatus: { $first: '$httpStatus' },
        error: { $first: '$error' },
        outcome: { $first: '$outcome' },
        durationMs: { $first: '$durationMs' },
      },
    },
  ]);
  const byEvent = new Map(latest.map(({ _id, ...attempt }) => [_id, attempt]));

  return {
    events: events.map((event) => ({ ...event, lastAttempt: byEvent.get(event.eventId) ?? null })),
    total,
    limit,
  };
}

export async function getHookEvent(token, eventId) {
  const event = await Event.findOne({ hookToken: token, eventId }).select('-leaseToken').lean();
  if (!event) throw new AppError('EVENT_NOT_FOUND', `No event with id ${eventId}`, 404);

  const attempts = await Attempt.find({ hookToken: token, eventId }).sort({ number: 1 }).lean();
  return { ...event, attempts };
}

/**
 * Stops an event.
 *
 * Waiting (pending): cancelled at once. In the middle of a delivery: the
 * attempt cannot be recalled, so it is flagged, and when the attempt ends
 * without succeeding the event is cancelled instead of retried. Already
 * finished: nothing to cancel, and the caller is told why.
 */
export async function cancelEvent(token, eventId) {
  const cancelled = await Event.findOneAndUpdate(
    { hookToken: token, eventId, status: 'pending' },
    { $set: { status: 'cancelled', cancelledAt: new Date(), leaseToken: null, leaseUntil: null } },
    { returnDocument: 'after' },
  );
  if (cancelled) return { event: cancelled, result: 'cancelled' };

  const event = await Event.findOne({ hookToken: token, eventId });
  if (!event) throw new AppError('EVENT_NOT_FOUND', `No event with id ${eventId}`, 404);

  if (event.status === 'delivering') {
    const flagged = await Event.findOneAndUpdate(
      { _id: event._id, status: 'delivering' },
      { $set: { cancelRequested: true } },
      { returnDocument: 'after' },
    );
    // If it finished in the instant between the two reads, say what it became.
    if (flagged) return { event: flagged, result: 'stopping' };
    const settled = await Event.findOne({ _id: event._id });
    throw new AppError('EVENT_NOT_CANCELLABLE', `This event is already ${settled.status}`, 409);
  }

  throw new AppError('EVENT_NOT_CANCELLABLE', `This event is already ${event.status}`, 409);
}

// ----------------------------------------------------------------- catcher

export async function listHits(token, { limit = 100 } = {}) {
  return Hit.find({ hookToken: token })
    .select('-dedupeKey')
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

/**
 * What the catcher really did, counted from the rows it stored.
 *
 * events:  distinct event ids that were applied at least once.
 * effects: every applied row. More effects than events means work done twice.
 */
export async function buildHookLedger(token) {
  const rows = await Hit.aggregate([
    { $match: { hookToken: token, outcome: 'applied', eventId: { $ne: null } } },
    {
      $group: {
        _id: '$eventId',
        effects: { $sum: 1 },
        // Every applied row for one event carries the same amount, so any one
        // of them is what a single correct delivery would have produced.
        amount: { $first: '$amountPaise' },
        actualAmount: { $sum: { $ifNull: ['$amountPaise', 0] } },
      },
    },
  ]);

  const events = rows.length;
  const effects = rows.reduce((sum, row) => sum + row.effects, 0);

  return {
    events,
    effects,
    duplicates: effects - events,
    inSync: effects === events,
    // Amounts only appear when the payloads carried amountPaise.
    hasAmounts: rows.some((row) => typeof row.amount === 'number'),
    expectedPaise: rows.reduce((sum, row) => sum + (row.amount ?? 0), 0),
    actualPaise: rows.reduce((sum, row) => sum + row.actualAmount, 0),
  };
}

// ---------------------------------------------------------------- delivery

/**
 * Builds what to send for a relay event, from the hook as it is right now.
 *
 * Read at delivery time, not stored on the event, so changing the destination
 * affects events that are still waiting. The body is the payload exactly as
 * the sender posted it, and the signature covers those exact bytes.
 */
export function createTargetResolver({ selfBaseUrl, allowPrivateDestinations = false }) {
  return async function resolveTarget(event) {
    const hook = await Hook.findOne({ token: event.hookToken }).lean();
    if (!hook) return null;

    const body = JSON.stringify(event.payload ?? {});
    const timestamp = String(Math.floor(Date.now() / 1000));
    const attempt = String(event.attemptCount + 1);
    const builtIn = hook.destinationUrl === null;

    const recordHeaders = {
      'Content-Type': 'application/json',
      'Idempotency-Key': event.eventId,
      'X-Boomerang-Event-Id': event.eventId,
      'X-Boomerang-Attempt': attempt,
      'X-Boomerang-Timestamp': timestamp,
      'X-Boomerang-Signature': `sha256=${sign(hook.secret, timestamp, body)}`,
    };

    const url = builtIn ? `${selfBaseUrl}/catch/${hook.token}` : hook.destinationUrl;

    return {
      url,
      headers: { ...recordHeaders, 'User-Agent': 'Boomerang-Relay/1.0' },
      body,
      // The catcher is on this server, so loopback is expected there and only there.
      allowPrivate: builtIn || allowPrivateDestinations,
      label: builtIn ? 'Boomerang catcher' : new URL(url).host,
      recordHeaders,
    };
  };
}
