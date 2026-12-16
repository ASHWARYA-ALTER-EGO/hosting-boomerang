import { useState } from 'react';
import { resetDemo, stormIngest, stormReceiver } from '../api/demo.js';

const PAYMENT = {
  type: 'payment.completed',
  payload: { orderId: 'ORD-STORM', amountPaise: 50000 },
  count: 50,
};

export default function DemoTools({ onChanged }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(label, action) {
    setBusy(true);
    try {
      const data = await action();
      setResult(`${label}: ${JSON.stringify(data)}`);
      onChanged?.();
    } catch (error) {
      setResult(`${label} failed: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  const stormId = () => `evt_storm_${Date.now().toString(36)}`;

  return (
    <section className="space-y-2">
      <h2 className="font-semibold">Storm and reset</h2>
      <div className="flex flex-wrap gap-2">
        <button
          disabled={busy}
          onClick={() => run('Ingest storm', () => stormIngest({ ...PAYMENT, eventId: stormId() }))}
          className="min-h-11 border border-slate-900 px-3 text-sm disabled:opacity-50"
        >
          50 ingests, one id
        </button>
        <button
          disabled={busy}
          onClick={() =>
            run('Receiver storm', () => stormReceiver({ ...PAYMENT, eventId: stormId() }))
          }
          className="min-h-11 border border-slate-900 px-3 text-sm disabled:opacity-50"
        >
          50 receiver calls
        </button>
        <button
          disabled={busy}
          onClick={() => run('Reset', resetDemo)}
          className="min-h-11 border border-red-700 px-3 text-sm text-red-700 disabled:opacity-50"
        >
          Reset demo
        </button>
      </div>
      {result && <p className="break-all font-mono text-xs text-slate-600">{result}</p>}
      <p className="text-xs text-slate-500">
        Everyone visiting this demo shares the same data. Reset restores healthy and protection on.
      </p>
    </section>
  );
}
