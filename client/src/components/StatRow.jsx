import StatusBadge from './StatusBadge.jsx';

/** The numbers an evaluator checks first, in one row of thin-ruled cells. */
export default function StatRow({ event, ledgerRow }) {
  const cells = [
    { label: 'Attempts', value: event?.attemptCount ?? 0 },
    { label: 'Expected', value: ledgerRow?.expectedLabel?.replace(' charged', '') ?? 'n/a' },
    { label: 'Charged', value: ledgerRow?.actualLabel?.replace(' charged', '') ?? 'n/a' },
    {
      label: 'Duplicates',
      value: ledgerRow?.duplicates ?? 0,
      alarm: (ledgerRow?.duplicates ?? 0) > 0,
    },
  ];

  return (
    <div className="flex flex-wrap items-stretch gap-x-8 gap-y-3">
      <div>
        <div className="text-[13px] uppercase tracking-wide" style={{ color: '#75818a' }}>
          Status
        </div>
        <div className="mt-1">
          <StatusBadge status={event?.status ?? 'pending'} />
        </div>
      </div>

      {cells.map((cell) => (
        <div key={cell.label} className="border-l pl-8" style={{ borderColor: '#e6e2d9' }}>
          <div className="text-[13px] uppercase tracking-wide" style={{ color: '#75818a' }}>
            {cell.label}
          </div>
          <div
            className="mono mt-1 text-2xl font-semibold"
            style={{ color: cell.alarm ? '#c62828' : '#182a36' }}
          >
            {cell.value}
          </div>
        </div>
      ))}
    </div>
  );
}
