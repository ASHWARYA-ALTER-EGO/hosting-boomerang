import { Event } from '../models/Event.js';
import { Effect } from '../models/Effect.js';
import { Attempt } from '../models/Attempt.js';
import { Settings, getSettings } from '../models/Settings.js';
import { ingestEvent } from './ingest.js';
import { AppError } from '../middleware/errors.js';

const AMOUNT_PAISE = 50000;

/**
 * Each scenario states, before it runs, how many business effects a correct
 * system must produce. The run then counts what really happened and compares.
 * Nothing here decides a result from the code path taken.
 */
const SCENARIOS = [
  {
    id: 'healthy',
    name: 'Healthy receiver',
    settings: { receiverMode: 'healthy', protection: true },
    expectedEffects: 1,
    expectedStatus: 'delivered',
    why: 'One delivery, one charge.',
  },
  {
    id: 'rejects',
    name: 'Receiver rejects (4xx)',
    settings: { receiverMode: 'rejects', protection: true },
    expectedEffects: 0,
    expectedStatus: 'failed',
    why: 'A 4xx is final, so no retry and no charge.',
  },
  {
    id: 'reply_lost_protected',
    name: 'Reply lost, receiver idempotent',
    settings: { receiverMode: 'reply_lost', protection: true },
    expectedEffects: 1,
    expectedStatus: 'delivered',
    why: 'Two deliveries, but the receiver refuses the second, so one charge.',
  },
  {
    id: 'reply_lost_unprotected',
    name: 'Reply lost, receiver NOT idempotent',
    settings: { receiverMode: 'reply_lost', protection: false },
    expectedEffects: 2,
    expectedStatus: 'delivered',
    why: 'Two deliveries and no idempotency check, so the customer pays twice.',
  },
];

let running = false;
let lastReport = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits for the worker to drive the event to a terminal state. */
async function waitForSettled(eventId, timeoutMs) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const event = await Event.findOne({ eventId }).lean();
    if (event && (event.status === 'delivered' || event.status === 'failed')) {
      // reply_lost needs its second delivery, which happens after the retry.
      await sleep(300);
      return await Event.findOne({ eventId }).lean();
    }
    await sleep(250);
  }

  return Event.findOne({ eventId }).lean();
}

async function applySettings(patch) {
  await getSettings();
  await Settings.updateOne({ key: 'singleton' }, { $set: patch });
}

/**
 * Runs the delivery scenarios in order against the real backend and reports
 * what the database holds afterwards. A scenario that fails is reported as a
 * failure; nothing is retried or hidden to make the report look better.
 */
export async function runProof({ timeoutPerScenarioMs = 25000 } = {}) {
  if (running) {
    throw new AppError('PROOF_RUN_IN_PROGRESS', 'A proof run is already in progress', 409);
  }
  running = true;

  const startedAt = new Date();
  const before = await getSettings();
  const restore = { receiverMode: before.receiverMode, protection: before.protection };
  const results = [];

  try {
    // Start from an empty ledger so the counts below mean what they say.
    await Promise.all([Event.deleteMany({}), Attempt.deleteMany({}), Effect.deleteMany({})]);

    for (const scenario of SCENARIOS) {
      const eventId = `proof_${scenario.id}_${Date.now().toString(36)}`;
      await applySettings(scenario.settings);

      const scenarioStart = Date.now();
      await ingestEvent({
        eventId,
        type: 'payment.completed',
        payload: { orderId: `PROOF-${scenario.id}`, amountPaise: AMOUNT_PAISE },
      });

      const event = await waitForSettled(eventId, timeoutPerScenarioMs);

      // Every number below is read back from storage, not inferred.
      const effects = await Effect.find({ eventId }).lean();
      const attempts = await Attempt.countDocuments({ eventId });
      const actualCharge = effects.reduce((sum, effect) => sum + effect.quantity, 0);
      const expectedCharge = scenario.expectedEffects * AMOUNT_PAISE;

      const statusMatches = event?.status === scenario.expectedStatus;
      const chargeMatches = actualCharge === expectedCharge;

      results.push({
        id: scenario.id,
        name: scenario.name,
        why: scenario.why,
        eventId,
        protection: scenario.settings.protection,
        receiverMode: scenario.settings.receiverMode,
        expectedCharge,
        actualCharge,
        expectedEffects: scenario.expectedEffects,
        actualEffects: effects.length,
        attempts,
        status: event?.status ?? 'unknown',
        expectedStatus: scenario.expectedStatus,
        pass: statusMatches && chargeMatches,
        failureReason: statusMatches
          ? chargeMatches
            ? null
            : `Expected ${expectedCharge} paise charged, found ${actualCharge}`
          : `Expected status ${scenario.expectedStatus}, found ${event?.status ?? 'unknown'}`,
        durationMs: Date.now() - scenarioStart,
      });
    }
  } finally {
    // Always hand the demo back in the state it was found in.
    await applySettings(restore);
    running = false;
  }

  lastReport = {
    startedAt,
    finishedAt: new Date(),
    passed: results.filter((r) => r.pass).length,
    total: results.length,
    allPassed: results.every((r) => r.pass),
    results,
  };

  return lastReport;
}

export function getLastProofReport() {
  return lastReport;
}

export function isProofRunning() {
  return running;
}
