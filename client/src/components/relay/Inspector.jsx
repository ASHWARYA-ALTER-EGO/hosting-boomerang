import { useCallback, useState } from 'react';

import Card from './Card.jsx';
import StatusBadge from '../StatusBadge.jsx';
import { usePolling } from '../../hooks/usePolling.js';
import { getEvent, cancelEvent, replayEvent } from '../../api/relay.js';
import { classifyAttempt } from '../../map/relayLayout.js';
import { INK, SLATE, RULE, BAD, OK, AMBER } from '../../theme.js';

const OUTCOME_TEXT = {
  delivered: ['Accepted', OK],
  rejected: ['Refused for good (4xx)', BAD],
  server_error: ['Receiver failed (5xx)', AMBER],
  no_reply: ['No answer arrived', AMBER],
  refused: ['Could not connect', BAD],
};

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-1.5 text-[13px]">
      <dt style={{ color: SLATE }}>{label}</dt>
      <dd className="m-0 min-w-0 break-words" style={{ color: INK }}>
        {children}
      </dd>
    </div>
  );
}

function Attempt({ attempt }) {
  const [text, color] = OUTCOME_TEXT[classifyAttempt(attempt)] ?? ['Unknown', SLATE];
  const headers = attempt.requestHeaders ?? {};

  return (
    <li className="border-t py-3" style={{ borderColor: RULE }}>
      <p className="m-0 text-[13.5px] font-bold" style={{ color }}>
        Attempt {attempt.number}: {text}
      </p>
      <dl className="m-0 mt-1">
        <Row label="Sent to">{attempt.destination ?? 'n/a'}</Row>
        <Row label="Answer">
          {attempt.httpStatus ?? 'none'}
          {attempt.durationMs !== undefined && ` in ${attempt.durationMs} ms`}
        </Row>
        {attempt.error && <Row label="Error">{attempt.error}</Row>}
        {attempt.responseSnippet && (
          <Row label="Body back">
            <span className="mono text-[12px]">{attempt.responseSnippet}</span>
          </Row>
        )}
        {headers['X-Boomerang-Signature'] && (
          <Row label="Signature">
            <span className="mono break-all text-[11.5px]">{headers['X-Boomerang-Signature']}</span>
          </Row>
        )}
        {headers['Idempotency-Key'] && (
          <Row label="Idempotency-Key">
            <span className="mono text-[12px]">{headers['Idempotency-Key']}</span>
          </Row>
        )}
      </dl>
    </li>
  );
}

function EventView({ token, eventId, onChanged }) {
  const fetcher = useCallback(() => getEvent(token, eventId), [token, eventId]);
  const { data, error } = usePolling(fetcher, 1000, [eventId]);
  const [note, setNote] = useState(null);
  const event = data?.event;

  async function act(fn, done) {
    setNote(null);
    try {
      const result = await fn(token, eventId);
      setNote(done(result));
      await onChanged();
    } catch (failure) {
      setNote(failure.message);
    }
  }

  if (!event) {
    return (
      <p className="m-0 text-[14px]" style={{ color: error ? BAD : SLATE }}>
        {error ?? 'Loading…'}
      </p>
    );
  }

  const canCancel = event.status === 'pending' || event.status === 'delivering';
  const canReplay = event.status === 'failed' || event.status === 'cancelled';

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <span className="mono text-[14px] font-bold">{event.eventId}</span>
        <StatusBadge status={event.status} size="sm" />
        {event.cancelRequested && event.status === 'delivering' && (
          <span className="text-[12.5px]" style={{ color: AMBER }}>
            stops when this attempt ends
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={() => act(cancelEvent, (r) => (r.result === 'cancelled' ? 'Cancelled. No more attempts.' : 'An attempt is in flight. It will stop after it.'))}
          disabled={!canCancel}
          className="min-h-11 rounded-[6px] border px-4 text-[14px] font-semibold disabled:opacity-40"
          style={{ borderColor: BAD, color: BAD }}
        >
          Cancel
        </button>
        <button
          onClick={() => act(replayEvent, () => 'Queued again with a fresh set of attempts.')}
          disabled={!canReplay}
          className="min-h-11 rounded-[6px] border px-4 text-[14px] font-semibold disabled:opacity-40"
          style={{ borderColor: INK, color: INK }}
        >
          Replay
        </button>
      </div>
      {note && (
        <p role="status" className="m-0 mt-2 text-[13px]" style={{ color: SLATE }}>
          {note}
        </p>
      )}

      <p className="eyebrow m-0 mb-1 mt-4">Payload</p>
      <pre className="mono m-0 overflow-x-auto rounded-[6px] p-2.5 text-[12px]" style={{ background: '#f4f7f5' }}>
        {JSON.stringify(event.payload, null, 2)}
      </pre>

      <p className="eyebrow m-0 mb-1 mt-4">Attempts ({event.attempts.length})</p>
      {event.attempts.length === 0 ? (
        <p className="m-0 text-[13.5px]" style={{ color: SLATE }}>
          Not tried yet.
        </p>
      ) : (
        <ol className="m-0 list-none p-0">
          {event.attempts.map((attempt) => (
            <Attempt key={attempt.number} attempt={attempt} />
          ))}
        </ol>
      )}
    </>
  );
}

function NodeView({ node, hook }) {
  const own = Boolean(hook.destinationUrl);
  const copy = {
    sender: [
      'Your system',
      'Anything that can send an HTTP POST: your backend, a payment provider, curl. It sends once per event and never needs to know how delivery goes.',
    ],
    relay: [
      'Boomerang',
      'Stores each event once per id, then delivers it with a signature, backing off with jitter between tries. It retries on a network error, a timeout or a 5xx, and never on a 4xx. After five attempts it gives up and keeps the event so it can be replayed.',
    ],
    destination: [
      own ? hook.destinationUrl : 'Boomerang catcher',
      own
        ? 'Your own URL. Boomerang cannot see inside it, so the line to it shows how the latest attempt ended. The address is re-read on every attempt: fix it and waiting events recover.'
        : 'A receiver built into this service so you can try failures without running a server. Choose how it behaves above and watch the line change.',
    ],
  }[node];

  return (
    <>
      <p className="m-0 text-[15px] font-bold">{copy[0]}</p>
      <p className="m-0 mt-2 text-[14px] leading-[1.55]" style={{ color: SLATE }}>
        {copy[1]}
      </p>
    </>
  );
}

/** The side panel: details for whatever was clicked on the map or in the list. */
export default function Inspector({ token, hook, eventId, node, onChanged, onClose }) {
  const empty = !eventId && !node;

  return (
    <Card
      title="Inspector"
      aside={
        !empty && (
          <button onClick={onClose} className="min-h-9 text-[13px] font-semibold underline underline-offset-4" style={{ color: SLATE }}>
            Close
          </button>
        )
      }
    >
      {empty && (
        <p className="m-0 text-[14px]" style={{ color: SLATE }}>
          Click any packet, or any of the three stops on the map, to see what really happened.
        </p>
      )}
      {eventId && <EventView token={token} eventId={eventId} onChanged={onChanged} />}
      {!eventId && node && <NodeView node={node} hook={hook} />}
    </Card>
  );
}
