const RULE = '#75818a';
const HAIR = '#e6e2d9';

/** Expected against actual, per type. Types are never added together. */
export default function Ledger({ ledger, receipts }) {
  if (!ledger) return <p style={{ color: RULE }}>Loading ledger…</p>;

  const active = ledger.filter((row) => row.eventCount > 0);
  const rows = active.length > 0 ? active : ledger;

  return (
    <section>
      <h2 className="m-0 text-[15px] font-semibold uppercase tracking-wide">
        Expected against charged
      </h2>
      <p className="m-0 mt-1 text-[13px]" style={{ color: RULE }}>
        A business effect is one row the <strong>receiver</strong> stored. Expected counts one per
        unique event id; charged sums every row. Any gap is work done twice.
      </p>

      <table className="mt-2 w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b text-left" style={{ borderColor: HAIR, color: RULE }}>
            <th className="py-1 font-medium">Type</th>
            <th className="font-medium">Expected</th>
            <th className="font-medium">Charged</th>
            <th className="font-medium">Duplicates</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.type} className="border-b" style={{ borderColor: HAIR }}>
              <td className="mono py-1.5 text-[13px]">{row.type}</td>
              <td className="mono">{row.expectedLabel.replace(/ (charged|shipped|sent)$/, '')}</td>
              <td
                className="mono font-semibold"
                style={{ color: row.inSync ? '#182a36' : '#c62828' }}
              >
                {row.actualLabel.replace(/ (charged|shipped|sent)$/, '')}
              </td>
              <td
                className="mono font-semibold"
                style={{ color: row.duplicates > 0 ? '#c62828' : '#75818a' }}
              >
                {row.duplicates}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {receipts?.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer py-2 text-[14px]" style={{ color: RULE }}>
            Fare receipt — {receipts.length} real effect{receipts.length === 1 ? '' : 's'}
          </summary>
          <ul className="mono m-0 mt-1 list-none p-0 text-[13px]">
            {receipts.map((receipt, index) => (
              <li
                key={`${receipt.eventId}-${index}`}
                className="flex justify-between gap-3 border-b py-1"
                style={{ borderColor: HAIR }}
              >
                <span className="truncate">{receipt.eventId}</span>
                <span>{receipt.label}</span>
                <span style={{ color: receipt.protectedByDedupeKey ? '#187a45' : '#c62828' }}>
                  {receipt.protectedByDedupeKey ? 'keyed' : 'unkeyed'}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
