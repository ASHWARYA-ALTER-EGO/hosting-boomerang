import DuplicateExplainer from '../components/DuplicateExplainer.jsx';
import { INK, SLATE, RULE, TEAL } from '../theme.js';

const rupees = (paise) => `₹${((paise ?? 0) / 100).toLocaleString('en-IN')}`;

function Stat({ label, value, tone }) {
  return (
    <div className="border-l-[3px] pl-3" style={{ borderColor: tone ?? RULE }}>
      <p
        className="m-0 text-[11.5px] font-semibold uppercase tracking-[0.1em]"
        style={{ color: SLATE }}
      >
        {label}
      </p>
      <p className="mono m-0 mt-0.5 text-[24px] font-bold" style={{ color: INK }}>
        {value}
      </p>
    </div>
  );
}

/**
 * The landing screen: what the product claims, and the live numbers behind it.
 *
 * The figures come from the same ledger the Event Explorer reads, so the
 * headline cannot say one thing while the evidence says another.
 */
export default function Overview({ ledger, events, onNavigate }) {
  const payments = ledger?.find((row) => row.type === 'payment.completed');
  const total = events?.length ?? 0;
  const delivered = (events ?? []).filter((e) => e.status === 'delivered').length;

  return (
    <div className="px-5 py-6">
      <h1 className="m-0 max-w-[22ch] text-[34px] font-bold leading-[1.1] tracking-tight" style={{ color: INK }}>
        Failed events come back.
        <br />
        <span style={{ color: TEAL }}>Duplicates don&apos;t.</span>
      </h1>

      <p className="m-0 mt-3 max-w-[62ch] text-[16px]" style={{ color: SLATE }}>
        Boomerang stores every webhook event, retries failed deliveries with exponential backoff,
        and measures whether those retries ever caused the same payment to be charged twice.
      </p>

      <div
        className="mt-6 grid gap-5 border-y py-5 sm:grid-cols-2 lg:grid-cols-4"
        style={{ borderColor: RULE }}
      >
        <Stat label="Events stored" value={String(total)} tone={TEAL} />
        <Stat label="Delivered" value={String(delivered)} />
        <Stat label="Charged" value={rupees(payments?.actual)} />
        <Stat
          label="Duplicate charges"
          value={String(payments?.duplicates ?? 0)}
          tone={payments?.duplicates ? '#c62828' : '#187a45'}
        />
      </div>

      <div className="mt-8">
        <DuplicateExplainer />
      </div>

      <div className="mt-8 flex flex-wrap gap-3 border-t pt-6" style={{ borderColor: RULE }}>
        <button
          onClick={() => onNavigate('lab')}
          className="min-h-11 rounded-[6px] px-5 text-[15px] font-semibold"
          style={{ background: INK, color: '#faf9f5' }}
        >
          Try it in the Simulation Lab
        </button>
        <button
          onClick={() => onNavigate('proof')}
          className="min-h-11 rounded-[6px] border px-5 text-[15px] font-semibold"
          style={{ borderColor: RULE, color: INK }}
        >
          Run the proof
        </button>
      </div>
    </div>
  );
}
