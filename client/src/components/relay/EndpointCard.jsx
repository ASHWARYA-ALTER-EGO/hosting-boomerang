import { useState } from 'react';

import Card from './Card.jsx';
import CopyBlock from './CopyBlock.jsx';
import { apiOrigin } from '../../api/client.js';
import { INK, SLATE, BAD } from '../../theme.js';

function curlFor(hook) {
  return [
    `curl -X POST ${apiOrigin()}${hook.ingestPath} \\`,
    '  -H "Content-Type: application/json" \\',
    '  -H "Idempotency-Key: order-1001" \\',
    `  -d '{"orderId":"ORD-1001","amountPaise":50000}'`,
  ].join('\n');
}

/**
 * Where a visitor's own systems send events. Everything needed to use it
 * without this page is here: the URL, a command that works, and the secret
 * that signs what comes out.
 */
export default function EndpointCard({ hook, onStartOver }) {
  const [showSecret, setShowSecret] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(null);

  async function startOver() {
    setFailed(null);
    try {
      await onStartOver();
      setConfirming(false);
    } catch (error) {
      setFailed(error.message);
    }
  }

  return (
    <Card title="Your endpoint" aside={<span className="text-[12.5px]" style={{ color: SLATE }}>private to this browser, kept 24 hours after last use</span>}>
      <p className="m-0 mb-2 text-[13.5px]" style={{ color: SLATE }}>
        POST any JSON here. It is stored once per <span className="mono">Idempotency-Key</span>, then delivered with retries.
      </p>
      <CopyBlock text={`${apiOrigin()}${hook.ingestPath}`} label="Copy the endpoint URL" wrap />

      <p className="m-0 mb-2 mt-4 text-[13.5px]" style={{ color: SLATE }}>
        Or from a terminal. Run it twice and the second answer says <span className="mono">duplicate: true</span>.
      </p>
      <CopyBlock text={curlFor(hook)} label="Copy the curl command" />

      <p className="m-0 mb-2 mt-4 text-[13.5px]" style={{ color: SLATE }}>
        Signing secret. Every delivery carries an HMAC of the body in <span className="mono">X-Boomerang-Signature</span>, so
        your server can check it really came from here.
      </p>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <CopyBlock text={showSecret ? hook.secret : `${hook.secret.slice(0, 6)}${'•'.repeat(24)}`} label="Copy the signing secret" wrap />
        </div>
        <button
          onClick={() => setShowSecret((v) => !v)}
          className="min-h-11 shrink-0 rounded-[6px] border px-3 text-[13px] font-semibold"
          style={{ borderColor: '#d8dad5', color: INK }}
        >
          {showSecret ? 'Hide' : 'Show'}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px]">
        {confirming ? (
          <>
            <span style={{ color: SLATE }}>This drops everything on the current endpoint.</span>
            <button onClick={startOver} className="min-h-11 rounded-[6px] px-4 font-semibold" style={{ background: BAD, color: '#fff' }}>
              Yes, start over
            </button>
            <button onClick={() => setConfirming(false)} className="min-h-11 px-3 font-semibold" style={{ color: SLATE }}>
              Keep it
            </button>
          </>
        ) : (
          <button onClick={() => setConfirming(true)} className="min-h-11 font-semibold underline underline-offset-4" style={{ color: SLATE }}>
            New endpoint
          </button>
        )}
        {failed && (
          <span role="alert" style={{ color: BAD }}>
            {failed}
          </span>
        )}
      </div>
    </Card>
  );
}
