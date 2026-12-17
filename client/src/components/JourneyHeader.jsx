const OK = '#187a45';
const BAD = '#c62828';
const RULE = '#d8dad5';
const SLATE = '#75818a';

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

  // Two groups, deliberately separated. The first describes this one event;
  // the second is the running total for every event of its type. They were
  // once a single row of identical cells, which made a headline about a ₹500
  // delivery sit beside a ₹2,000 total and read as a contradiction.
  const identity = [
    { label: 'Event ID', value: event?.eventId ?? 'n/a', mono: true, truncate: true },
    { label: 'Order ID', value: event?.payload?.orderId ?? 'n/a', mono: true },
  ];

  const totals = [
    {
      label: 'Expected',
      value: ledgerRow?.expectedLabel?.replace(/ (charged|shipped|sent)$/, '') ?? 'n/a',
      mono: true,
    },
    {
      label: 'Charged',
      value: ledgerRow?.actualLabel?.replace(/ (charged|shipped|sent)$/, '') ?? 'n/a',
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

  const cell = (item) => (
    <div key={item.label} className="min-w-[88px]">
      <dt className="eyebrow m-0">{item.label}</dt>
      <dd
        className={`m-0 mt-1 text-[19px] font-semibold ${item.mono ? 'figure' : ''} ${
          item.truncate ? 'max-w-[170px] truncate' : ''
        }`}
        style={{ color: item.alarm ? BAD : '#182a36' }}
        title={String(item.value)}
      >
        {item.value}
      </dd>
    </div>
  );

  return (
    <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-5">
      <h1 className="display m-0 max-w-[24ch] text-[38px] md:text-[48px]">
        {lead}{' '}
        {emphasis && (
          <span
            className="whitespace-nowrap px-2"
            style={{ background: highlight, color: highlightInk }}
          >
            {emphasis}
          </span>
        )}
      </h1>

      <div className="flex flex-wrap items-start gap-x-7 gap-y-5">
        <dl className="m-0 flex flex-wrap gap-x-8 gap-y-3">{identity.map(cell)}</dl>

        <div className="pl-7" style={{ borderLeft: `1px solid ${RULE}` }}>
          <p className="eyebrow m-0 mb-2" style={{ color: SLATE }}>
            Every {event?.type ?? 'event'} so far
          </p>
          <dl className="m-0 flex flex-wrap gap-x-8 gap-y-3">{totals.map(cell)}</dl>
        </div>
      </div>
    </div>
  );
}
