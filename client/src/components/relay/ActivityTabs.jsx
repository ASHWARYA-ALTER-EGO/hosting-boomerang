import { useCallback, useState } from 'react';

import StatusBadge from '../StatusBadge.jsx';
import { usePolling } from '../../hooks/usePolling.js';
import { getEvent, cancelEvent, replayEvent, listHits, getLedger } from '../../api/relay.js';
import { classifyAttempt } from '../../map/relayLayout.js';
import { OUTCOMES } from './outcomes.js';

const SLATE = '#56636c';
const BAD = '#c62828';
const OK = '#187a45';
const HAIR = '#dfe6e3';

const NODE_TEXT = {
  sender: ['Your system', 'Anything that can send a web request: your backend, a payment provider, or the curl command further down. It sends each event once and does not need to know how delivery goes.'],
  relay: ['Boomerang', 'Stores each event once, even if it is sent twice. Delivers it, and tries again when delivery fails, waiting longer each time. After 5 tries it gives up but keeps the event so you can replay it.'],
  destination: ['The destination', 'Where events are delivered. With the test receiver you decide how it behaves. With your own address, the line to it shows how the latest attempt ended.'],
};

const rupees = (paise) => `₹${((paise ?? 0) / 100).toLocaleString('en-IN')}`;

const statusText = (event) => {
  const tries = `${event.attemptCount} ${event.attemptCount === 1 ? 'try' : 'tries'}`;
  if (event.status === 'delivered') return `Delivered after ${tries}`;
  if (event.status === 'failed') return `Gave up after ${tries}`;
  if (event.status === 'cancelled') return 'Cancelled';
  return event.attemptCount > 0 ? `Waiting to retry (${tries} so far)` : 'Waiting for its first try';
};

function Attempt({ attempt }) {
  const [title, meaning, color] = OUTCOMES[classifyAttempt(attempt)] ?? ['Unknown', '', SLATE];
  const headers = attempt.requestHeaders ?? {};

  return (
    <li className="border-t py-3" style={{ borderColor: HAIR }}>
      <p className="m-0 text-[15px] font-bold" style={{ color }}>Try {attempt.number}: {title}</p>
      <p className="m-0 mt-1 text-[14px] leading-snug" style={{ color: SLATE }}>{meaning}</p>
      <details className="mt-1.5 text-[13px]">
        <summary className="cursor-pointer font-semibold">Technical details</summary>
        <dl className="m-0 mt-1 grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1">
          <dt style={{ color: SLATE }}>Answer</dt>
          <dd className="m-0">{attempt.httpStatus ?? 'none'} in {attempt.durationMs} ms</dd>
          {attempt.error && (<><dt style={{ color: SLATE }}>Error</dt><dd className="m-0">{attempt.error}</dd></>)}
          {attempt.responseSnippet && (<><dt style={{ color: SLATE }}>Reply body</dt><dd className="mono m-0 break-all text-[12px]">{attempt.responseSnippet}</dd></>)}
          <dt style={{ color: SLATE }}>Event ID sent</dt>
          <dd className="mono m-0 text-[12px]">{headers['Idempotency-Key']}</dd>
          <dt style={{ color: SLATE }}>Signature</dt>
          <dd className="mono m-0 break-all text-[11.5px]">{headers['X-Boomerang-Signature']}</dd>
        </dl>
      </details>
    </li>
  );
}

function EventDetails({ token, eventId, onChanged }) {
  const fetchEvent = useCallback(() => getEvent(token, eventId), [token, eventId]);
  const { data, error } = usePolling(fetchEvent, 1000, [eventId]);
  const [note, setNote] = useState(null);
  const event = data?.event;

  async function act(action, message) {
    setNote(null);
    try {
      await action(token, eventId);
      setNote(message);
      await onChanged();
    } catch (failure) {
      setNote(failure.message);
    }
  }

  if (!event) return <p className="m-0 text-[14px]" style={{ color: error ? BAD : SLATE }}>{error ?? 'Loading…'}</p>;

  const canCancel = event.status === 'pending' || event.status === 'delivering';
  const canReplay = event.status === 'failed' || event.status === 'cancelled';

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <span className="mono text-[15px] font-bold">{event.eventId}</span>
        <StatusBadge status={event.status} size="sm" />
        <span className="ml-auto flex gap-2">
          <button onClick={() => act(cancelEvent, 'Cancelled. No more tries will be made.')} disabled={!canCancel} className="min-h-10 rounded-lg border px-4 text-[14px] font-semibold disabled:opacity-35" style={{ borderColor: BAD, color: BAD }}>Cancel</button>
          <button onClick={() => act(replayEvent, 'Queued again with a fresh set of tries.')} disabled={!canReplay} className="min-h-10 rounded-lg border px-4 text-[14px] font-semibold disabled:opacity-35" style={{ borderColor: '#14262f' }}>Replay</button>
        </span>
      </div>
      {note && <p role="status" className="m-0 mt-2 text-[13px]" style={{ color: SLATE }}>{note}</p>}
      {event.attempts.length === 0 ? (
        <p className="m-0 mt-3 text-[14px]" style={{ color: SLATE }}>Waiting for its first try.</p>
      ) : (
        <ol className="m-0 mt-3 list-none p-0">{event.attempts.map((attempt) => <Attempt key={attempt.number} attempt={attempt} />)}</ol>
      )}
    </>
  );
}

