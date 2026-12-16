import { useState } from 'react';
import { createEvent } from '../api/events.js';

/**
 * Field names come from each event's schema, which is written for machines.
 * These are the human readings; an unknown field falls back to its raw name
 * rather than being hidden.
 */
const FIELD_LABELS = {
  orderId: 'Order ID',
  amountPaise: 'Amount (paise — 50000 is ₹500)',
  item: 'Item',
  recipient: 'Recipient',
  message: 'Message',
};

const TYPES = {
  'payment.completed': { orderId: 'ORD-1001', amountPaise: 50000 },
  'order.placed': { orderId: 'ORD-1001', item: 'Blue mug' },
  'notification.requested': { recipient: 'sample@example.com', message: 'Your order shipped' },
};

const RULE = '#75818a';
const HAIR = '#ddd9cf';

const newEventId = () => `evt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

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

  async function submit(formEvent) {
    formEvent.preventDefault();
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
          : 'Accepted and queued for delivery.'
      );
      onSent?.();
    } catch (err) {
      const detail = err.details?.issues?.map((i) => `${i.path}: ${i.message}`).join('; ');
      setError(detail ? `${err.message} — ${detail}` : err.message);
    } finally {
      setBusy(false);
    }
  }

  const input = 'mono mt-1 block w-full min-h-11 border px-2 text-[14px]';

  return (
    <form onSubmit={submit}>
      <h2 className="m-0 text-[15px] font-semibold uppercase tracking-wide">Send an event</h2>

      <label className="mt-2 block text-[14px]" style={{ color: RULE }}>
        Type
        <select
          value={type}
          onChange={(e) => changeType(e.target.value)}
          className={input}
          style={{ borderColor: HAIR, color: '#182a36' }}
        >
          {Object.keys(TYPES).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>

      <label className="mt-2 block text-[14px]" style={{ color: RULE }}>
        Event id
        <span className="mt-1 flex gap-2">
          <input
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="mono block min-h-11 w-full border px-2 text-[13px]"
            style={{ borderColor: HAIR, color: '#182a36' }}
          />
          <button
            type="button"
            onClick={() => setEventId(newEventId())}
            className="min-h-11 shrink-0 rounded-full border px-3 text-[14px]"
            style={{ borderColor: HAIR, color: '#182a36' }}
          >
            New
          </button>
        </span>
        <span className="mt-1 block text-[13px]">Send the same id twice to see deduplication.</span>
      </label>

      {Object.entries(fields).map(([key, value]) => (
        <label key={key} className="mt-2 block text-[14px]" style={{ color: RULE }}>
          {FIELD_LABELS[key] ?? key}
          <input
            value={value}
            onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
            className={input}
            style={{ borderColor: HAIR, color: '#182a36' }}
          />
        </label>
      ))}

      <button
        type="submit"
        disabled={busy}
        className="mt-3 min-h-11 w-full rounded-full px-4 font-semibold disabled:opacity-50"
        style={{ background: '#182a36', color: '#faf9f5' }}
      >
        {busy ? 'Sending…' : 'Send event'}
      </button>

      {error && (
        <p
          role="alert"
          className="mt-2 border-l-4 px-2 py-1 text-[14px]"
          style={{ borderColor: '#c62828', background: '#fdeceb', color: '#c62828' }}
        >
          Rejected: {error}
        </p>
      )}
      {notice && (
        <p
          className="mt-2 border-l-4 px-2 py-1 text-[14px]"
          style={{ borderColor: '#187a45', background: '#e8f5ec', color: '#187a45' }}
        >
          {notice}
        </p>
      )}
    </form>
  );
}
