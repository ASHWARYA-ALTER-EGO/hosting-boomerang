import DuplicateExplainer from '../components/DuplicateExplainer.jsx';
import GuidedDemo from '../components/GuidedDemo.jsx';
import { INK, SLATE, RULE, TEAL, OK, BAD, PAPER } from '../theme.js';

const rupees = (paise) => `₹${((paise ?? 0) / 100).toLocaleString('en-IN')}`;

function Stat({ label, value, tone, note }) {
  return (
    <div>
      <p className="eyebrow m-0">{label}</p>
      <p
        className="figure m-0 mt-1 text-[30px] font-semibold leading-none"
        style={{ color: tone ?? INK }}
      >
        {value}
      </p>
      {note && (
        <p className="m-0 mt-1 text-[12.5px]" style={{ color: SLATE }}>
          {note}
        </p>
      )}
    </div>
  );
}

/**
 * The landing screen states the problem in one sentence, then shows the two
 * outcomes side by side at a size that cannot be skimmed past.
 *
 * The two panels are the argument. Everything else on this page supports them.
 */
export default function Overview({ ledger, events, onNavigate, onChanged }) {
  const payments = ledger?.find((row) => row.type === 'payment.completed');
  const total = events?.length ?? 0;
  const delivered = (events ?? []).filter((e) => e.status === 'delivered').length;
  const duplicates = payments?.duplicates ?? 0;

  return (
    <div className="px-5 py-8 md:px-10">
      <p className="eyebrow m-0">Webhook recovery and duplicate protection</p>

      <h1 className="display m-0 mt-3 max-w-[16ch] text-[52px] md:text-[74px]">
        A retry is cheap.
        <br />
        <span style={{ color: TEAL }}>A second charge is not.</span>
      </h1>

      <p className="m-0 mt-5 max-w-[58ch] text-[17px] leading-[1.5]" style={{ color: SLATE }}>
        When a receiver does the work but its reply is lost, the sender cannot tell success from
        silence. It must retry. Whether the customer pays once or twice is then decided by the
        receiver — never by the system doing the retrying.
      </p>

      {/* The comparison, at the size it deserves. */}
      <div className="mt-9 grid gap-px overflow-hidden rounded-[6px] md:grid-cols-2" style={{ background: RULE }}>
        {[
          {
            tone: OK,
            wash: '#eef7f1',
            tag: 'Receiver checks the event id',
            amount: '₹500',
            sub: '2 delivery attempts · 1 charge',
            line: 'The second delivery is recognised and refused.',
          },
          {
            tone: BAD,
            wash: '#fdf0ef',
            tag: 'Receiver does not check',
            amount: '₹1,000',
            sub: '2 delivery attempts · 2 charges',
            line: 'The same payment is processed a second time.',
          },
        ].map((card) => (
          <div key={card.tag} className="p-6 md:p-8" style={{ background: card.wash }}>
            <p
              className="m-0 inline-block rounded-full px-3 py-1 text-[12px] font-semibold"
              style={{ background: PAPER, color: card.tone }}
            >
              {card.tag}
            </p>
            <p
              className="display m-0 mt-4 text-[64px] md:text-[80px]"
              style={{ color: card.tone }}
            >
              {card.amount}
            </p>
            <p className="figure m-0 mt-1 text-[13px]" style={{ color: INK }}>
              {card.sub}
            </p>
            <p className="m-0 mt-3 max-w-[32ch] text-[14.5px]" style={{ color: SLATE }}>
              {card.line}
            </p>
          </div>
        ))}
      </div>

      <p className="m-0 mt-4 text-[14.5px]" style={{ color: SLATE }}>
        Identical retry behaviour in both. Boomerang guarantees{' '}
        <strong style={{ color: INK }}>at-least-once delivery</strong> and never claims
        exactly-once, because that cannot be promised over a network.
      </p>

      {/* Live figures, so the claim above is answerable from this machine. */}
      <div className="rule-heavy mt-10 grid gap-6 pt-5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Events stored" value={String(total)} note="in this database" />
        <Stat label="Delivered" value={String(delivered)} note="reached the receiver" />
        <Stat label="Charged" value={rupees(payments?.actual)} note="effects the receiver kept" />
        <Stat
          label="Duplicate charges"
          value={String(duplicates)}
          tone={duplicates ? BAD : OK}
          note={duplicates ? 'someone paid twice' : 'none so far'}
        />
      </div>

      <div className="rule-heavy mt-12 pt-7">
        <GuidedDemo onChanged={onChanged} />
      </div>

      <div className="mt-12">
        <p className="eyebrow m-0">How it happens</p>
        <div className="mt-4">
          <DuplicateExplainer />
        </div>
      </div>

      <div className="rule-mid mt-10 flex flex-wrap gap-3 pt-6">
        <button
          onClick={() => onNavigate('lab')}
          className="lift min-h-11 rounded-[6px] px-5 text-[15px] font-semibold"
          style={{ background: INK, color: PAPER }}
        >
          Try to break it
        </button>
        <button
          onClick={() => onNavigate('proof')}
          className="lift min-h-11 rounded-[6px] border px-5 text-[15px] font-semibold"
          style={{ borderColor: INK, color: INK }}
        >
          Run the proof
        </button>
      </div>
    </div>
  );
}
