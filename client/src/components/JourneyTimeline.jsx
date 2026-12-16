const RULE = '#75818a';
const OK = '#187a45';
const BAD = '#c62828';

const MARKS = {
  delivered: { fill: OK, glyph: '✓' },
  failed: { fill: BAD, glyph: '✕' },
  retrying: { fill: '#faf9f5', glyph: '', ring: RULE },
};

function noteFor(attempt, next) {
  if (attempt.outcome === 'delivered') return `HTTP ${attempt.httpStatus} · OK (${attempt.durationMs} ms)`;
  if (attempt.error) return `${attempt.httpStatus ?? 'No reply'} · ${attempt.error}`;
  if (attempt.outcome === 'retrying') {
    if (!next) return `HTTP ${attempt.httpStatus ?? '–'} · retry scheduled`;
    const gap = Math.max(0, Math.round((new Date(next.startedAt) - new Date(attempt.startedAt)) / 1000));
    return `HTTP ${attempt.httpStatus ?? '–'} · next in ${gap}s`;
  }
  return `HTTP ${attempt.httpStatus ?? '–'} · no further attempts`;
}

/** One row per real attempt, newest last, read top to bottom like a route. */
export default function JourneyTimeline({ attempts = [] }) {
  const ordered = [...attempts].sort((a, b) => a.number - b.number);

  if (ordered.length === 0) {
    return <p style={{ color: RULE }}>No attempt has been made yet.</p>;
  }

  return (
    <ol className="m-0 list-none p-0">
      {ordered.map((attempt, index) => {
        const mark = MARKS[attempt.outcome] ?? MARKS.retrying;
        const isLast = index === ordered.length - 1;

        return (
          <li key={attempt._id} className="relative flex gap-3 pb-5 last:pb-0">
            {!isLast && (
              <span
                className="absolute left-[11px] top-6 bottom-0 w-px"
                style={{ background: '#ddd9cf' }}
                aria-hidden="true"
              />
            )}
            <span
              className="relative z-10 flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full text-[12px] font-bold"
              style={{
                background: mark.fill,
                color: '#faf9f5',
                border: mark.ring ? `2px solid ${mark.ring}` : 'none',
              }}
              aria-hidden="true"
            >
              {mark.glyph}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-[15px] font-semibold">Attempt {attempt.number}</span>
                <span className="mono text-[13px]" style={{ color: RULE }}>
                  {new Date(attempt.startedAt).toLocaleTimeString('en-GB')}
                </span>
              </div>
              <div className="mono text-[13px]" style={{ color: RULE }}>
                {noteFor(attempt, ordered[index + 1])}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
