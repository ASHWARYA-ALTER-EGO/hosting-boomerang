import { useState } from 'react';
import { resetDemo, stormIngest, stormReceiver } from '../api/demo.js';
import { INK, SLATE, RULE, BAD, PAPER, OK_TINT, OK } from '../theme.js';

const PAYMENT = {
  type: 'payment.completed',
  payload: { orderId: 'ORD-STORM', amountPaise: 50000 },
  count: 50,
};

const stormId = () => `evt_storm_${Date.now().toString(36)}`;

/**
 * Batch operations, run against the real backend.
 *
 * Reset destroys the evaluator's work, so it asks first. The other two only
 * add records and need no confirmation.
 */
export default function StormTools({ onChanged }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);

  async function run(key, action, describe) {
    setBusy(key);
    setError(null);
    try {
      const data = await action();
      setResult(describe(data));
      await onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
      setConfirming(false);
    }
  }

  const buttons = [
    {
      key: 'ingest',
      label: 'Storm 50 sends',
      hint: '50 identical event ids at once. One should be stored.',
      run: () =>
        run(
          'ingest',
          () => stormIngest({ ...PAYMENT, eventId: stormId() }),
          (d) => `${d.stored} stored, ${d.duplicates} duplicates turned away`
        ),
    },
    {
      key: 'receiver',
      label: 'Storm 50 deliveries',
      hint: '50 concurrent deliveries of one event to the receiver.',
      run: () =>
        run(
          'receiver',
          () => stormReceiver({ ...PAYMENT, eventId: stormId() }),
          (d) => `${d.effects} charged, ${d.turnedAway} turned away`
        ),
    },
  ];

  return (
    <section>
      <h2 className="display m-0 text-[28px]" style={{ color: INK }}>
        Batch and reset
      </h2>
      <p className="m-0 mt-1 text-[13.5px]" style={{ color: SLATE }}>
        Real requests against the real backend, run concurrently.
      </p>

      <div className="mt-3 grid gap-2">
        {buttons.map((button) => (
          <div key={button.key}>
            <button
              onClick={button.run}
              disabled={busy !== null}
              className="lift min-h-11 w-full rounded-[6px] border px-4 text-[14.5px] font-semibold disabled:opacity-50"
              style={{ borderColor: RULE, color: INK, background: PAPER }}
            >
              {busy === button.key ? 'Running…' : button.label}
            </button>
            <p className="m-0 mt-1 text-[13px]" style={{ color: SLATE }}>
              {button.hint}
            </p>
          </div>
        ))}

        {!confirming ? (
          <button
            onClick={() => setConfirming(true)}
            disabled={busy !== null}
            className="min-h-11 rounded-[6px] border px-4 text-[14.5px] font-semibold disabled:opacity-50"
            style={{ borderColor: BAD, color: BAD, background: PAPER }}
          >
            Reset demo data
          </button>
        ) : (
          <div
            className="rounded-[6px] border p-3"
            style={{ borderColor: BAD, background: '#fdeceb' }}
          >
            <p className="m-0 text-[14px] font-semibold" style={{ color: BAD }}>
              Delete every event, attempt and charge?
            </p>
            <p className="m-0 mt-1 text-[13px]" style={{ color: INK }}>
              This cannot be undone. The receiver returns to Healthy with protection on.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() =>
                  run('reset', resetDemo, () => 'Reset. Healthy receiver, protection on.')
                }
                disabled={busy !== null}
                className="min-h-11 rounded-[6px] px-4 text-[14px] font-semibold disabled:opacity-50"
                style={{ background: BAD, color: PAPER }}
              >
                {busy === 'reset' ? 'Resetting…' : 'Yes, delete everything'}
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="min-h-11 rounded-[6px] border px-4 text-[14px] font-semibold"
                style={{ borderColor: RULE, color: INK }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {result && (
        <p
          className="figure m-0 mt-3 rounded-[6px] px-3 py-2.5 text-[16px] font-semibold"
          style={{ background: OK_TINT, color: OK }}
          aria-live="polite"
        >
          {result}
        </p>
      )}

      {error && (
        <p role="alert" className="m-0 mt-3 text-[14px]" style={{ color: BAD }}>
          {error}
        </p>
      )}
    </section>
  );
}
