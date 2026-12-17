import { useCallback } from 'react';

import Card from './Card.jsx';
import { usePolling } from '../../hooks/usePolling.js';
import { listHits, getLedger } from '../../api/relay.js';
import { INK, SLATE, RULE, OK, BAD, AMBER } from '../../theme.js';

const rupees = (paise) => `₹${((paise ?? 0) / 100).toLocaleString('en-IN')}`;

const OUTCOMES = {
  applied: ['Did the work', OK],
  duplicate_blocked: ['Recognised the id, refused', SLATE],
  refused: ['Refused (offline)', BAD],
  rejected: ['Rejected (400)', BAD],
  late: ['Answered too late', AMBER],
};

/**
 * The receiver's side of the story, from the rows the catcher stored. Only
 * meaningful with the built-in catcher: a visitor's own server keeps its own
 * records, and the page says so instead of showing an empty table.
 */
export default function Activity({ token, builtIn, refreshKey }) {
  const hitsFetch = useCallback(() => listHits(token), [token]);
  const ledgerFetch = useCallback(() => getLedger(token), [token]);
  const hits = usePolling(hitsFetch, 1000, [refreshKey]);
  const ledger = usePolling(ledgerFetch, 1000, [refreshKey]);

  if (!builtIn) {
    return (
      <Card title="What the receiver did">
        <p className="m-0 text-[14px] leading-[1.55]" style={{ color: SLATE }}>
          You are sending to your own server, so only it knows what it did. Check its logs against the
          <span className="mono"> Idempotency-Key </span>
          shown in the inspector: the same key arriving twice is a retry, and it should act once.
        </p>
      </Card>
    );
  }

  const rows = hits.data?.hits ?? [];
  const sums = ledger.data?.ledger;

  return (
    <Card title="What the receiver did" aside={<span className="text-[12.5px]" style={{ color: SLATE }}>every request the catcher received</span>}>
      {sums && sums.hasAmounts && (
        <div className="mb-4 grid grid-cols-3 gap-3">
          {[
            ['Should be charged', rupees(sums.expectedPaise), INK],
            ['Actually charged', rupees(sums.actualPaise), sums.inSync ? OK : BAD],
            ['Charged twice', String(sums.duplicates), sums.duplicates ? BAD : OK],
          ].map(([label, value, color]) => (
            <div key={label}>
              <p className="eyebrow m-0">{label}</p>
              <p className="figure m-0 mt-1 text-[22px] font-semibold" style={{ color }}>
                {value}
              </p>
            </div>
          ))}
        </div>
      )}

      {rows.length === 0 ? (
        <p className="m-0 text-[14px]" style={{ color: SLATE }}>
          Nothing has reached the catcher yet.
        </p>
      ) : (
        <ul className="m-0 max-h-72 list-none overflow-y-auto p-0">
          {rows.map((hit) => {
            const [text, color] = OUTCOMES[hit.outcome] ?? [hit.outcome, SLATE];
            return (
              <li key={hit._id} className="flex flex-wrap items-baseline gap-x-3 border-t py-2 text-[13px]" style={{ borderColor: RULE }}>
                <span className="mono font-bold">{hit.eventId ?? 'unknown'}</span>
                <span style={{ color: SLATE }}>attempt {hit.attempt ?? '?'}</span>
                <span className="font-semibold" style={{ color }}>
                  {text}
                </span>
                {hit.signatureValid === false && <span style={{ color: BAD }}>bad signature</span>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
