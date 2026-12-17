import { useEffect, useState } from 'react';

import Icon from '../components/Icons.jsx';
import { listScenarios, runScenario } from '../api/proof.js';

const SLATE = '#56636c';
const OK = '#187a45';
const BAD = '#c62828';
const TEAL = '#087f78';
const HAIR = '#dfe6e3';

// Plain-language text for each scenario. Pass or fail is decided by the
// server, from the records the receiver stored.
const TEXT = {
  healthy: {
    promise: 'One payment, one charge',
    why: 'The baseline. When nothing goes wrong, one payment must mean one charge.',
    setup: 'Send one payment to a receiver that works.',
    should: 'It arrives on the first try and is charged once.',
  },
  same_id_twice: {
    promise: 'One payment, one charge',
    why: 'Shops and payment providers repeat themselves. Without this, one purchase could ship twice.',
    setup: 'Send the very same payment twice in a row.',
    should: 'Boomerang keeps one copy, so the receiver is contacted once.',
  },
  rejects: {
    promise: 'It knows when to stop',
    why: 'Retrying a request that can never succeed wastes capacity and hammers a struggling server.',
    setup: 'Send a payment to a receiver that answers "no" (a 400 error).',
    should: 'One try only. A final "no" is not retried, and nothing is charged.',
  },
  reply_lost_protected: {
    promise: 'One payment, one charge',
    why: 'The most common real failure: the work is done but the reply is lost. This is the safe outcome.',
    setup: 'The receiver takes the payment but its reply is lost. This receiver remembers event IDs.',
    should: 'Boomerang retries, the receiver sees the repeat and ignores it. Charged once.',
  },
  reply_lost_unprotected: {
    promise: 'The danger is real',
    why: 'The same failure without an ID check. This is the double charge Boomerang exists to expose. It passes when the double charge shows up, which proves the test can see it.',
    setup: 'Same lost reply, but this receiver does not check IDs.',
    should: 'The retry is charged again, so the customer pays twice.',
  },
  cancel: {
    promise: 'It knows when to stop',
    why: 'Cancelling an order must really stop it, not keep retrying in the background.',
    setup: 'The receiver is down and Boomerang is retrying. Then we cancel the payment.',
    should: 'No further tries are made after the cancel.',
  },
};

const LABELS = {
  status: 'Final status',
  attempts: 'Tries made',
  effects: 'Times the receiver took the payment',
  stored: 'Copies Boomerang kept',
  retriesAfterCancel: 'Tries after cancelling',
};

const OUTCOME = {
  applied: 'took the payment',
  duplicate_blocked: 'saw the ID again and ignored it',
  refused: 'was switched off',
  rejected: 'refused it',
  late: 'answered too late',
};

const STEPS = ['Creating a fresh receiver', 'Sending real payments', 'Waiting for delivery and retries', 'Counting what the receiver stored'];

function Working() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setStep((n) => Math.min(n + 1, STEPS.length - 1)), 1800);
    return () => clearInterval(timer);
  }, []);

  return (
    <ol className="m-0 mt-4 list-none p-0 text-[14px]">
      {STEPS.map((text, i) => (
        <li key={text} className="flex items-center gap-2 py-0.5" style={{ color: i <= step ? '#14262f' : '#9aa6ad' }}>
          <span style={{ color: i < step ? OK : TEAL }}>{i < step ? <Icon name="check" size={16} /> : i === step ? '●' : '○'}</span>
          {text}
        </li>
      ))}
    </ol>
  );
}

