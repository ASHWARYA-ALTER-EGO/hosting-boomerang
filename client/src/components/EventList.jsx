const STATUS_LABEL = {
  pending: '… waiting',
  delivering: '→ delivering',
  delivered: '✓ delivered',
  failed: '✕ failed',
};

export default function EventList({ events, selectedId, onSelect }) {
  if (!events) return <p>Loading events…</p>;
  if (events.length === 0) return <p className="text-sm text-slate-500">No events yet.</p>;

  return (
    <ul className="divide-y">
      {events.map((event) => (
        <li key={event.eventId}>
          <button
            onClick={() => onSelect(event.eventId)}
            className={`flex min-h-11 w-full items-center justify-between gap-2 px-1 py-2 text-left text-sm ${
              selectedId === event.eventId ? 'bg-slate-100' : ''
            }`}
          >
            <span className="font-mono text-xs">{event.eventId}</span>
            <span className="text-slate-500">{event.type.split('.')[0]}</span>
            <span>{STATUS_LABEL[event.status] ?? event.status}</span>
            <span className="text-slate-500">{event.attemptCount} tries</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
