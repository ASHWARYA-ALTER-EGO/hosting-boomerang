import StatusBadge from './StatusBadge.jsx';

const RULE = '#75818a';
const HAIR = '#e6e2d9';

export default function EventList({ events, selectedId, onSelect }) {
  if (!events) return <p style={{ color: RULE }}>Loading events…</p>;
  if (events.length === 0) {
    return <p style={{ color: RULE }}>No events yet. Send one to begin.</p>;
  }

  return (
    <ul className="m-0 list-none p-0">
      {events.map((event) => {
        const selected = selectedId === event.eventId;
        return (
          <li key={event.eventId} className="border-b" style={{ borderColor: HAIR }}>
            <button
              onClick={() => onSelect(event.eventId)}
              aria-current={selected}
              className="flex min-h-11 w-full items-center justify-between gap-3 px-2 py-2 text-left"
              style={{ background: selected ? '#f0efe9' : 'transparent' }}
            >
              <span className="mono truncate text-[13px]">{event.eventId}</span>
              <span className="flex shrink-0 items-center gap-3">
                <span className="mono text-[13px]" style={{ color: RULE }}>
                  {event.attemptCount} try{event.attemptCount === 1 ? '' : 's'}
                </span>
                <StatusBadge status={event.status} size="sm" />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
