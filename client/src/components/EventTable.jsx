import CopyId from './CopyId.jsx';
import StatusBadge from './StatusBadge.jsx';
import { INK, SLATE, RULE, TEAL, TEAL_TINT } from '../theme.js';

const rupees = (paise) => `₹${((paise ?? 0) / 100).toLocaleString('en-IN')}`;

const when = (iso) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

/**
 * The event list.
 *
 * A row is a button, not a div with a click handler, so it is reachable by
 * keyboard and announced as selectable without any extra ARIA.
 */
export default function EventTable({ events, selectedId, onSelect }) {
  const rows = events ?? [];

  if (rows.length === 0) {
    return (
      <p className="mt-4 text-[14px]" style={{ color: SLATE }}>
        No events yet.
      </p>
    );
  }

  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full border-collapse text-[14px]">
        <caption className="sr-only">Events, most recent first</caption>
        <thead>
          <tr
            className="eyebrow text-left"
            style={{ borderBottom: `2px solid ${INK}` }}
          >
            <th className="py-2 pr-3 font-semibold">Event ID</th>
            <th className="hidden pr-3 font-semibold sm:table-cell">Order ID</th>
            <th className="pr-3 text-right font-semibold">Amount</th>
            <th className="pr-3 font-semibold">Status</th>
            <th className="pr-3 text-right font-semibold">Tries</th>
            <th className="hidden font-semibold md:table-cell">Created</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((event) => {
            const active = event.eventId === selectedId;
            return (
              <tr
                key={event.eventId}
                className="lift border-b hover:bg-black/[0.03]"
                style={{
                  borderColor: RULE,
                  background: active ? TEAL_TINT : undefined,
                  boxShadow: active ? `inset 3px 0 0 ${TEAL}` : undefined,
                }}
              >
                <td className="py-2 pr-3">
                  <button
                    onClick={() => onSelect(event.eventId)}
                    aria-pressed={active}
                    className="figure inline-flex min-h-11 max-w-[230px] items-center truncate text-left font-semibold underline-offset-2 hover:underline md:min-h-0"
                    style={{ color: active ? TEAL : INK }}
                  >
                    {event.eventId}
                  </button>
                </td>
                <td className="figure hidden max-w-[190px] truncate pr-3 sm:table-cell">
                  <CopyId value={event.payload?.orderId ?? 'n/a'} />
                </td>
                <td className="figure pr-3 text-right text-[15px] font-semibold">
                  {rupees(event.payload?.amountPaise)}
                </td>
                <td className="pr-3">
                  <StatusBadge status={event.status} />
                </td>
                <td className="figure pr-3 text-right">{event.attemptCount}</td>
                <td className="figure hidden text-[13px] md:table-cell" style={{ color: SLATE }}>
                  {when(event.createdAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
