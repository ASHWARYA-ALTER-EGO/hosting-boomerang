/**
 * Turns one event plus its real attempts into everything the map draws.
 *
 * Pure: same input, same output, no clock reads beyond the `now` argument and
 * no API calls. Components render what this returns and decide nothing
 * themselves, so anything on the map can be traced back to stored data.
 */

/**
 * Two layouts, same data. Desktop runs the line left to right; below 768px it
 * runs top to bottom, because a wide map on a phone is unreadable.
 */
export const LAYOUTS = {
  horizontal: {
    viewBox: '0 0 1000 300',
    orientation: 'horizontal',
    sender: { x: 60, y: 110 },
    // Boomerang is a pill, not a dot: it is the thing that holds the event.
    relay: { x: 390, y: 110, width: 190, height: 44 },
    junction: { x: 760, y: 110 },
    receiver: { x: 920, y: 110 },
    detourY: 225,
    stopAt: (index, total) => {
      const first = 450;
      const last = 700;
      if (total <= 1) return { x: first, y: 225 };
      const step = Math.min(120, (last - first) / (total - 1));
      return { x: first + index * step, y: 225 };
    },
    depot: { x: 390, y: 225 },
  },
  vertical: {
    viewBox: '0 0 340 640',
    orientation: 'vertical',
    sender: { x: 70, y: 50 },
    relay: { x: 70, y: 210, width: 150, height: 40 },
    junction: { x: 70, y: 540 },
    receiver: { x: 70, y: 600 },
    detourY: 230,
    stopAt: (index) => ({ x: 215, y: 285 + index * 52 }),
    depot: { x: 180, y: 210 },
  },
};

/** The track to the receiver reflects what the receiver is actually doing. */
function segmentState(receiverMode, status) {
  if (status === 'delivered') return 'open';
  switch (receiverMode) {
    case 'offline':
      return 'closed';
    case 'slow':
      return 'slow';
    case 'rejects':
      return 'signal-stop';
    default:
      return 'open';
  }
}

function describeAttempt(attempt) {
  if (attempt.outcome === 'delivered') return 'Delivered';
  if (attempt.outcome === 'failed') {
    return attempt.httpStatus ? `Refused with ${attempt.httpStatus}` : 'Gave up';
  }
  if (attempt.httpStatus) return `Retrying after ${attempt.httpStatus}`;
  return 'Retrying after no reply';
}

/**
 * How long the event waited before this attempt, in whole seconds.
 *
 * Measured from the previous attempt's start, so it is observed rather than
 * recalculated from the backoff formula. The first attempt waited for nothing.
 */
function delayBefore(attempt, previous) {
  if (!previous) return null;
  const gap = new Date(attempt.startedAt) - new Date(previous.startedAt);
  return gap > 0 ? Math.round(gap / 1000) : 0;
}

export function buildRoute(event, attempts = [], settings = {}, options = {}) {
  const { now = Date.now(), orientation = 'horizontal' } = options;
  const layout = LAYOUTS[orientation] ?? LAYOUTS.horizontal;

  if (!event) {
    return { empty: true, layout, stops: [], ghostStop: null, marker: null };
  }

  const ordered = [...attempts].sort((a, b) => a.number - b.number);
  const last = ordered[ordered.length - 1] ?? null;

  // A retry stop exists only for an attempt that really happened. The final
  // attempt is not a detour stop: it is where the journey ended.
  const detourAttempts = ordered.filter((a) => a.outcome === 'retrying');

  const stops = detourAttempts.map((attempt, index) => ({
    id: attempt._id ?? `${event.eventId}-${attempt.number}`,
    number: attempt.number,
    ...layout.stopAt(index, detourAttempts.length + (event.status === 'pending' ? 1 : 0)),
    outcome: attempt.outcome,
    httpStatus: attempt.httpStatus,
    error: attempt.error,
    durationMs: attempt.durationMs,
    startedAt: attempt.startedAt,
    trigger: attempt.trigger,
    delaySeconds: delayBefore(attempt, ordered[ordered.indexOf(attempt) - 1]),
    label: describeAttempt(attempt),
    ghost: false,
  }));

  // The next attempt is a dashed ghost with a countdown, never a real stop,
  // because it has not happened yet.
  let ghostStop = null;
  if (event.status === 'pending' && ordered.length > 0 && event.nextAttemptAt) {
    const dueAt = new Date(event.nextAttemptAt).getTime();
    ghostStop = {
      id: `${event.eventId}-ghost-${ordered.length + 1}`,
      number: ordered.length + 1,
      ...layout.stopAt(detourAttempts.length, detourAttempts.length + 1),
      ghost: true,
      dueAt,
      secondsRemaining: Math.max(0, Math.ceil((dueAt - now) / 1000)),
      label: 'Next attempt',
    };
  }

  const toReceiver = segmentState(settings.receiverMode, event.status);
  const blocked = event.status === 'failed' || toReceiver === 'signal-stop';

  return {
    empty: false,
    layout,
    eventId: event.eventId,
    status: event.status,
    // The junction is where the line either reaches the receiver or stops.
    junction: {
      state: event.status === 'delivered' ? 'clear' : blocked ? 'stopped' : 'waiting',
    },
    track: { toReceiver },
    stops,
    ghostStop,
    // A duplicate was charged when protection was off and work happened twice.
    gate: {
      closed: settings.protection === true,
      label: settings.protection ? 'Checking ids' : 'Open',
    },
    marker: markerFor(event.status, last?.outcome, layout),
    attemptCount: ordered.length,
    retryCount: detourAttempts.length,
    canReplay: event.status === 'failed',
    lastAttempt: last,
  };
}

/** Where the train sits for a given status. */
function markerFor(status, lastOutcome, layout) {
  if (status === 'delivered') return { at: 'receiver', ...layout.receiver };
  if (status === 'delivering') return { at: 'in-transit', ...layout.junction };
  if (status === 'failed') return { at: 'depot', ...layout.depot };
  if (lastOutcome === 'retrying') return { at: 'detour', ...layout.stopAt(0, 1) };
  return { at: 'sender', ...layout.sender };
}

/** One plain sentence describing the latest real thing that happened. */
export function announce(route, event, attempts = []) {
  if (!route || route.empty) return 'No journey selected.';

  const last = [...attempts].sort((a, b) => a.number - b.number).pop();
  const plural = route.attemptCount === 1 ? '' : 's';

  switch (event.status) {
    case 'delivered':
      return `Event ${event.eventId} was delivered after ${route.attemptCount} attempt${plural}.`;
    case 'failed':
      return `Event ${event.eventId} failed after ${route.attemptCount} attempt${plural}${
        last?.httpStatus ? `, last answer ${last.httpStatus}` : ''
      }. It is waiting in the depot.`;
    case 'delivering':
      return `Event ${event.eventId} is being delivered now, attempt ${route.attemptCount + 1}.`;
    default:
      return route.attemptCount === 0
        ? `Event ${event.eventId} is queued and has not been tried yet.`
        : `Event ${event.eventId} is waiting to retry after ${route.attemptCount} attempt${plural}.`;
  }
}
