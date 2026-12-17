import { useCallback, useState } from 'react';

import Card from './Card.jsx';
import StatusBadge from '../StatusBadge.jsx';
import { usePolling } from '../../hooks/usePolling.js';
import { getEvent, cancelEvent, replayEvent } from '../../api/relay.js';
import { classifyAttempt } from '../../map/relayLayout.js';
import { INK, SLATE, RULE, BAD, OK, AMBER } from '../../theme.js';

// What each kind of attempt means, in plain words.
const OUTCOMES = {
  delivered: ['It arrived', 'The receiver accepted it.', OK],
  rejected: ['Refused for good', 'The receiver said no (a 4xx answer). Retrying would not help, so Boomerang stopped.', BAD],
  server_error: ['The receiver failed', 'It answered with a server error (5xx). Boomerang will try again.', AMBER],
  no_reply: ['No answer came back', 'It may have done the work, but the reply never arrived. Boomerang cannot know, so it tries again.', AMBER],
  refused: ['Could not connect', 'Nothing answered at that address. Boomerang will try again.', BAD],
};

const NODES = {
  sender: ['Your system', 'Anything that can send a web request: your backend, a payment provider, or the curl command at the bottom of this page. It sends each event once and does not need to know how delivery goes.'],
  relay: ['Boomerang', 'Stores each event once, even if it is sent twice. Delivers it to the destination and tries again when delivery fails, waiting longer each time. After 5 tries it gives up but keeps the event so you can replay it.'],
  destination: ['The destination', 'Where events are delivered. With the test receiver you decide how it behaves. With your own address, the line to it shows how the latest attempt ended.'],
};

function Attempt({ attempt }) {
  const [title, meaning, color] = OUTCOMES[classifyAttempt(attempt)] ?? ['Unknown', '', SLATE];
  const headers = attempt.requestHeaders ?? {};

  return (
    <li className="border-t py-3" style={{ borderColor: RULE }}>
      <p className="m-0 text-[15px] font-bold" style={{ color }}>
        Try {attempt.number}: {title}
      </p>
      <p className="m-0 mt-1 text-[13.5px] leading-snug" style={{ color: SLATE }}>
        {meaning}
      </p>
      <details className="mt-1.5 text-[13px]">
        <summary className="cursor-pointer font-semibold" style={{ color: INK }}>
          Technical details
        </summary>
        <dl className="m-0 mt-1 grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1">
          <dt style={{ color: SLATE }}>Answer</dt>
          <dd className="m-0">
            {attempt.httpStatus ?? 'none'} in {attempt.durationMs} ms
          </dd>
          {attempt.error && (
            <>
              <dt style={{ color: SLATE }}>Error</dt>
              <dd className="m-0">{attempt.error}</dd>
            </>
          )}
          {attempt.responseSnippet && (
            <>
              <dt style={{ color: SLATE }}>Reply body</dt>
              <dd className="mono m-0 break-all text-[12px]">{attempt.responseSnippet}</dd>
            </>
          )}
          <dt style={{ color: SLATE }}>Event ID sent</dt>
          <dd className="mono m-0 text-[12px]">{headers['Idempotency-Key']}</dd>
          <dt style={{ color: SLATE }}>Signature</dt>
          <dd className="mono m-0 break-all text-[11.5px]">{headers['X-Boomerang-Signature']}</dd>
        </dl>
      </details>
    </li>
  );
}

function EventView({ token, eventId, onChanged }) {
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

  if (!event) {
    return <p className="m-0 text-[14px]" style={{ color: error ? BAD : SLATE }}>{error ?? 'Loading…'}</p>;
  }

  const canCancel = event.status === 'pending' || event.status === 'delivering';
  const canReplay = event.status === 'failed' || event.status === 'cancelled';

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <span className="mono text-[15px] font-bold">{event.eventId}</span>
        <StatusBadge status={event.status} size="sm" />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={() => act(cancelEvent, 'Cancelled. No more tries will be made.')}
          disabled={!canCancel}
          className="min-h-11 rounded-[6px] border px-4 text-[14px] font-semibold disabled:opacity-35"
          style={{ borderColor: BAD, color: BAD }}
        >
          Cancel this event
        </button>
        <button
          onClick={() => act(replayEvent, 'Queued again with a fresh set of tries.')}
          disabled={!canReplay}
          className="min-h-11 rounded-[6px] border px-4 text-[14px] font-semibold disabled:opacity-35"
          style={{ borderColor: INK, color: INK }}
        >
          Replay
        </button>
      </div>
      {note && <p role="status" className="m-0 mt-2 text-[13px]" style={{ color: SLATE }}>{note}</p>}

      <p className="m-0 mt-4 text-[13px] font-bold">Its journey ({event.attempts.length} {event.attempts.length === 1 ? 'try' : 'tries'})</p>
      {event.attempts.length === 0 ? (
        <p className="m-0 mt-1 text-[13.5px]" style={{ color: SLATE }}>Waiting for its first try.</p>
      ) : (
        <ol className="m-0 mt-1 list-none p-0">
          {event.attempts.map((attempt) => (
            <Attempt key={attempt.number} attempt={attempt} />
          ))}
        </ol>
      )}
    </>
  );
}

/** Details for whatever was clicked: a dot on the map, a stop, or a log row. */
export default function Inspector({ token, eventId, node, onChanged, onClose }) {
  const nothing = !eventId && !node;
  const [title, text] = NODES[node] ?? [];

  return (
    <Card
      title="Details"
      aside={!nothing && <button onClick={onClose} className="min-h-9 text-[13px] font-semibold underline underline-offset-4" style={{ color: SLATE }}>Close</button>}
    >
      {nothing && (
        <p className="m-0 text-[14.5px] leading-[1.55]" style={{ color: SLATE }}>
          Click a dot on the map to follow that payment, or click Your system, Boomerang or the destination to learn what each does.
        </p>
      )}
      {eventId && <EventView token={token} eventId={eventId} onChanged={onChanged} />}
      {!eventId && node && (
        <>
          <p className="m-0 text-[16px] font-bold">{title}</p>
          <p className="m-0 mt-2 text-[14.5px] leading-[1.55]" style={{ color: SLATE }}>{text}</p>
        </>
      )}
    </Card>
  );
}