function Log({ events, selectedId, onSelect }) {
  if (events.length === 0) return <p className="m-0 text-[14.5px]" style={{ color: SLATE }}>Nothing sent yet.</p>;
  return (
    <ul className="m-0 max-h-80 list-none overflow-y-auto p-0">
      {events.map((event) => (
        <li key={event.eventId}>
          <button onClick={() => onSelect(event.eventId)} aria-pressed={selectedId === event.eventId} className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 border-t px-1 py-2 text-left hover:bg-black/[0.03]" style={{ borderColor: HAIR, background: selectedId === event.eventId ? '#e3f1ef' : undefined }}>
            <span className="mono text-[14px] font-bold">{event.eventId}</span>
            <span className="text-[13.5px]" style={{ color: SLATE }}>{statusText(event)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const WHAT_HAPPENED = {
  applied: ['Took the payment', OK],
  duplicate_blocked: ['Saw the ID again and ignored it', SLATE],
  refused: ['Was switched off', BAD],
  rejected: ['Refused it', BAD],
  late: ['Answered too late', '#b7791f'],
};

function ReceiverRecord({ token, builtIn }) {
  const fetchHits = useCallback(() => listHits(token), [token]);
  const fetchLedger = useCallback(() => getLedger(token), [token]);
  const hits = usePolling(fetchHits, 1000);
  const ledger = usePolling(fetchLedger, 1000).data?.ledger;

  if (!builtIn) {
    return (
      <p className="m-0 text-[14.5px] leading-[1.55]" style={{ color: SLATE }}>
        Only your server knows what it did. Look in its logs for the <span className="mono">Idempotency-Key</span> header: the same value arriving twice is a retry, and your server should act on it once.
      </p>
    );
  }

  const rows = hits.data?.hits ?? [];
  const twice = ledger?.duplicates > 0;

  return (
    <>
      {ledger?.hasAmounts && (
        <div className="mb-4 rounded-xl p-4" style={{ background: twice ? '#fdeceb' : '#e8f5ec' }}>
          <p className="m-0 text-[17px] font-bold" style={{ color: twice ? BAD : OK }}>{twice ? 'A customer was charged twice.' : 'Every payment was taken once.'}</p>
          <p className="figure m-0 mt-1 text-[14px]">Expected {rupees(ledger.expectedPaise)}. Actually charged {rupees(ledger.actualPaise)}.</p>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="m-0 text-[14.5px]" style={{ color: SLATE }}>Nothing has reached the test receiver yet.</p>
      ) : (
        <ul className="m-0 max-h-72 list-none overflow-y-auto p-0">
          {rows.map((hit) => {
            const [text, color] = WHAT_HAPPENED[hit.outcome] ?? [hit.outcome, SLATE];
            return (
              <li key={hit._id} className="flex flex-wrap items-baseline gap-x-3 border-t py-2 text-[14px]" style={{ borderColor: HAIR }}>
                <span className="mono font-bold">{hit.eventId ?? 'unknown'}</span>
                <span style={{ color: SLATE }}>try {hit.attempt ?? '?'}</span>
                <span className="font-semibold" style={{ color }}>{text}</span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

const TABS = [['details', 'Follow a payment'], ['log', 'All payments'], ['receiver', 'Receiver record']];

/** The three views of what happened, in one place. */
export default function ActivityTabs({ token, hook, events, total, tab, onTab, selectedId, node, onSelect, onChanged }) {
  const [nodeTitle, nodeText] = NODE_TEXT[node] ?? [];

  return (
    <section className="card">
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b px-3 pt-2" style={{ borderColor: HAIR }}>
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => onTab(id)} className="min-h-11 shrink-0 border-b-2 px-4 text-[15px] font-bold" style={{ borderColor: tab === id ? '#087f78' : 'transparent', color: tab === id ? '#087f78' : SLATE }}>
            {label}{id === 'log' ? ` (${total})` : ''}
          </button>
        ))}
      </div>
      <div className="p-5">
        {tab === 'details' && selectedId && <EventDetails token={token} eventId={selectedId} onChanged={onChanged} />}
        {tab === 'details' && !selectedId && node && (<><p className="m-0 text-[16px] font-bold">{nodeTitle}</p><p className="m-0 mt-2 text-[14.5px] leading-[1.55]" style={{ color: SLATE }}>{nodeText}</p></>)}
        {tab === 'details' && !selectedId && !node && (
          <p className="m-0 text-[14.5px]" style={{ color: SLATE }}>Click a dot on the map to follow that payment through every try, or click Your system, Boomerang or the destination to see what each does.</p>
        )}
        {tab === 'log' && <Log events={events} selectedId={selectedId} onSelect={onSelect} />}
        {tab === 'receiver' && <ReceiverRecord token={token} builtIn={!hook.destinationUrl} />}
      </div>
    </section>
  );
}
