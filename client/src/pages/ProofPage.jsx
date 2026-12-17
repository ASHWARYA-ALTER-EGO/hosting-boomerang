import { useEffect, useState } from 'react';

import { listScenarios, runScenario } from '../api/proof.js';
import { INK, SLATE, RULE, OK, BAD } from '../theme.js';

// What each scenario does, in plain words. The numbers that decide pass or
// fail come from the server, which counts what the receiver really stored.
const TEXT = {
  healthy: {
    setup: 'Send one payment to a receiver that works.',
    should: 'It arrives on the first try and is charged once.',
  },
  same_id_twice: {
    setup: 'Send the very same payment twice in a row, like a shop repeating itself.',
    should: 'Boomerang keeps one copy, so the receiver is only contacted once.',
  },
  rejects: {
    setup: 'Send a payment to a receiver that answers "no" (a 400 error).',
    should: 'Boomerang does not retry a final "no". One try, nothing charged.',
  },
  reply_lost_protected: {
    setup: 'The receiver takes the payment but its reply is lost. This receiver remembers event IDs.',
    should: 'Boomerang retries, the receiver sees the repeat and ignores it. Charged once.',
  },
  reply_lost_unprotected: {
    setup: 'Same lost reply, but this receiver does not check IDs.',
    should: 'The retry is charged again, so the customer pays twice. This is the bug that checking IDs prevents.',
  },
  cancel: {
    setup: 'The receiver is down, Boomerang starts retrying, then we cancel the payment.',
    should: 'No further tries are made after cancelling.',
  },
};

const LABELS = {
  status: 'Final status',
  attempts: 'Tries made',
  effects: 'Times the receiver took the payment',
  stored: 'Copies Boomerang kept',
  retriesAfterCancel: 'Tries after cancelling',
};

function Card({ scenario, result, running }) {
  const text = TEXT[scenario.id];
  const verdict = running ? 'Running…' : result ? (result.pass ? 'Passed' : 'Failed') : 'Not run yet';
  const color = running || !result ? SLATE : result.pass ? OK : BAD;

  return (
    <li className="rounded-[10px] border p-5" style={{ borderColor: RULE, background: '#fbfcfb', borderLeft: `6px solid ${color}` }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="m-0 text-[18px] font-bold">{scenario.name}</h3>
        <span role="status" className="rounded-full px-3 py-1 text-[13.5px] font-bold" style={{ color, background: result?.pass ? '#e8f5ec' : result ? '#fdeceb' : '#f0efe9' }}>
          {verdict}
        </span>
      </div>

      <dl className="m-0 mt-3 grid gap-x-4 gap-y-1 text-[15px] sm:grid-cols-[7rem_1fr]">
        <dt className="font-bold">What we do</dt>
        <dd className="m-0" style={{ color: SLATE }}>{text.setup}</dd>
        <dt className="font-bold">What should happen</dt>
        <dd className="m-0" style={{ color: SLATE }}>{text.should}</dd>
      </dl>

      {result && (
        <div className="mt-4 rounded-[8px] p-4" style={{ background: result.pass ? '#e8f5ec' : '#fdeceb' }}>
          <p className="m-0 text-[15.5px] font-bold" style={{ color }}>
            {result.pass ? 'It did exactly that.' : `It did not match: ${result.failureReason}.`}
          </p>
          <table className="mt-2 w-full text-left text-[14px]">
            <thead>
              <tr style={{ color: SLATE }}>
                <th className="py-1 pr-3 font-semibold">We counted</th>
                <th className="py-1 pr-3 font-semibold">Expected</th>
                <th className="py-1 font-semibold">Found</th>
              </tr>
            </thead>
            <tbody>
              {Object.keys(result.expected).map((key) => (
                <tr key={key} className="border-t" style={{ borderColor: RULE }}>
                  <td className="py-1.5 pr-3">{LABELS[key] ?? key}</td>
                  <td className="mono py-1.5 pr-3">{String(result.expected[key])}</td>
                  <td className="mono py-1.5 font-bold" style={{ color: result.actual[key] === result.expected[key] ? OK : BAD }}>
                    {String(result.actual[key])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  );
}

/**
 * Runs each scenario against a throwaway receiver and shows the count of what
 * really happened next to what should have happened. The server decides pass
 * or fail from stored records, not from the code path taken.
 */
export default function ProofPage() {
  const [scenarios, setScenarios] = useState(null);
  const [results, setResults] = useState({});
  const [runningId, setRunningId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    listScenarios()
      .then((data) => setScenarios(data.scenarios))
      .catch((failure) => setError(failure.message));
  }, []);

  async function run(id) {
    setRunningId(id);
    setError(null);
    try {
      const { result } = await runScenario(id);
      setResults((current) => ({ ...current, [id]: result }));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setRunningId(null);
    }
  }

  async function runAll() {
    setResults({});
    for (const scenario of scenarios) {
      // One at a time, so the viewer can follow them in order.
      // eslint-disable-next-line no-await-in-loop
      await run(scenario.id);
    }
  }

  const finished = Object.values(results);
  const passed = finished.filter((result) => result.pass).length;
  const runningName = scenarios?.find((s) => s.id === runningId)?.name;

  return (
    <div className="px-5 py-8 md:px-10">
      <h1 className="display m-0 text-[36px] md:text-[48px]">Does it really work?</h1>
      <p className="m-0 mt-3 max-w-[62ch] text-[17px] leading-[1.55]" style={{ color: SLATE }}>
        Six situations that go wrong in real life. For each one, Boomerang gets a brand new receiver, sends real payments, and then we count what the receiver actually recorded. If the count is not what it should be, the card turns red.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button onClick={runAll} disabled={!scenarios || runningId !== null} className="lift min-h-12 rounded-[8px] px-7 text-[16px] font-bold disabled:opacity-50" style={{ background: INK, color: '#fbfcfb' }}>
          Run all six
        </button>
        {runningName && <span className="text-[15px]" style={{ color: SLATE }}>Running: {runningName}</span>}
        {!runningName && finished.length > 0 && (
          <span className="text-[16px] font-bold" style={{ color: passed === finished.length ? OK : BAD }}>
            {passed} of {finished.length} did what they should
          </span>
        )}
      </div>

      {error && <p role="alert" className="m-0 mt-4 border-l-4 px-3 py-2 text-[14px]" style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}>{error}</p>}

      <ul className="m-0 mt-6 grid list-none gap-4 p-0">
        {(scenarios ?? []).map((scenario) => (
          <div key={scenario.id}>
            <Card scenario={scenario} result={results[scenario.id]} running={runningId === scenario.id} />
            <button onClick={() => run(scenario.id)} disabled={runningId !== null} className="mt-1 min-h-9 text-[13.5px] font-semibold underline underline-offset-4 disabled:opacity-50" style={{ color: SLATE }}>
              Run only this one
            </button>
          </div>
        ))}
      </ul>

      <p className="m-0 mt-8 max-w-[62ch] text-[15px] leading-[1.55]" style={{ color: SLATE }}>
        Do not just trust this page. Try it yourself on the relay: make the test receiver drop its reply, untick &ldquo;Receiver ignores repeats&rdquo;, and send a payment.
      </p>
    </div>
  );
}
