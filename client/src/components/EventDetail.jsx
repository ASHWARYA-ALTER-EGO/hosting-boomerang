import { replayEvent } from '../api/events.js';

const OUTCOME_LABEL = {
  delivered: '✓ delivered',
  retrying: '↻ retrying',
  failed: '✕ failed',
};

export default function EventDetail({ event, onChanged }) {
  if (!event) return <p className="text-sm text-slate-500">Select an event to see its journey.</p>;

  async function handleReplay() {
    await replayEvent(event.eventId);
    onChanged?.();
  }

  return (
    <section className="space-y-3">
      <header className="flex items-center justify-between gap-2">
        <h3 className="font-mono text-xs">{event.eventId}</h3>
        {event.status === 'failed' && (
          <button onClick={handleReplay} className="min-h-11 border border-slate-900 px-3 text-sm">
            Replay
          </button>
        )}
      </header>

      <dl className="grid grid-cols-2 gap-1 text-sm">
        <dt className="text-slate-500">Status</dt>
        <dd>{event.status}</dd>
        <dt className="text-slate-500">Attempts</dt>
        <dd>{event.attemptCount}</dd>
        <dt className="text-slate-500">Duplicates sent</dt>
        <dd>{event.duplicateCount}</dd>
        {event.status === 'pending' && event.attemptCount > 0 && (
          <>
            <dt className="text-slate-500">Next attempt</dt>
            <dd>{new Date(event.nextAttemptAt).toLocaleTimeString()}</dd>
          </>
        )}
      </dl>

      <pre className="overflow-x-auto border bg-slate-50 p-2 font-mono text-xs">
        {JSON.stringify(event.payload, null, 2)}
      </pre>

      <h4 className="font-semibold">Attempts</h4>
      {event.attempts?.length === 0 && <p className="text-sm text-slate-500">None yet.</p>}
      <ol className="space-y-1">
        {event.attempts?.map((attempt) => (
          <li key={attempt._id} className="border-l-2 border-slate-300 py-1 pl-2 text-sm">
            <span className="font-semibold">#{attempt.number}</span>{' '}
            {OUTCOME_LABEL[attempt.outcome] ?? attempt.outcome}{' '}
            <span className="text-slate-500">
              {attempt.httpStatus ?? 'no reply'} · {attempt.durationMs}ms · {attempt.trigger}
            </span>
            {attempt.error && <div className="text-red-700">{attempt.error}</div>}
          </li>
        ))}
      </ol>
    </section>
  );
}
