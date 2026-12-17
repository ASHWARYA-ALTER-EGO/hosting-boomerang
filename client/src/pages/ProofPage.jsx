import { useEffect, useState } from 'react';

import { listScenarios, runScenario } from '../api/proof.js';
import { INK, SLATE, RULE, OK, BAD, PAPER } from '../theme.js';

const LABELS = {
  status: 'Final status',
  attempts: 'Delivery attempts',
  effects: 'Times the receiver acted',
  stored: 'Copies stored',
  retriesAfterCancel: 'Attempts after cancelling',
  duplicate_detected: 'Duplicate recognised',
};

const OUTCOME = {
  applied: 'did the work',
  duplicate_blocked: 'recognised the id and refused',
  refused: 'refused',
  rejected: 'rejected it',
  late: 'answered too late',
};

function Result({ scenario, result, running }) {
  return (
    <li className="border-t py-5" style={{ borderColor: RULE }}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h3 className="m-0 text-[17px] font-bold">{scenario.name}</h3>
          <p className="m-0 mt-1 text-[14px]" style={{ color: SLATE }}>
            {scenario.why}
          </p>
        </div>
        <span
          className="shrink-0 rounded-full px-3 py-1 text-[13px] font-bold"
          role="status"
          style={{
            background: running ? '#f0efe9' : result ? (result.pass ? '#e8f5ec' : '#fdeceb') : 'transparent',
            color: running ? SLATE : result?.pass ? OK : BAD,
          }}
        >
          {running ? 'Running…' : result ? (result.pass ? '✓ Passed' : '✕ Failed') : 'Not run'}
        </span>
      </div>

      <table className="mt-3 w-full text-left text-[13.5px]">
        <thead>
          <tr style={{ color: SLATE }}>
            <th className="py-1 pr-3 font-semibold">Measured</th>
            <th className="py-1 pr-3 font-semibold">Expected</th>
            <th className="py-1 font-semibold">Got</th>
          </tr>
        </thead>
        <tbody>
          {Object.keys(scenario.expect).map((key) => {
            const got = result?.actual?.[key];
            const ok = result && got === scenario.expect[key];
            return (
              <tr key={key} className="border-t" style={{ borderColor: RULE }}>
                <td className="py-1.5 pr-3">{LABELS[key] ?? key}</td>
                <td className="mono py-1.5 pr-3">{String(scenario.expect[key])}</td>
                <td className="mono py-1.5 font-bold" style={{ color: result ? (ok ? OK : BAD) : SLATE }}>
                  {result ? String(got) : 'n/a'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {result && (
        <p className="m-0 mt-3 text-[13px]" style={{ color: SLATE }}>
          <strong style={{ color: INK }}>What the catcher recorded:</strong>{' '}
          {result.evidence.length === 0
            ? 'no requests reached it.'
            : result.evidence.map((e, i) => `request ${i + 1} ${OUTCOME[e.outcome] ?? e.outcome}`).join('; ')}
          {result.failureReason && <span style={{ color: BAD }}> {result.failureReason}.</span>}
        </p>
      )}
    </li>
  );
}

/**
 * Each scenario creates a fresh private endpoint, sends real events through
 * the real worker to the real catcher, then COUNTS the rows the catcher
 * stored. The expected numbers are fixed before the run and the page shows
 * both next to each other, so a failure would be plain to see.
 */
export default function ProofPage() {
  const [scenarios, setScenarios] = useState(null);
  const [results, setResults] = useState({});
  const [running, setRunning] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    listScenarios()
      .then((data) => setScenarios(data.scenarios))
      .catch((failure) => setError(failure.message));
  }, []);

  async function runOne(id) {
    setRunning(id);
    setError(null);
    try {
      const { result } = await runScenario(id);
      setResults((current) => ({ ...current, [id]: result }));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setRunning(null);
    }
  }

  async function runAll() {
    setResults({});
    for (const scenario of scenarios) {
      // One at a time: they share one worker, and a person is watching them in order.
      // eslint-disable-next-line no-await-in-loop
      await runOne(scenario.id);
    }
  }

  const done = Object.values(results);
  const passed = done.filter((r) => r.pass).length;

  return (
    <div className="px-5 py-8 md:px-10">
      <p className="eyebrow m-0">Proof</p>
      <h1 className="display m-0 mt-3 max-w-[20ch] text-[40px] md:text-[56px]">Count it, don&rsquo;t trust it.</h1>
      <p className="m-0 mt-4 max-w-[62ch] text-[16px] leading-[1.55]" style={{ color: SLATE }}>
        Every scenario below uses a brand new throwaway endpoint, sends real events through the real delivery worker, and then counts the
        requests the receiver actually stored. The expected numbers are written before the run. If the system were wrong, a row here would
        turn red.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          onClick={runAll}
          disabled={!scenarios || running !== null}
          className="lift min-h-11 rounded-[6px] px-6 text-[15px] font-semibold disabled:opacity-50"
          style={{ background: INK, color: PAPER }}
        >
          {running ? 'Running…' : 'Run all scenarios'}
        </button>
        {done.length > 0 && (
          <span className="text-[15px] font-bold" style={{ color: passed === done.length ? OK : BAD }}>
            {passed} of {done.length} passed
          </span>
        )}
      </div>

      {error && (
        <p role="alert" className="m-0 mt-4 border-l-4 px-3 py-2 text-[14px]" style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}>
          {error}
        </p>
      )}

      <ul className="m-0 mt-6 list-none p-0">
        {(scenarios ?? []).map((scenario) => (
          <div key={scenario.id}>
            <Result scenario={scenario} result={results[scenario.id]} running={running === scenario.id} />
            <button
              onClick={() => runOne(scenario.id)}
              disabled={running !== null}
              className="mb-4 min-h-9 text-[13px] font-semibold underline underline-offset-4 disabled:opacity-50"
              style={{ color: SLATE }}
            >
              Run only this one
            </button>
          </div>
        ))}
      </ul>

      <div className="rule-heavy mt-8 pt-5">
        <p className="eyebrow m-0">Check it yourself</p>
        <p className="m-0 mt-2 max-w-[62ch] text-[14.5px] leading-[1.55]" style={{ color: SLATE }}>
          Do not take this page&rsquo;s word for it. On the Relay page, send one event with the catcher set to &ldquo;Reply lost&rdquo;
          and the id check turned off, then open the receiver log: two requests, two charges. Turn the check on and repeat: two requests, one
          charge. The same tests also run on every push as automated tests in the repository.
        </p>
      </div>
    </div>
  );
}