function ScenarioCard({ number, scenario, result, running, onRun, disabled }) {
  const text = TEXT[scenario.id];
  const color = running || !result ? SLATE : result.pass ? OK : BAD;
  const badge = running ? 'Running' : result ? (result.pass ? 'Passed' : 'Failed') : 'Not run yet';

  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="m-0 text-[12.5px] font-bold" style={{ color: TEAL }}>{text.promise}</p>
          <h3 className="m-0 font-serif text-[24px] font-medium"><span style={{ color: SLATE }}>{number}.</span> {scenario.name}</h3>
        </div>
        <span role="status" className="border-2 px-3 py-0.5 font-serif text-[17px] font-bold" style={{ color, borderColor: color, transform: 'rotate(-3deg)' }}>{badge}</span>
      </div>

      <dl className="m-0 mt-3 grid gap-x-4 gap-y-1.5 text-[14.5px] sm:grid-cols-[8rem_1fr]">
        <dt className="font-bold">Why it matters</dt><dd className="m-0" style={{ color: SLATE }}>{text.why}</dd>
        <dt className="font-bold">What we do</dt><dd className="m-0" style={{ color: SLATE }}>{text.setup}</dd>
        <dt className="font-bold">Should happen</dt><dd className="m-0" style={{ color: SLATE }}>{text.should}</dd>
      </dl>

      {running && <Working />}

      {result && !running && (
        <div className="mt-4 p-4" style={{ background: result.pass ? '#eef8f1' : '#fdeceb' }}>
          <p className="m-0 text-[15.5px] font-bold" style={{ color }}>{result.pass ? 'It did exactly that.' : `It did not match: ${result.failureReason}.`}</p>

          <p className="m-0 mt-2 text-[13.5px] font-bold">What the receiver recorded</p>
          <ol className="m-0 mt-1 list-decimal pl-5 text-[14px]">
            {result.evidence.length === 0 && <li>No request ever reached it.</li>}
            {result.evidence.map((e, i) => (<li key={i}>Request {i + 1}: it {OUTCOME[e.outcome] ?? e.outcome}.</li>))}
          </ol>

          <table className="mt-3 w-full text-left text-[14px]">
            <thead><tr style={{ color: SLATE }}><th className="py-1 pr-3 font-semibold">We counted</th><th className="py-1 pr-3 font-semibold">Expected</th><th className="py-1 font-semibold">Found</th></tr></thead>
            <tbody>
              {Object.keys(result.expected).map((key) => (
                <tr key={key} className="border-t" style={{ borderColor: HAIR }}>
                  <td className="py-1.5 pr-3">{LABELS[key] ?? key}</td>
                  <td className="mono py-1.5 pr-3">{String(result.expected[key])}</td>
                  <td className="mono py-1.5 font-bold" style={{ color: result.actual[key] === result.expected[key] ? OK : BAD }}>{String(result.actual[key])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <button onClick={() => onRun(scenario.id)} disabled={disabled} className="mt-3 min-h-9 text-[13.5px] font-semibold underline underline-offset-4 disabled:opacity-50" style={{ color: SLATE }}>
        {result ? 'Run this one again' : 'Run only this one'}
      </button>
    </li>
  );
}

export default function ProofPage() {
  const [scenarios, setScenarios] = useState(null);
  const [results, setResults] = useState({});
  const [runningId, setRunningId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    listScenarios().then((data) => setScenarios(data.scenarios)).catch((failure) => setError(failure.message));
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
      // eslint-disable-next-line no-await-in-loop
      await run(scenario.id);
    }
  }

  const finished = Object.values(results);
  const passed = finished.filter((r) => r.pass).length;
  const allDone = scenarios && finished.length === scenarios.length && runningId === null;

  return (
    <div className="mx-auto max-w-[1000px] px-5 py-6 md:px-8 md:py-8">
      <h1 className="display m-0 text-[clamp(2.2rem,5vw,3.6rem)]">Does it really work?</h1>
      <p className="m-0 mt-2 max-w-[62ch] text-[17px] leading-[1.55]" style={{ color: SLATE }}>
        Anyone can say a system is reliable. This page proves it. It breaks things on purpose, six different ways, and then counts what actually happened.
      </p>

      <section className="stage mt-5 p-5 md:p-6" aria-label="How the check works">
        <h2 className="m-0 font-serif text-[24px] font-medium">What you are about to see</h2>
        <p className="m-0 mt-1 max-w-[70ch] text-[15.5px] leading-[1.55]" style={{ color: SLATE }}>
          Boomerang is built around three ideas. Each test below sets up a real problem, sends real payments through the real service, and then checks the promise by counting.
        </p>

        <ul className="m-0 mt-4 grid list-none gap-3 p-0 md:grid-cols-3">
          {[
            ['One payment, one charge', 'Even when a reply is lost and the payment is sent again, the customer is charged once.', 'Tests 1, 2 and 4'],
            ['It knows when to stop', 'A final "no" is not retried, and a cancelled payment is not sent again.', 'Tests 3 and 6'],
            ['The danger is real', 'Without an ID check, a lost reply really does cause a double charge. Test 5 shows it, so you know the tests can see the problem.', 'Test 5'],
          ].map(([title, text, where]) => (
            <li key={title} className="border p-4" style={{ borderColor: HAIR }}>
              <p className="m-0 text-[16px] font-bold">{title}</p>
              <p className="m-0 mt-1 text-[14px] leading-[1.5]" style={{ color: SLATE }}>{text}</p>
              <p className="m-0 mt-2 text-[13px] font-bold" style={{ color: TEAL }}>{where}</p>
            </li>
          ))}
        </ul>

        <ol className="m-0 mt-5 grid list-none gap-3 p-0 text-[14.5px] sm:grid-cols-4">
          {['A fresh receiver is created, so nothing carries over.', 'Real payments are sent through Boomerang.', 'Boomerang delivers and retries, just as it would live.', 'We count what the receiver stored and compare it with what should happen.'].map((text, i) => (
            <li key={text} className="flex gap-2.5">
              <b className="grid h-6 w-6 shrink-0 place-items-center text-[13px] text-white" style={{ background: TEAL }}>{i + 1}</b>
              <span className="leading-snug">{text}</span>
            </li>
          ))}
        </ol>

        <p className="m-0 mt-5 border-l-4 px-4 py-2 text-[14.5px] leading-snug" style={{ borderColor: TEAL, background: '#f1f9f8' }}>
          <strong>How to read the result.</strong> Every test ends with a small table. <em>Expected</em> is what should happen. <em>Found</em> is what was really counted. When they match, the number turns green and the test passes.
        </p>
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button onClick={runAll} disabled={!scenarios || runningId !== null} className="lift min-h-12 px-7 text-[16px] font-bold text-white disabled:opacity-50" style={{ background: TEAL }}>
          {runningId ? 'Running…' : finished.length > 0 ? 'Run all six again' : 'Run all six tests'}
        </button>
        {!runningId && finished.length === 0 && <span className="text-[14px]" style={{ color: SLATE }}>Or run any single test from its card below.</span>}
        {!runningId && finished.length > 0 && (
          <span className="text-[16px] font-bold" style={{ color: passed === finished.length ? OK : BAD }}>{passed} of {finished.length} did what they should</span>
        )}
      </div>

      {scenarios && (
        <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0" aria-label="Progress">
          {scenarios.map((scenario, i) => {
            const result = results[scenario.id];
            const running = runningId === scenario.id;
            const color = running ? TEAL : !result ? '#9aa6ad' : result.pass ? OK : BAD;
            return (
              <li key={scenario.id} className="flex items-center gap-1.5 border px-2.5 py-1 text-[13px] font-bold" style={{ borderColor: color, color }}>
                {i + 1}
                <span>{running ? 'running' : !result ? 'waiting' : result.pass ? 'passed' : 'failed'}</span>
              </li>
            );
          })}
        </ul>
      )}

      {allDone && (
        <p role="status" className="m-0 mt-4 border-l-4 px-4 py-3 text-[16px] leading-snug" style={{ borderColor: passed === finished.length ? OK : BAD, background: passed === finished.length ? '#eef8f1' : '#fdeceb' }}>
          {passed === finished.length
            ? 'All six held. One payment meant one charge, a final "no" was not retried, a cancel really cancelled, and the double charge appeared only where there was no ID check.'
            : 'Something did not match. Open the failed card to see what was expected and what was found.'}
        </p>
      )}

      {error && <p role="alert" className="m-0 mt-4 border-l-4 px-4 py-2 text-[14px]" style={{ borderColor: BAD, background: '#fdeceb', color: BAD }}>{error}</p>}

      <ul className="m-0 mt-5 grid list-none gap-4 p-0">
        {(scenarios ?? []).map((scenario, i) => (
          <ScenarioCard key={scenario.id} number={i + 1} scenario={scenario} result={results[scenario.id]} running={runningId === scenario.id} onRun={run} disabled={runningId !== null} />
        ))}
      </ul>
    </div>
  );
}
