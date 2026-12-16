/**
 * Turns one event plus its real attempts into everything the map draws.
 *
 * Pure: same input, same output, no clock reads beyond the `now` argument and
 * no API calls. Components render what this returns and decide nothing
 * themselves, so what you see on the map can always be traced to stored data.
 */

export const STATIONS = {
  sender: { id: 'sender', label: 'Sender', x: 90, y: 100 },
  boomerang: { id: 'boomerang', label: 'Boomerang', x: 400, y: 100 },
  receiver: { id: 'receiver', label: 'Receiver', x: 710, y: 100 },
};

const DETOUR_Y = 190;
const DETOUR_START_X = 440;
const DETOUR_GAP = 60;

/** Where the train sits for a given status. */
function markerFor(status, lastOutcome) {
  if (status === 'delivered') return { at: 'receiver', x: STATIONS.receiver.x, y: 100 };
  if (status === 'delivering') return { at: 'in-transit', x: 555, y: 100 };
  if (status === 'failed') return { at: 'depot', x: STATIONS.boomerang.x, y: DETOUR_Y + 50 };
  // Pending with attempts behind it is waiting on the detour, not at the start.
  if (lastOutcome === 'retrying') return { at: 'detour', x: STATIONS.boomerang.x, y: DETOUR_Y };
  return { at: 'sender', x: STATIONS.sender.x, y: 100 };
}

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
  return attempt.error ? 'Retrying after no reply' : 'Retrying';
}

export function buildRoute(event, attempts = [], settings = {}, now = Date.now()) {
  if (!event) {
    return { empty: true, stations: Object.values(STATIONS), segments: [], stops: [], marker: null };
  }

  const ordered = [...attempts].sort((a, b) => a.number - b.number);
  const last = ordered[ordered.length - 1] ?? null;

  // One stop per attempt that really happened. Never one for a future attempt.
  const stops = ordered.map((attempt, index) => ({
    id: attempt._id ?? `${event.eventId}-${attempt.number}`,
    number: attempt.number,
    x: DETOUR_START_X + index * DETOUR_GAP,
    y: DETOUR_Y,
    outcome: attempt.outcome,
    httpStatus: attempt.httpStatus,
    error: attempt.error,
    durationMs: attempt.durationMs,
    startedAt: attempt.startedAt,
    trigger: attempt.trigger,
    label: describeAttempt(attempt),
    ghost: false,
  }));

  // The next attempt is shown as a dashed ghost with a countdown, never as a
  // real stop, because it has not happened.
  let ghostStop = null;
  if (event.status === 'pending' && ordered.length > 0 && event.nextAttemptAt) {
    const dueAt = new Date(event.nextAttemptAt).getTime();
    ghostStop = {
      id: `${event.eventId}-ghost-${ordered.length + 1}`,
      number: ordered.length + 1,
      x: DETOUR_START_X + ordered.length * DETOUR_GAP,
      y: DETOUR_Y,
      ghost: true,
      dueAt,
      secondsRemaining: Math.max(0, Math.ceil((dueAt - now) / 1000)),
      label: 'Next attempt',
    };
  }

  const toReceiver = segmentState(settings.receiverMode, event.status);

  return {
    empty: false,
    eventId: event.eventId,
    status: event.status,
    stations: Object.values(STATIONS),
    segments: [
      { id: 'sender-boomerang', from: 'sender', to: 'boomerang', state: 'open' },
      { id: 'boomerang-receiver', from: 'boomerang', to: 'receiver', state: toReceiver },
    ],
    stops,
    ghostStop,
    marker: markerFor(event.status, last?.outcome),
    // The gate turns a second train away only while protection is on.
    gate: { open: settings.protection !== true, label: settings.protection ? 'Checking ids' : 'Open' },
    attemptCount: ordered.length,
    canReplay: event.status === 'failed',
  };
}

/** One plain sentence describing the latest real thing that happened. */
export function announce(route, event, attempts = []) {
  if (!route || route.empty) return 'No journey selected.';

  const last = [...attempts].sort((a, b) => a.number - b.number).pop();

  switch (event.status) {
    case 'delivered':
      return `Event ${event.eventId} was delivered after ${route.attemptCount} attempt${
        route.attemptCount === 1 ? '' : 's'
      }.`;
    case 'failed':
      return `Event ${event.eventId} failed after ${route.attemptCount} attempt${
        route.attemptCount === 1 ? '' : 's'
      }${last?.httpStatus ? `, last answer ${last.httpStatus}` : ''}. It is waiting in the depot.`;
    case 'delivering':
      return `Event ${event.eventId} is being delivered now, attempt ${route.attemptCount + 1}.`;
    default:
      return route.attemptCount === 0
        ? `Event ${event.eventId} is queued and has not been tried yet.`
        : `Event ${event.eventId} is waiting to retry after ${route.attemptCount} attempt${
            route.attemptCount === 1 ? '' : 's'
          }.`;
  }
}
