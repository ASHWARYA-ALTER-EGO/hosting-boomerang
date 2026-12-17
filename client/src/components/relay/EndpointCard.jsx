import { useState } from 'react';

import CopyBlock from './CopyBlock.jsx';
import { apiOrigin } from '../../api/client.js';

/** Sending from the visitor's own code: an address and a command that works. */
export default function EndpointCard({ hook, onStartOver }) {
  const [showKey, setShowKey] = useState(false);
  const address = `${apiOrigin()}${hook.ingestPath}`;
  const command = `curl -X POST ${address} -H "Content-Type: application/json" -H "Idempotency-Key: order-1" -d '{"amount":500}'`;

  return (
    <section className="card p-5">
      <h2 className="m-0 text-[16px] font-bold">Send from your own code</h2>
      <p className="m-0 mt-1 text-[14px]" style={{ color: '#56636c' }}>
        Your private address. POST any JSON to it. Run the command twice to see a duplicate caught.
      </p>
      <div className="mt-3 flex flex-col gap-2">
        <CopyBlock text={command} label="Copy the command" wrap />
      </div>
      <p className="m-0 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]" style={{ color: '#56636c' }}>
        <button onClick={() => setShowKey((v) => !v)} className="min-h-9 font-semibold underline underline-offset-4">{showKey ? 'Hide signing key' : 'Signing key'}</button>
        <button onClick={onStartOver} className="min-h-9 font-semibold underline underline-offset-4">New address</button>
        {showKey && <span className="mono break-all">{hook.secret}</span>}
      </p>
    </section>
  );
}
