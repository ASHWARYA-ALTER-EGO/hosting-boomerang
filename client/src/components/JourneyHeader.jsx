const RULE = '#75818a';
const OK = '#187a45';
const BAD = '#c62828';

/**
 * The headline states the outcome as a sentence, because that is the thing a
 * reviewer wants to know in one glance. The emphasised clause is generated
 * from real counts, never hardcoded.
 */
function headlineFor(event, retries) {
  if (!event) return { lead: 'No journey selected', emphasis: null, tone: 'neutral' };

  const amount =
    event.type === 'payment.completed'
      ? `Payment ₹${(event.payload.amountPaise / 100).toLocaleString('en-IN')}`
      : event.type === 'order.placed'
        ? `Order ${event.payload.item}`
        : 'Notification';

  const retryClause =
    retries === 0 ? 'on the first attempt' : `after ${retries} retr${retries === 1 ? 'y' : 'ies'}`;

  switch (event.status) {
    case 'delivered':
      return { lead: `${amount} delivered`, emphasis: `${retryClause}.`, tone: 'ok' };
    case 'failed':
      return { lead: `${amount} failed`, emphasis: `${retryClause}.`, tone: 'bad' };
    case 'delivering':
      return { lead: `${amount} is being delivered`, emphasis: 'right now.', tone: 'neutral' };
    default:
      return {
        lead: `${amount} is waiting`,
        emphasis: retries === 0 ? 'to be tried.' : `after ${retries} retries.`,
        tone: 'neutral',
      };
  }
}

export default function JourneyHeader({ event, ledgerRow, retries = 0 }) {
  const { lead, emphasis, tone } = headlineFor(event, retries);
  const highlight =
    tone === 'ok' ? '#e8f5ec' : tone === 'bad' ? '#fdeceb' : 'transparent';
  const highlightInk = tone === 'ok' ? OK : tone === 'bad' ? BAD : '#182a36';

  const meta = [
    { label: 'Event ID', value: event?.eventId ?? '—', mono: true, truncate: true },
    { label: 'Order ID', value: event?.payload?.orderId ?? '—', mono: true },
    {
      label: 'Expected',
      value: ledgerRow?.expectedLabel?.replace(/ (charged|shipped|sent)$/, '') ?? '—',
      mono: true,
    },
    {
      label: 'Charged',
      value: ledgerRow?.actualLabel?.replace(/ (charged|shipped|sent)$/, '') ?? '—',
      mono: true,
      alarm: ledgerRow && !ledgerRow.inSync,
    },
    {
      label: 'Duplicates',
      value: ledgerRow?.duplicates ?? 0,
      mono: true,
      alarm: (ledgerRow?.duplicates ?? 0) > 0,
    },
  ];

  return (
    <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-5">
      <h1 className="m-0 max-w-[26ch] text-[34px] font-bold leading-[1.15]">
        {lead}{' '}
        {emphasis && (
          <span
            className="box-decoration-clone px-1.5"
            style={{ background: highlight, color: highlightInk }}
          >
            {emphasis}
          </span>
        )}
      </h1>

      <dl className="m-0 flex flex-wrap gap-x-8 gap-y-3">
        {meta.map((cell) => (
          <div key={cell.label} className="min-w-[88px]">
            <dt className="text-[12px] uppercase tracking-wider" style={{ color: RULE }}>
              {cell.label}
            </dt>
            <dd
              className={`m-0 mt-0.5 text-[18px] font-semibold ${cell.mono ? 'mono' : ''} ${
                cell.truncate ? 'max-w-[170px] truncate' : ''
              }`}
              style={{ color: cell.alarm ? BAD : '#182a36' }}
              title={String(cell.value)}
            >
              {cell.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
