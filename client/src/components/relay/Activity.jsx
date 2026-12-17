import { useCallback } from 'react';

import Card from './Card.jsx';
import { usePolling } from '../../hooks/usePolling.js';
import { listHits, getLedger } from '../../api/relay.js';
import { INK, SLATE, RULE, OK, BAD, AMBER } from '../../theme.js';

const rupees = (paise) => `₹${((paise ?? 0) / 100).toLocaleString('en-IN')}`;

const WHAT_HAPPENED = {
  applied: ['Took the payment', OK],
  duplicate_blocked: ['Saw the ID again and ignored it', SLATE],
  refused: ['Was switched off', BAD],
  rejected: ['Refused it', BAD],
  late: ['Answered too late', AMBER],
};

function Verdict({ ledger }) {
  if (!ledger?.hasAmounts) return null;
  const twice = ledger.duplicates > 0;

  return (
    <div className="mb-4 rounded-[8px] p-4" style={{ background: twice ? '#fdeceb' : '#e8f5ec' }}>
      <p className="m-0 text-[17px] font-bold" style={{ color: twice ? BAD : OK }}>
        {twice ? 'A customer was charged twice.' : 'Every payment was taken once.'}
      </p>
      <p className="figure m-0 mt-1 text-[14px]" style={{ color: INK }}>
        Expected {rupees(ledger.expectedPaise)}. Actually charged {rupees(ledger.actualPaise)}.
      </p>
    </div>
  );
}

/**
 * What the receiver really did, from the requests the test receiver stored.
 * Only the built-in receiver can show this. For a visitor's own server, only
 * that server knows what it did, and the card says so.
 */
export default function Activity({ token, builtIn, refreshKey }) {
  const fetchHits = useCallback(() => listHits(token), [token]);
  const fetchLedger = useCallback(() => getLedger(token), [token]);
  const hits = usePolling(fetchHits, 1000, [refreshKey]);
  const ledger = usePolling(fetchLedger, 1000, [refreshKey]);

  if (!builtIn) {
    return (
      <Card title="What your server did">
        <p className="m-0 text-[14.5px] leading-[1.55]" style={{ color: SLATE }}>
          Only your server knows. Look at its logs for the <span className="mono">Idempotency-Key</span> header: the same value arriving twice means a retry, and your server should act on it once.
        </p>
      </Card>
    );
  }

  const rows = hits.data?.hits ?? [];

  return (
    <Card title="What the test receiver did">
      <Verdict ledger={ledger.data?.ledger} />
      {rows.length === 0 ? (
        <p className="m-0 text-[14.5px]" style={{ color: SLATE }}>Nothing has reached it yet. Send a payment.</p>
      ) : (
        <ul className="m-0 max-h-72 list-none overflow-y-auto p-0">
          {rows.map((hit) => {
            const [text, color] = WHAT_HAPPENED[hit.outcome] ?? [hit.outcome, SLATE];
            return (
              <li key={hit._id} className="flex flex-wrap items-baseline gap-x-3 border-t py-2 text-[14px]" style={{ borderColor: RULE }}>
                <span className="mono font-bold">{hit.eventId ?? 'unknown'}</span>
                <span style={{ color: SLATE }}>try {hit.attempt ?? '?'}</span>
                <span className="font-semibold" style={{ color }}>{text}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
