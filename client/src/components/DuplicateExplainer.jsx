import { INK, SLATE, RULE, TEAL, OK, BAD, PAPER, OK_TINT, BAD_TINT } from '../theme.js';

/**
 * The teaching graphic: the same journey twice, differing only in whether the
 * receiver checks the event id.
 *
 * Both rows are drawn from one geometry constant, so they cannot drift apart.
 * If the lines differed, the comparison would prove nothing.
 */
const G = {
  width: 760,
  height: 150,
  sender: 60,
  boomerangX: 300,
  boomerangW: 160,
  gate: 580,
  receiver: 690,
  lineA: 58,
  lineB: 104,
};

function Journey({ idempotent }) {
  const secondReaches = !idempotent;

  return (
    <svg
      viewBox={`0 0 ${G.width} ${G.height}`}
      className="w-full"
      role="img"
      aria-label={
        idempotent
          ? 'Two delivery attempts. The receiver refuses the second, so one charge.'
          : 'Two delivery attempts. The receiver processes both, so two charges.'
      }
    >
      {/* Attempt 1: always reaches the receiver. */}
      <line x1={G.sender} y1={G.lineA} x2={G.receiver - 30} y2={G.lineA} stroke={TEAL} strokeWidth="3" />

      {/* Attempt 2: solid to the gate, then dashed if it is turned away. */}
      <line x1={G.sender} y1={G.lineB} x2={G.gate} y2={G.lineB} stroke={SLATE} strokeWidth="3" />
      <line
        x1={G.gate}
        y1={G.lineB}
        x2={G.receiver - 30}
        y2={G.lineB}
        stroke={secondReaches ? SLATE : RULE}
        strokeWidth="3"
        strokeDasharray={secondReaches ? undefined : '6 5'}
      />

      {/* Boomerang, drawn over both lines. */}
      <rect
        x={G.boomerangX}
        y={G.lineA - 16}
        width={G.boomerangW}
        height={G.lineB - G.lineA + 32}
        rx="6"
        fill={PAPER}
        stroke={TEAL}
        strokeWidth="2.5"
      />
      <text
        x={G.boomerangX + G.boomerangW / 2}
        y={(G.lineA + G.lineB) / 2 + 5}
        textAnchor="middle"
        fontSize="17"
        fontWeight="700"
        fill={INK}
      >
        Boomerang
      </text>

      {/* The gate belongs to the receiver. */}
      <rect
        x={G.gate - 7}
        y={G.lineA - 22}
        width="14"
        height={G.lineB - G.lineA + 44}
        fill="none"
        stroke={INK}
        strokeWidth="1.6"
      />
      <path
        d={`M${G.gate - 7} ${G.lineA - 22} L${G.gate + 7} ${G.lineA - 10} M${G.gate - 7} ${G.lineA - 2} L${G.gate + 7} ${G.lineA + 10}`}
        stroke={INK}
        strokeWidth="1.2"
      />
      <text x={G.gate} y={G.lineA - 32} textAnchor="middle" fontSize="12" fill={INK}>
        Receiver checks id
      </text>

      {/* Sender and receiver. */}
      <circle cx={G.sender} cy={(G.lineA + G.lineB) / 2} r="11" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      <text x={G.sender} y={(G.lineA + G.lineB) / 2 + 36} textAnchor="middle" fontSize="13" fontWeight="600" fill={INK}>
        Sender
      </text>

      <circle cx={G.receiver} cy={(G.lineA + G.lineB) / 2} r="13" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      <text x={G.receiver} y={(G.lineA + G.lineB) / 2 + 38} textAnchor="middle" fontSize="13" fontWeight="600" fill={INK}>
        Receiver
      </text>

      {/* Outcome markers at the gate. */}
      <circle cx={G.receiver - 42} cy={G.lineA} r="10" fill={OK} />
      <path d={`M${G.receiver - 47} ${G.lineA} l3.5 3.5 6-6.5`} stroke={PAPER} strokeWidth="2.2" fill="none" strokeLinecap="round" />

      {secondReaches ? (
        <>
          <circle cx={G.receiver - 42} cy={G.lineB} r="10" fill={OK} />
          <path d={`M${G.receiver - 47} ${G.lineB} l3.5 3.5 6-6.5`} stroke={PAPER} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx={G.gate} cy={G.lineB} r="10" fill={PAPER} stroke={BAD} strokeWidth="2.5" />
          <path d={`M${G.gate - 4} ${G.lineB - 4} l8 8 m0 -8 l-8 8`} stroke={BAD} strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {/* Attempt labels. */}
      {[
        { y: G.lineA, text: 'Attempt 1' },
        { y: G.lineB, text: 'Attempt 2' },
      ].map((item) => (
        <g key={item.text}>
          <rect x={G.sender + 26} y={item.y - 11} width="78" height="22" rx="4" fill={PAPER} stroke={RULE} />
          <text x={G.sender + 65} y={item.y + 5} textAnchor="middle" fontSize="12.5" fill={INK}>
            {item.text}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Row({ idempotent, heading, explain, summary }) {
  const tint = idempotent ? OK_TINT : BAD_TINT;
  const accent = idempotent ? OK : BAD;

  return (
    <div className="rounded-[6px] border" style={{ borderColor: RULE }}>
      <div
        className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-t-[6px] px-4 py-3"
        style={{ background: tint }}
      >
        <h3 className="m-0 text-[19px] font-bold" style={{ color: INK }}>
          {heading}
        </h3>
        <p className="m-0 text-[14px]" style={{ color: SLATE }}>
          {explain}
        </p>
      </div>

      <div className="px-4 py-3">
        <Journey idempotent={idempotent} />
      </div>

      <p
        className="m-0 rounded-b-[6px] px-4 py-2.5 text-center text-[17px] font-bold"
        style={{ background: tint, color: accent }}
      >
        {summary}
      </p>
    </div>
  );
}

export default function DuplicateExplainer() {
  return (
    <section>
      <p
        className="m-0 border-l-[3px] pl-3 text-[19px] font-bold"
        style={{ borderColor: TEAL, color: INK }}
      >
        The reply was lost, so Boomerang could not know the first delivery succeeded. It retried,
        correctly.
      </p>

      <div className="mt-4 grid gap-4">
        <Row
          idempotent
          heading="A. Receiver is idempotent"
          explain="It recognises the event id and skips the second delivery."
          summary="2 delivery attempts · 1 charge · ₹500"
        />
        <Row
          idempotent={false}
          heading="B. Receiver is not idempotent"
          explain="It does not check the event id and processes both deliveries."
          summary="2 delivery attempts · 2 charges · ₹1,000"
        />
      </div>

      <p className="m-0 mt-4 text-[14.5px]" style={{ color: SLATE }}>
        The retry behaviour is identical in both rows. Boomerang guarantees{' '}
        <strong style={{ color: INK }}>at-least-once delivery</strong> and cannot prevent the second
        charge by itself — only the receiver can, by checking the id before it does the work.
      </p>
    </section>
  );
}
