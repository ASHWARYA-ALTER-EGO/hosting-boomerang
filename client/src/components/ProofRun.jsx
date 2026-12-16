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
          <p className="eyebrow m-0">Evidence</p>
          <h2 className="display m-0 mt-2 text-[44px]">Proof run</h2>
          <p className="m-0 mt-2 max-w-[54ch] text-[15px]" style={{ color: RULE }}>
            Clears the ledger, runs four delivery scenarios against the real backend, then counts
            the business effects actually stored. It restores your settings afterwards.
          </p>
        </div>
        <button
          onClick={start}
          disabled={busy}
          className="lift min-h-11 shrink-0 rounded-[6px] px-6 text-[15px] font-semibold disabled:opacity-50"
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
              className="inline-flex items-center gap-2 rounded-[4px] border-2 px-3.5 py-1.5 text-[14px] font-bold uppercase tracking-[0.08em]"
              style={{
                color: report.allPassed ? OK : BAD,
                borderColor: report.allPassed ? OK : BAD,
              }}
            >
              {report.allPassed ? '✓' : '✕'} {report.passed} of {report.total} passed
            </span>
            <button onClick={() => downloadReport(report)} className="text-[14px] underline">
              Download report
            </button>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr className="text-left" style={{ borderBottom: `2px solid #182a36` }}>
                  <th className="eyebrow py-2 pr-3">Scenario</th>
                  <th className="eyebrow pr-3">Idempotent</th>
                  <th className="eyebrow pr-3">Expected</th>
                  <th className="eyebrow pr-3">Charged</th>
                  <th className="eyebrow pr-3">Attempts</th>
                  <th className="eyebrow">Result</th>
                </tr>
              </thead>
              <tbody>
                {report.results.map((result) => (
                  <tr key={result.id} className="lift border-b hover:bg-black/[0.02]" style={{ borderColor: HAIR }}>
                    <td className="py-2 pr-3">
                      <div className="font-semibold">{result.name}</div>
                      <div className="text-[13px]" style={{ color: RULE }}>
                        {result.why}
                      </div>
                    </td>
                    <td className="pr-3">
                      <span
                        className="figure rounded-[4px] px-2 py-0.5 text-[12.5px] font-bold"
                        style={{
                          background: result.protection ? '#e8f5ec' : '#f1ece8',
                          color: result.protection ? OK : RULE,
                        }}
                      >
                        {result.protection ? 'ON' : 'OFF'}
                      </span>
                    </td>
                    <td className="figure pr-3 text-[16px]">{rupees(result.expectedCharge)}</td>
                    <td
                      className="figure pr-3 text-[16px] font-bold"
                      style={{
                        color: result.actualCharge === result.expectedCharge ? '#182a36' : BAD,
                      }}
                    >
                      {rupees(result.actualCharge)}
                    </td>
                    <td className="figure pr-3 text-[15px]">{result.attempts}</td>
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
