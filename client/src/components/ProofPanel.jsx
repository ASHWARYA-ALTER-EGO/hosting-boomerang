import { INK, SLATE, RULE, OK, BAD, OK_TINT, BAD_TINT } from '../theme.js';

const rupees = (paise) => `₹${((paise ?? 0) / 100).toLocaleString('en-IN')}`;

/**
 * The financial evidence for the selected event's type.
 *
 * Expected counts one effect per unique event id; charged sums every effect
 * row the receiver stored. Showing both, with the gap named, is the point:
 * a number on its own proves nothing.
 */
export default function ProofPanel({ row }) {
  const expected = row?.expected ?? 0;
  const charged = row?.actual ?? 0;
  const duplicates = row?.duplicates ?? 0;
  const effects = row?.effects ?? 0;
  const clean = duplicates === 0;

  const lines = [
    { label: 'Expected (from event)', value: rupees(expected) },
    { label: 'Actually charged (stored)', value: rupees(charged), bad: charged !== expected },
    { label: 'Business effects (rows)', value: String(effects) },
    { label: 'Duplicate effects', value: String(duplicates), bad: duplicates > 0 },
  ];

  return (
    <section aria-label="Expected against charged">
      <p className="eyebrow m-0">Financial evidence</p>
      <h2 className="display m-0 mt-2 text-[30px]" style={{ color: INK }}>
        Expected against charged
      </h2>
      <p className="m-0 mt-2 text-[13.5px]" style={{ color: SLATE }}>
        A business effect is one row the <strong>receiver</strong> stored (e.g. a payment record).
      </p>

      {!row ? (
        <p className="mt-4 text-[14px]" style={{ color: SLATE }}>
          No payments recorded yet. Send an event to populate this.
        </p>
      ) : (
        <>
          <dl className="m-0 mt-3">
            {lines.map((line) => (
              <div
                key={line.label}
                className="flex items-baseline justify-between border-b py-2.5"
                style={{ borderColor: RULE }}
              >
                <dt className="text-[15px]" style={{ color: INK }}>
                  {line.label}
                </dt>
                <dd
                  className="figure m-0 text-[17px] font-semibold"
                  style={{ color: line.bad ? BAD : INK }}
                >
                  {line.value}
                </dd>
              </div>
            ))}
          </dl>

          <p
            className="m-0 mt-3 flex items-center gap-2 rounded-[6px] px-3 py-2.5 text-[15px] font-semibold"
            style={{
              background: clean ? OK_TINT : BAD_TINT,
              color: clean ? OK : BAD,
            }}
          >
            <span aria-hidden>{clean ? '✓' : '✕'}</span>
            {clean
              ? 'No duplicate charge'
              : `${duplicates} duplicate ${duplicates === 1 ? 'charge' : 'charges'} — the customer paid twice`}
          </p>
        </>
      )}
    </section>
  );
}
