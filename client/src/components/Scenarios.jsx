const SCENARIOS = [
  ['Healthy', 'Mode healthy, send ₹500.', 'Delivered in one attempt, ₹500 charged.'],
  ['Offline then recover', 'Mode offline, send, then switch to healthy within 20s.', 'Retries appear, then delivered.'],
  ['Offline throughout', 'Mode offline, send, wait for 5 attempts.', 'Failed. Switch to healthy and press Replay to deliver.'],
  ['Rejects', 'Mode rejects, send.', 'One attempt, failed, no retry, nothing charged.'],
  ['Slow', 'Mode slow, send.', 'Timeout recorded, then retried.'],
  ['Reply lost, protection ON', 'Mode reply_lost, protection on, send.', 'Two attempts, one charge.'],
  ['Reply lost, protection OFF', 'Mode reply_lost, protection off, send.', 'Two charges, shown as a duplicate.'],
  ['Same id twice', 'Send, then send again with the same event id.', 'One event, duplicate count 1.'],
  ['Storm', 'Press the storm buttons.', '50 ingests give one event; 50 receiver calls with protection on give one payment.'],
  ['Bad input', 'Set amountPaise to -500 and send.', 'Clear error, nothing saved.'],
];

export default function Scenarios() {
  return (
    <details className="border-t pt-4" style={{ borderColor: '#e6e2d9' }}>
      <summary className="cursor-pointer text-[15px] font-semibold uppercase tracking-wide">Try these scenarios</summary>
      <ol className="mt-3 grid gap-2 text-[14px] md:grid-cols-2">
        {SCENARIOS.map(([name, steps, expected]) => (
          <li key={name}>
            <strong>{name}.</strong> {steps}{' '}
            <span style={{ color: '#75818a' }}>Expected: {expected}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
