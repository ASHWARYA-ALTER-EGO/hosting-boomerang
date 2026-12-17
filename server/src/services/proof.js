import { Event } from '../models/Event.js';
import { Hit } from '../models/Hit.js';
import { AppError } from '../middleware/errors.js';
import { Hook } from '../models/Hook.js';
import { createHook, updateHook, ingestRelayEvent, cancelEvent, resetHook } from './relay.js';

const AMOUNT_PAISE = 50000;

/**
 * Each scenario states, before it runs, what a correct system must produce:
 * how many times Boomerang tries, and how many real effects the receiver ends
 * up with. The run then COUNTS what happened and compares. Nothing here
 * decides a result from the code path that was taken.
 *
 * Every scenario gets a brand new private endpoint, so it can never be
 * influenced by anything a visitor did, and it is deleted when the scenario
 * ends. The events go through the real ingest, the real worker, a real HTTP
 * request to the built-in catcher, and the real catcher's stored rows.
 */
export const SCENARIOS = [
  {
    id: 'healthy',
    name: 'Healthy receiver',
    why: 'One delivery, one charge.',
    catcher: { catcherMode: 'healthy', catcherIdempotent: true },
    expect: { status: 'delivered', attempts: 1, effects: 1 },
  },
  {
    id: 'same_id_twice',
    name: 'The same event sent twice',
    why: 'The sender repeats itself. Boomerang stores it once and the receiver acts once.',
    catcher: { catcherMode: 'healthy', catcherIdempotent: true },
    sendTwice: true,
    expect: { status: 'delivered', attempts: 1, effects: 1, stored: 1 },
  },
  {
    id: 'rejects',
    name: 'Receiver rejects it (4xx)',
    why: 'A 4xx is the final answer, so no retry and no charge.',
    catcher: { catcherMode: 'rejects', catcherIdempotent: true },
    expect: { status: 'failed', attempts: 1, effects: 0 },
  },
  {
    id: 'reply_lost_protected',
    name: 'Reply lost, receiver checks the id',
    why: 'Two deliveries, but the receiver refuses the second, so one charge.',
    catcher: { catcherMode: 'reply_lost', catcherIdempotent: true },
    expect: { status: 'delivered', attempts: 2, effects: 1 },
  },
  {
    id: 'reply_lost_unprotected',
    name: 'Reply lost, receiver does not check',
    why: 'Two deliveries and no check, so the customer pays twice. This is the bug.',
    catcher: { catcherMode: 'reply_lost', catcherIdempotent: false },
    expect: { status: 'delivered', attempts: 2, effects: 2 },
  },
  {
    id: 'cancel',
    name: 'Cancelled while waiting to retry',
    why: 'Cancelling stops the retries for good. The receiver is never contacted again.',
    catcher: { catcherMode: 'offline', catcherIdempotent: true },
    cancelAfterFirstAttempt: true,
    expect: { status: 'cancelled', retriesAfterCancel: 0, effects: 0 },
  },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Polls the stored event until the test says it is done, or time runs out. */
async function waitFor(eventId, hookToken, done, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const event = await Event.findOne({ eventId, hookToken }).lean();
    if (event && done(event)) return event;
    await sleep(80);
  }
  return Event.findOne({ eventId, hookToken }).lean();
}

export function describeScenarios() {
  return SCENARIOS.map(({ id, name, why, expect }) => ({ id, name, why, expect }));
}

/**
 * Runs one scenario end to end and returns the evidence.
 *
 * allowPrivate is passed through so the temporary endpoint is created the
 * same way a visitor's would be.
 */
export async function runScenario(id, { timeoutMs = 20000 } = {}) {
  const scenario = SCENARIOS.find((candidate) => candidate.id === id);
  if (!scenario) throw new AppError('UNKNOWN_SCENARIO', `No proof scenario called ${id}`, 404);

  const startedAt = Date.now();
  const hook = await createHook({ destinationUrl: null });

  try {
    await updateHook(hook, scenario.catcher);

    const eventId = `proof_${id}_${Math.random().toString(36).slice(2, 8)}`;
    const payload = { orderId: `ORD-${id}`, amountPaise: AMOUNT_PAISE };

    const first = await ingestRelayEvent({ hook, eventId, payload });
    // For the repeat test: the very same id, straight after. If Boomerang
    // stored it twice or queued it twice, the counts below would show it.
    const second = scenario.sendTwice ? await ingestRelayEvent({ hook, eventId, payload }) : null;

    let event;
    let retriesAfterCancel = null;
    if (scenario.cancelAfterFirstAttempt) {
      // Wait until the first attempt has failed and the event is waiting to
      // retry, then cancel it.
      await waitFor(eventId, hook.token, (e) => e.attemptCount >= 1 && e.status === 'pending', timeoutMs);
      await cancelEvent(hook.token, eventId);

      // An attempt already in flight cannot be recalled, so let it finish and
      // take the count once the event reads cancelled. Then leave the worker
      // alone for longer than any backoff and see whether it tries again.
      const settled = await waitFor(eventId, hook.token, (e) => e.status === 'cancelled', timeoutMs);
      await sleep(2500);
      event = await Event.findOne({ eventId, hookToken: hook.token }).lean();
      retriesAfterCancel = event.attemptCount - settled.attemptCount;
    } else {
      event = await waitFor(eventId, hook.token, (e) => ['delivered', 'failed', 'cancelled'].includes(e.status), timeoutMs);
    }

    // Counted from the rows the catcher stored, not from anything the code did.
    const hits = await Hit.find({ hookToken: hook.token }).sort({ createdAt: 1 }).lean();
    const stored = await Event.countDocuments({ hookToken: hook.token });

    const actual = {
      status: event?.status ?? 'missing',
      ...(retriesAfterCancel === null ? { attempts: event?.attemptCount ?? 0 } : { retriesAfterCancel }),
      effects: hits.filter((hit) => hit.outcome === 'applied').length,
      ...(scenario.expect.stored !== undefined ? { stored } : {}),
    };

    const mismatches = Object.keys(scenario.expect).filter((key) => scenario.expect[key] !== actual[key]);
    if (scenario.sendTwice && !(first.isDuplicate === false && second.isDuplicate === true)) {
      mismatches.push('duplicate_detected');
    }

    return {
      id: scenario.id,
      name: scenario.name,
      why: scenario.why,
      catcher: scenario.catcher,
      expected: scenario.expect,
      actual,
      pass: mismatches.length === 0,
      failureReason: mismatches.length === 0 ? null : `Differs on: ${mismatches.join(', ')}`,
      // What the catcher really saw, request by request.
      evidence: hits.map((hit) => ({
        attempt: hit.attempt,
        outcome: hit.outcome,
        status: hit.status,
        signatureValid: hit.signatureValid,
      })),
      durationMs: Date.now() - startedAt,
    };
  } finally {
    await resetHook(hook.token);
    await Hook.deleteOne({ token: hook.token });
  }
}
