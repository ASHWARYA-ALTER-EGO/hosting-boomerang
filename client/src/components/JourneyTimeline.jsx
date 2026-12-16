import { useState } from 'react';
import { replayEvent } from '../api/events.js';
import { INK, SLATE, RULE, OK, BAD, PAPER, OK_TINT, BAD_TINT } from '../theme.js';

const MARKS = {
  delivered: { fill: OK, glyph: '✓', ring: OK },
  failed: { fill: BAD, glyph: '✕', ring: BAD },
  retrying: { fill: PAPER, glyph: '', ring: RULE },
};

const clock = (iso) =>
  new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

/** The plain-language note beside an attempt, built from what was recorded. */
function noteFor(attempt, next) {
  if (attempt.outcome === 'delivered') {
    return `Delivered in ${attempt.durationMs} ms. Event stored once.`;
  }
  if (attempt.outcome === 'retrying') {
    if (!next) return 'Retry scheduled.';
    const gap = Math.max(
      0,
      Math.round((new Date(next.startedAt) - new Date(attempt.startedAt)) / 1000)
    );
    return `${attempt.error ?? 'Delivery failed'}. Retrying in +${gap}s.`;
  }
  return attempt.error ?? 'Final failure. Not retried.';
}

function StatusChip({ attempt }) {
  const ok = attempt.outcome === 'delivered';
  const label = attempt.httpStatus ? `HTTP ${attempt.httpStatus}` : 'No reply';
  return (
    <span
      className="mono shrink-0 rounded-[4px] px-2 py-0.5 text-[12.5px] font-semibold"
      style={{
        background: ok ? OK_TINT : BAD_TINT,
        color: ok ? OK : BAD,
      }}
    >
      {label}
    </span>
  );
}

/**
 * One row per attempt that really happened, in order.
 *
 * Nothing scheduled is drawn here: a future attempt has no record yet, and
 * showing it would claim work the system has not done.
 */
export default function JourneyTimeline({ attempts = [], event, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const ordered = [...attempts].sort((a, b) => a.number - b.number);

  async function replay() {
    setBusy(true);
    setError(null);
    try {
      await replayEvent(event.eventId);
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (ordered.length === 0) {
    return (
      <p className="mt-3 text-[14px]" style={{ color: SLATE }}>
        No attempt has been made yet.
      </p>
    );
  }

  return (
    <div className="mt-3">
      <ol className="relative m-0 list-none p-0">
        {ordered.map((attempt, index) => {
          const mark = MARKS[attempt.outcome] ?? MARKS.retrying;
          const last = index === ordered.length - 1;

          return (
            <li key={attempt.number} className="relative flex gap-3 pb-4">
              {!last && (
                <span
                  aria-hidden
                  className="absolute left-[9px] top-5 h-full w-px"
                  style={{ background: RULE }}
                />
              )}

              <span
                aria-hidden
                className="relative z-10 mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                style={{
                  background: mark.fill,
                  border: `2px solid ${mark.ring}`,
                  color: PAPER,
                }}
              >
                {mark.glyph}
              </span>

              <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[14.5px] font-semibold" style={{ color: INK }}>
                  Attempt {attempt.number}
                </span>
                <span className="mono text-[13px]" style={{ color: SLATE }}>
                  {clock(attempt.startedAt)}
                </span>
                <StatusChip attempt={attempt} />
                <span className="mono text-[13px]" style={{ color: SLATE }}>
                  {noteFor(attempt, ordered[index + 1])}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {event?.status === 'failed' && (
        <div className="mt-2 border-t pt-3" style={{ borderColor: RULE }}>
          <button
            onClick={replay}
            disabled={busy}
            className="min-h-11 rounded-[6px] border px-4 text-[14px] font-semibold disabled:opacity-50"
            style={{ borderColor: RULE, color: INK }}
          >
            {busy ? 'Replaying…' : 'Replay this event'}
          </button>
          <p className="m-0 mt-2 text-[13px]" style={{ color: SLATE }}>
            Queues a fresh attempt. The attempts above are kept, so the original failure stays on
            the record.
          </p>
          {error && (
            <p role="alert" className="m-0 mt-2 text-[13px]" style={{ color: BAD }}>
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
