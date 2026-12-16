import { useState } from 'react';
import { createEvent } from '../api/events.js';

const TYPES = {
  'payment.completed': { orderId: 'ORD-1001', amountPaise: 50000 },
  'order.placed': { orderId: 'ORD-1001', item: 'Blue mug' },
  'notification.requested': { recipient: 'sample@example.com', message: 'Your order shipped' },
};

function newEventId() {
  return `evt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export default function SendEvent({ onSent }) {
  const [type, setType] = useState('payment.completed');
  const [eventId, setEventId] = useState(newEventId);
  const [fields, setFields] = useState(TYPES['payment.completed']);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  function changeType(nextType) {
    setType(nextType);
    setFields(TYPES[nextType]);
    setError(null);
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const payload =
        type === 'payment.completed'
          ? { ...fields, amountPaise: Number(fields.amountPaise) }
          : fields;

      const result = await createEvent({ eventId, type, payload });
      setNotice(
        result.duplicate
          ? `Already stored. Duplicate count is now ${result.event.duplicateCount}.`
          : 'Event accepted and queued for delivery.'
      );
      onSent?.();
    } catch (err) {
      const detail = err.details?.issues?.map((i) => `${i.path}: ${i.message}`).join('; ');
      setError(detail ? `${err.message} (${detail})` : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <h2 className="font-semibold">1. Send an event</h2>

      <label className="block text-sm">
        Type
        <select
          value={type}
          onChange={(e) => changeType(e.target.value)}
          className="mt-1 block w-full min-h-11 border border-slate-300 px-2"
        >
          {Object.keys(TYPES).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm">
        Event id
        <div className="mt-1 flex gap-2">
          <input
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="block w-full min-h-11 border border-slate-300 px-2 font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => setEventId(newEventId())}
            className="min-h-11 shrink-0 border border-slate-300 px-3 text-sm"
          >
            New id
          </button>
        </div>
        <span className="text-xs text-slate-500">
          Send the same id twice to see duplicate detection.
        </span>
      </label>

      {Object.entries(fields).map(([key, value]) => (
        <label key={key} className="block text-sm">
          {key}
          <input
            value={value}
            onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
            className="mt-1 block w-full min-h-11 border border-slate-300 px-2"
          />
        </label>
      ))}

      <button
        type="submit"
        disabled={busy}
        className="min-h-11 w-full bg-slate-900 px-4 text-white disabled:opacity-50"
      >
        {busy ? 'Sending…' : 'Send event'}
      </button>

      {error && (
        <p role="alert" className="border-l-4 border-red-700 bg-red-50 p-2 text-sm text-red-800">
          Rejected: {error}
        </p>
      )}
      {notice && (
        <p className="border-l-4 border-green-700 bg-green-50 p-2 text-sm text-green-800">
          {notice}
        </p>
      )}
    </form>
  );
}
