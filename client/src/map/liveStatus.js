import { trackState } from './relayLayout.js';

const RECEIVER = {
  open: 'The receiver is working.',
  closed: 'The receiver is refusing connections.',
  slow: 'The receiver is too slow to answer.',
  stop: 'The receiver is rejecting every event.',
  lossy: 'The receiver does the work, but its replies are getting lost.',
  unknown: '',
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** One sentence that says what the map is showing right now. */
export function liveStatus(hook, events) {
  if (events.length === 0) return 'Nothing sent yet. Press "Send 1 payment" to start.';

  const count = (test) => events.filter(test).length;
  const retrying = count((e) => e.status === 'pending' && e.attemptCount > 0);
  const queued = count((e) => e.status === 'pending' && e.attemptCount === 0);
  const delivered = count((e) => e.status === 'delivered');
  const gaveUp = count((e) => e.status === 'failed');

  const parts = [];
  if (queued > 0) parts.push(`${plural(queued, 'payment')} waiting for a first try`);
  if (retrying > 0) parts.push(`${plural(retrying, 'payment')} waiting to retry`);
  if (delivered > 0) parts.push(`${delivered} delivered`);
  if (gaveUp > 0) parts.push(`${gaveUp} gave up`);

  const receiver = RECEIVER[trackState(hook, events)];
  return `${parts.join(', ')}. ${receiver}`.trim();
}
