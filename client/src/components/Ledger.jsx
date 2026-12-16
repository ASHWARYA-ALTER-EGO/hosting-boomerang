export default function Ledger({ ledger, receipts }) {
  if (!ledger) return <p>Loading ledger…</p>;

  return (
    <section className="space-y-3">
      <h2 className="font-semibold">3. Expected against actual</h2>

      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="py-1">Type</th>
            <th>Expected</th>
            <th>Actual</th>
            <th>Duplicates</th>
          </tr>
        </thead>
        <tbody>
          {ledger.map((row) => (
            <tr key={row.type} className="border-b">
              <td className="py-1 font-mono text-xs">{row.type}</td>
              <td>{row.expectedLabel}</td>
              <td className={row.inSync ? '' : 'font-bold text-red-700'}>{row.actualLabel}</td>
              <td className={row.duplicates > 0 ? 'font-bold text-red-700' : ''}>
                {row.duplicates > 0 ? `${row.duplicates} duplicate` : 'none'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {receipts?.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer py-2">Receipt ({receipts.length} effects)</summary>
          <ul className="mt-1 space-y-1 font-mono text-xs">
            {receipts.map((receipt, index) => (
              <li key={`${receipt.eventId}-${index}`} className="flex justify-between border-b py-1">
                <span>{receipt.eventId}</span>
                <span>{receipt.label}</span>
                <span className={receipt.protectedByDedupeKey ? 'text-green-700' : 'text-red-700'}>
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
