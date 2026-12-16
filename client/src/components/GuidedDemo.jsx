import { useState } from 'react';
import { patchSettings } from '../api/settings.js';
import { createEvent } from '../api/events.js';
import { resetDemo } from '../api/demo.js';
import { getEvent } from '../api/events.js';
import { getLedger } from '../api/ledger.js';
import { INK, SLATE, RULE, TEAL, OK, BAD, OK_TINT, BAD_TINT } from '../theme.js';

const AMOUNT = 50000;
const rupees = (paise) => `₹${((paise ?? 0) / 100).toLocaleString('en-IN')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Each scenario states what it expects before it runs, in plain words, so a
 * reviewer can disagree with the claim before seeing the result.
 */
const SCENARIOS = [
  {
    id: 'healthy',
    title: 'A delivery that works',
    settings: { receiverMode: 'healthy', protection: true },
    expect: 'One attempt, one charge of ₹500.',
    check: (event, row) => event.attemptCount === 1 && row.actual === AMOUNT,
  },
  {
    id: 'reply_lost_on',
    title: 'The reply is lost, receiver checks the id',
    settings: { receiverMode: 'reply_lost', protection: true },
    expect: 'Two attempts, but still only ₹500 charged.',
    check: (event, row) => event.attemptCount === 2 && row.actual === AMOUNT,
  },
  {
    id: 'reply_lost_off',
    title: 'The same, with no id check',
    settings: { receiverMode: 'reply_lost', protection: false },
    expect: 'Two attempts and ₹1,000 charged. The customer pays twice.',
    check: (event, row) => event.attemptCount === 2 && row.actual === AMOUNT * 2,
  },
  {
    id: 'rejects',
    title: 'The receiver refuses with a 4xx',
    settings: { receiverMode: 'rejects', protection: true },
    expect: 'One attempt, no retry, nothing charged.',
    check: (event, row) => event.status === 'failed' && event.attemptCount === 1 && row.actual === 0,
  },
];

async function settle(eventId, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { event } = await getEvent(eventId);
    if (event.status === 'delivered' || event.status === 'failed') {
      await sleep(500);
      return (await getEvent(eventId)).event;
    }
    await sleep(400);
  }
  return (await getEvent(eventId)).event;
}

function Row({ scenario, state, onRun, busy }) {
  const result = state?.result;
  const running = state?.running;

  return (
    <li className="rule-mid flex flex-wrap items-start gap-x-5 gap-y-3 py-4 first:border-t-0">
      <div className="min-w-[220px] flex-1">
        <p className="m-0 text-[16px] font-semibold" style={{ color: INK }}>
          {scenario.title}
        </p>
        <p className="m-0 mt-1 text-[14px]" style={{ color: SLATE }}>
          Expect: {scenario.expect}
        </p>

        {result && (
          <p
            className="figure m-0 mt-2 inline-block rounded-[4px] px-2.5 py-1 text-[13.5px] font-semibold"
            style={{
              background: result.pass ? OK_TINT : BAD_TINT,
              color: result.pass ? OK : BAD,
            }}
          >
            {result.pass ? '✓' : '✕'} {result.attempts} attempt
            {result.attempts === 1 ? '' : 's'} · {rupees(result.charged)} charged ·{' '}
            {result.duplicates} duplicate{result.duplicates === 1 ? '' : 's'}
          </p>
        )}

        {state?.error && (
          <p role="alert" className="m-0 mt-2 text-[13.5px]" style={{ color: BAD }}>
            {state.error}
          </p>
        )}
      </div>

      <button
        onClick={onRun}
        disabled={busy}
        className="lift min-h-11 shrink-0 rounded-[6px] border px-4 text-[14px] font-semibold disabled:opacity-50"
        style={{ borderColor: running ? TEAL : RULE, color: running ? TEAL : INK }}
      >
        {running ? 'Running…' : result ? 'Run again' : 'Run this'}
      </button>
    </li>
  );
}

/**
 * Lets a reviewer run each scenario from one place, without first learning
 * which switches to set.
 *
 * Every run writes to the real backend: it sets the receiver, sends a real
 * event, waits for the worker to finish, then reads the stored effects back
 * and compares them with the stated expectation. Nothing is simulated here,
 * and a scenario that does not meet its expectation is reported as a failure.
 */
export default function GuidedDemo({ onChanged }) {
  const [states, setStates] = useState({});
  const [busy, setBusy] = useState(false);

  async function run(scenario) {
    setBusy(true);
    setStates((prev) => ({ ...prev, [scenario.id]: { running: true } }));

    try {
      // Start from an empty ledger so the figures below mean what they say.
      await resetDemo();
      await patchSettings(scenario.settings);

      const eventId = `demo_${scenario.id}_${Date.now().toString(36)}`;
      await createEvent({
        eventId,
        type: 'payment.completed',
        payload: { orderId: `ORD-${scenario.id}`, amountPaise: AMOUNT },
      });

      const event = await settle(eventId);
      const { ledger } = await getLedger();
      const row = ledger.find((item) => item.type === 'payment.completed');

      setStates((prev) => ({
        ...prev,
        [scenario.id]: {
          result: {
            pass: scenario.check(event, row),
            attempts: event.attemptCount,
            charged: row.actual,
            duplicates: row.duplicates,
          },
        },
      }));
      await onChanged?.();
    } catch (error) {
      setStates((prev) => ({ ...prev, [scenario.id]: { error: error.message } }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <p className="eyebrow m-0">Try it yourself</p>
      <h2 className="display m-0 mt-2 text-[30px]" style={{ color: INK }}>
        Four things worth checking
      </h2>
      <p className="m-0 mt-2 max-w-[62ch] text-[15px]" style={{ color: SLATE }}>
        Each button clears the ledger, configures the receiver, sends a real payment and waits for
        the worker. The figures come back from the database. Nothing here is a mock-up, and you can
        verify any of it by hand in the Simulation Lab afterwards.
      </p>

      <ol className="m-0 mt-4 list-none p-0">
        {SCENARIOS.map((scenario) => (
          <Row
            key={scenario.id}
            scenario={scenario}
            state={states[scenario.id]}
            busy={busy}
            onRun={() => run(scenario)}
          />
        ))}
      </ol>

      <p className="m-0 mt-4 text-[13.5px]" style={{ color: SLATE }}>
        Scenario three is the one to look at. It uses the same receiver mode and takes the same two
        attempts as scenario two, and differs only in whether the receiver checks the event id —
        which is the difference between ₹500 and ₹1,000.
      </p>
    </section>
  );
}
