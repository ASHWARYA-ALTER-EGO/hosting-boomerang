import { useState } from 'react';
import { runProof } from '../api/proof.js';

const RULE = '#75818a';
const HAIR = '#e6e2d9';
const OK = '#187a45';
const BAD = '#c62828';

const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;

function downloadReport(report) {
  const lines = [
    'Boomerang proof run',
    `Started: ${new Date(report.startedAt).toISOString()}`,
    `Result: ${report.passed}/${report.total} scenarios passed`,
    '',
    'Scenario\tProtection\tExpected\tCharged\tAttempts\tStatus\tResult',
    ...report.results.map((r) =>
      [
        r.name,
        r.protection ? 'ON' : 'OFF',
        rupees(r.expectedCharge),
        rupees(r.actualCharge),
        r.attempts,
        r.status,
        r.pass ? 'PASS' : `FAIL — ${r.failureReason}`,
      ].join('\t')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `boomerang-proof-${Date.now()}.tsv`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Runs the delivery scenarios against the real backend and shows what the
 * database holds afterwards. Failures are shown as failures.
 */
export default function ProofRun({ onFinished }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const data = await runProof();
      setReport(data.report);
      onFinished?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-[15px] font-semibold uppercase tracking-wide">Proof run</h2>
          <p className="m-0 mt-1 max-w-[52ch] text-[14px]" style={{ color: RULE }}>
            Clears the ledger, runs four delivery scenarios against the real backend, then counts
            the business effects actually stored. It restores your settings afterwards.
          </p>
        </div>
        <button
          onClick={start}
          disabled={busy}
          className="min-h-11 rounded-full px-5 font-semibold disabled:opacity-50"
          style={{ background: '#182a36', color: '#faf9f5' }}
        >
          {busy ? 'Running…' : 'Run proof'}
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 border-l-4 px-3 py-2 text-[14px]"
          style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}
        >
          {error}
        </p>
      )}

      {report && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className="rounded-full border px-3 py-1 text-[14px] font-semibold"
              style={{
                color: report.allPassed ? OK : BAD,
                background: report.allPassed ? '#e8f5ec' : '#fdeceb',
                borderColor: report.allPassed ? '#bfe3cc' : '#f3c9c7',
              }}
            >
              {report.allPassed ? '✓' : '✕'} {report.passed} of {report.total} scenarios passed
            </span>
            <button onClick={() => downloadReport(report)} className="text-[14px] underline">
              Download report
            </button>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr className="border-b text-left" style={{ borderColor: HAIR, color: RULE }}>
                  <th className="py-1 pr-3 font-medium">Scenario</th>
                  <th className="pr-3 font-medium">Idempotent</th>
                  <th className="pr-3 font-medium">Expected</th>
                  <th className="pr-3 font-medium">Charged</th>
                  <th className="pr-3 font-medium">Attempts</th>
                  <th className="font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {report.results.map((result) => (
                  <tr key={result.id} className="border-b" style={{ borderColor: HAIR }}>
                    <td className="py-2 pr-3">
                      <div className="font-semibold">{result.name}</div>
                      <div className="text-[13px]" style={{ color: RULE }}>
                        {result.why}
                      </div>
                    </td>
                    <td className="mono pr-3">{result.protection ? 'ON' : 'OFF'}</td>
                    <td className="mono pr-3">{rupees(result.expectedCharge)}</td>
                    <td
                      className="mono pr-3 font-semibold"
                      style={{
                        color: result.actualCharge === result.expectedCharge ? '#182a36' : BAD,
                      }}
                    >
                      {rupees(result.actualCharge)}
                    </td>
                    <td className="mono pr-3">{result.attempts}</td>
                    <td style={{ color: result.pass ? OK : BAD }}>
                      <span className="font-semibold">
                        {result.pass ? '✓ Pass' : '✕ Fail'}
                      </span>
                      {result.failureReason && (
                        <div className="text-[13px]">{result.failureReason}</div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
