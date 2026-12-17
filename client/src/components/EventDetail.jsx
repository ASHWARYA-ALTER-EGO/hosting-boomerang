import { replayEvent } from '../api/events.js';
import StatusBadge from './StatusBadge.jsx';
import JourneyTimeline from './JourneyTimeline.jsx';

const RULE = '#75818a';
const HAIR = '#e6e2d9';

const RESULT = { delivered: 'delivered', retrying: 'retrying', failed: 'failed' };

function noteFor(attempt) {
  if (attempt.error) return attempt.error;
  if (attempt.outcome === 'delivered') return `OK (${attempt.durationMs} ms)`;
  if (attempt.outcome === 'retrying') return 'Scheduled retry';
  return 'No further attempts';
}

/** Seconds waited before this attempt, measured from the previous one. */
function delayFor(attempts, index) {
  if (index === 0) return 'n/a';
  const gap = new Date(attempts[index].startedAt) - new Date(attempts[index - 1].startedAt);
  return `${Math.max(0, Math.round(gap / 1000))}s`;
}

export default function EventDetail({ event, onChanged }) {
  if (!event) {
    return <p style={{ color: RULE }}>Select an event to inspect its attempts.</p>;
  }

  const attempts = [...(event.attempts ?? [])].sort((a, b) => a.number - b.number);

  async function handleReplay() {
    await replayEvent(event.eventId);
    onChanged?.();
  }

  return (
    <section>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="mono m-0 text-xl font-semibold">{event.eventId}</h2>
        {event.status === 'failed' && (
          <button
            onClick={handleReplay}
            className="min-h-11 rounded-full border px-4 font-semibold"
            style={{ borderColor: '#182a36' }}
          >
            Replay
          </button>
        )}
      </header>

      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-[15px]">
        <dt style={{ color: RULE }}>Type</dt>
        <dd className="mono m-0">{event.type}</dd>
        <dt style={{ color: RULE }}>Duplicates sent</dt>
        <dd className="mono m-0">{event.duplicateCount}</dd>
        <dt style={{ color: RULE }}>Final status</dt>
        <dd className="m-0">
          <StatusBadge status={event.status} size="sm" />
        </dd>
      </dl>

      <pre
        className="mono mt-3 overflow-x-auto border-y p-2 text-[13px]"
        style={{ borderColor: HAIR }}
      >
        {JSON.stringify(event.payload, null, 2)}
      </pre>

      <h3 className="mt-5 mb-2 text-[15px] font-semibold uppercase tracking-wide">
        Journey timeline
      </h3>
      <JourneyTimeline attempts={attempts} />

      <h3 className="mt-5 mb-1 text-[15px] font-semibold uppercase tracking-wide">
        Attempt history
      </h3>
      {attempts.length === 0 ? (
        <p style={{ color: RULE }}>No attempt has been made yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[14px]">
            <thead>
              <tr className="border-b text-left" style={{ borderColor: HAIR, color: RULE }}>
                <th className="py-1 pr-3 font-medium">#</th>
                <th className="pr-3 font-medium">Time</th>
                <th className="pr-3 font-medium">Result</th>
                <th className="pr-3 font-medium">HTTP</th>
                <th className="pr-3 font-medium">Delay</th>
                <th className="font-medium">Note</th>
              </tr>
            </thead>
            <tbody>
              {attempts.map((attempt, index) => (
                <tr key={attempt._id} className="border-b" style={{ borderColor: HAIR }}>
                  <td className="mono py-1.5 pr-3">{attempt.number}</td>
                  <td className="mono pr-3">
                    {new Date(attempt.startedAt).toLocaleTimeString('en-GB')}
                  </td>
                  <td className="pr-3">
                    <StatusBadge status={RESULT[attempt.outcome] ?? 'pending'} size="sm" />
                  </td>
                  <td className="mono pr-3">{attempt.httpStatus ?? 'n/a'}</td>
                  <td className="mono pr-3">{delayFor(attempts, index)}</td>
                  <td className="mono" style={{ color: RULE }}>
                    {noteFor(attempt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
