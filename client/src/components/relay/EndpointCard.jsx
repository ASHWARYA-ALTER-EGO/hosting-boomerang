import { useState } from 'react';

import CopyBlock from './CopyBlock.jsx';
import { apiOrigin } from '../../api/client.js';
import { SLATE } from '../../theme.js';

function curlFor(hook) {
  return [
    `curl -X POST ${apiOrigin()}${hook.ingestPath} \\`,
    '  -H "Content-Type: application/json" \\',
    '  -H "Idempotency-Key: order-1001" \\',
    `  -d '{"orderId":"ORD-1001","amountPaise":50000}'`,
  ].join('\n');
}

/**
 * For people who want to send from their own code. Tucked away because most
 * visitors will use the buttons, and the page makes sense without it.
 */
export default function EndpointCard({ hook, onStartOver }) {
  const [showSecret, setShowSecret] = useState(false);

  return (
    <details className="rounded-[8px] border px-5 py-4" style={{ borderColor: '#d8dad5', background: '#fbfcfb' }}>
      <summary className="cursor-pointer text-[16px] font-bold">Send from your own code</summary>

      <p className="m-0 mt-3 text-[14px]" style={{ color: SLATE }}>
        This is your private address. It stays yours in this browser for 24 hours after you last use it. POST any JSON to it. Run the command twice: the second answer says <span className="mono">duplicate: true</span>.
      </p>
      <div className="mt-2 flex flex-col gap-3">
        <CopyBlock text={`${apiOrigin()}${hook.ingestPath}`} label="Copy the address" wrap />
        <CopyBlock text={curlFor(hook)} label="Copy the command" />
      </div>

      <p className="m-0 mt-4 text-[14px]" style={{ color: SLATE }}>
        Optional: every delivery is signed so your server can check it came from Boomerang. The key for that:
      </p>
      <div className="mt-2 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <CopyBlock text={showSecret ? hook.secret : `${hook.secret.slice(0, 6)}${'•'.repeat(20)}`} label="Copy the signing key" wrap />
        </div>
        <button onClick={() => setShowSecret((v) => !v)} className="min-h-11 rounded-[6px] border px-3 text-[13px] font-semibold" style={{ borderColor: '#d8dad5' }}>
          {showSecret ? 'Hide' : 'Show'}
        </button>
      </div>

      <button onClick={onStartOver} className="mt-4 min-h-11 text-[13.5px] font-semibold underline underline-offset-4" style={{ color: SLATE }}>
        Start over with a new address
      </button>
    </details>
  );
}
