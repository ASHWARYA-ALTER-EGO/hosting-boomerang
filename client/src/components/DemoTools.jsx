import { useState } from 'react';
import { resetDemo, stormIngest, stormReceiver } from '../api/demo.js';

const PAYMENT = {
  type: 'payment.completed',
  payload: { orderId: 'ORD-STORM', amountPaise: 50000 },
  count: 50,
};

const stormId = () => `evt_storm_${Date.now().toString(36)}`;

export default function DemoTools({ onChanged }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(label, action) {
    setBusy(true);
    try {
      const data = await action();
      setResult(
        label === 'Receiver storm'
          ? `${data.effects} charged, ${data.turnedAway} turned away`
          : label === 'Ingest storm'
            ? `${data.stored} stored, ${data.duplicates} duplicates`
            : 'Reset to healthy, protection on'
      );
      onChanged?.();
    } catch (error) {
      setResult(`${label} failed: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  const button = 'min-h-11 rounded-full border px-3 text-[14px] disabled:opacity-50';

  return (
    <div className="flex flex-wrap items-center gap-2">
      {result && (
        <span className="mono text-[13px]" style={{ color: '#75818a' }}>
          {result}
        </span>
      )}
      <button
        disabled={busy}
        onClick={() => run('Ingest storm', () => stormIngest({ ...PAYMENT, eventId: stormId() }))}
        className={button}
        style={{ borderColor: '#ddd9cf' }}
      >
        Storm 50 sends
      </button>
      <button
        disabled={busy}
        onClick={() =>
          run('Receiver storm', () => stormReceiver({ ...PAYMENT, eventId: stormId() }))
        }
        className={button}
        style={{ borderColor: '#ddd9cf' }}
      >
        Storm 50 deliveries
      </button>
      <button
        disabled={busy}
        onClick={() => run('Reset', resetDemo)}
        className={button}
        style={{ borderColor: '#f3c9c7', color: '#c62828' }}
      >
        Reset
      </button>
    </div>
  );
}
