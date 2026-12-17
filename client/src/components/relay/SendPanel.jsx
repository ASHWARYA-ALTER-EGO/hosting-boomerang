import { useState } from 'react';

import { sendEvent } from '../../api/relay.js';

const newId = () => `order-${Math.random().toString(36).slice(2, 7)}`;
const payment = (id) => ({ orderId: id, amountPaise: 50000 });

function Action({ onClick, disabled, title, note, primary }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="lift w-full rounded-[8px] border px-4 py-3 text-left disabled:opacity-40"
      style={{
        borderColor: primary ? '#087f78' : '#d8dad5',
        background: primary ? '#087f78' : 'transparent',
        color: primary ? '#ffffff' : '#182a36',
      }}
    >
      <span className="block text-[16px] font-bold">{title}</span>
      <span className="block text-[13px]" style={{ color: primary ? '#ffffff' : '#56636c' }}>
        {note}
      </span>
    </button>
  );
}

/**
 * Step 1. Every button sends a real HTTP request to the visitor's endpoint,
 * the same request their own system would send for a ₹500 payment.
 */
export default function SendPanel({ token, onSent }) {
  const [busy, setBusy] = useState(false);
  const [lastId, setLastId] = useState(null);
  const [message, setMessage] = useState('Each button sends a real request.');

  async function run(work) {
    setBusy(true);
    try {
      await work();
      await onSent();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  const sendOne = () =>
    run(async () => {
      const id = newId();
      await sendEvent(token, payment(id), id);
      setLastId(id);
      setMessage(`Sent payment ${id}.`);
    });

  const sendFive = () =>
    run(async () => {
      const ids = Array.from({ length: 5 }, newId);
      await Promise.all(ids.map((id) => sendEvent(token, payment(id), id)));
      setLastId(ids[4]);
      setMessage('Sent 5 payments at the same moment.');
    });

  const sendDuplicate = () =>
    run(async () => {
      const result = await sendEvent(token, payment(lastId), lastId);
      setMessage(result.duplicate ? `${lastId} was already stored, so it was not queued twice.` : `Sent ${lastId}.`);
    });

  return (
    <div className="flex flex-col gap-3">
      <Action primary onClick={sendOne} disabled={busy} title="Send 1 payment" note="A ₹500 payment event" />
      <Action onClick={sendFive} disabled={busy} title="Send 5 at once" note="See several travel together" />
      <Action
        onClick={sendDuplicate}
        disabled={busy || !lastId}
        title="Send a duplicate"
        note={lastId ? `Repeats ${lastId}` : 'Send a payment first'}
      />
      <p role="status" className="m-0 min-h-10 text-[13px] leading-snug" style={{ color: '#56636c' }}>
        {message}
      </p>
    </div>
  );
}
