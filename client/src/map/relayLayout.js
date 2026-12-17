/**
 * Everything the live map needs to decide, as plain functions.
 *
 * The map component only draws what these return. Where a packet sits, what an
 * attempt looked like, and which attempts deserve an animation are all derived
 * from stored events, so nothing on screen can drift from the data.
 */

export const LAYOUTS = {
  horizontal: {
    orientation: 'horizontal',
    viewBox: '0 0 960 380',
    sender: { x: 70, y: 140 },
    relay: { x: 400, y: 140, width: 230, height: 64 },
    gate: { x: 690, y: 140 },
    destination: { x: 880, y: 140 },
    // Where packets wait inside Boomerang before their first attempt.
    queue: (i) => ({ x: 322 + i * 24, y: 140 }),
    // Between Boomerang and the gate: an attempt in progress.
    flying: (i) => ({ x: 590 + i * 28, y: 140 }),
    // Below the line: waiting for the next retry.
    retry: (i) => ({ x: 322 + i * 26, y: 262 }),
    delivered: (i) => ({ x: 828 + (i % 4) * 26, y: 206 + Math.floor(i / 4) * 26 }),
    failed: (i) => ({ x: 640 + (i % 6) * 26, y: 326 }),
    cancelled: (i) => ({ x: 70 + (i % 6) * 26, y: 326 }),
    retryPath: 'M 400 172 L 400 262 L 690 262 L 690 160',
    labels: {
      relay: { x: 400, y: 98 },
      retry: { x: 322, y: 296 },
      delivered: { x: 828, y: 330 },
      failed: { x: 640, y: 358 },
      cancelled: { x: 70, y: 358 },
    },
  },
  vertical: {
    orientation: 'vertical',
    viewBox: '0 0 360 760',
    sender: { x: 180, y: 70 },
    relay: { x: 180, y: 190, width: 190, height: 64 },
    gate: { x: 180, y: 400 },
    destination: { x: 180, y: 510 },
    queue: (i) => ({ x: 122 + i * 24, y: 190 }),
    flying: (i) => ({ x: 180, y: 285 + i * 28 }),
    retry: (i) => ({ x: 322, y: 190 + i * 26 }),
    delivered: (i) => ({ x: 70 + (i % 5) * 26, y: 620 + Math.floor(i / 5) * 26 }),
    failed: (i) => ({ x: 236 + (i % 4) * 26, y: 690 }),
    cancelled: (i) => ({ x: 40 + (i % 4) * 26, y: 690 }),
    retryPath: 'M 275 190 L 322 190 L 322 400 L 200 400',
    labels: {
      relay: { x: 180, y: 148 },
      retry: { x: 350, y: 152, anchor: 'end' },
      delivered: { x: 70, y: 596 },
      failed: { x: 236, y: 724 },
      cancelled: { x: 40, y: 724 },
    },
  },
};

// How many packets one lane draws before the rest are summarised as "+n".
export const LANE_CAPACITY = { queue: 8, flying: 4, retry: 9, delivered: 12, failed: 6, cancelled: 6 };

/**
 * What a finished attempt looked like, in the terms the animation needs.
 *
 *   delivered     2xx: it reached the destination and was accepted
 *   rejected      4xx: it reached the destination and was refused for good
 *   server_error  5xx: it reached the destination, which failed
 *   no_reply      the destination may have done the work, but no answer came
 *   refused       nothing answered at all (connection refused, blocked)
 */
export function classifyAttempt(attempt) {
  if (!attempt) return null;
  const { httpStatus, error } = attempt;

  if (httpStatus !== null && httpStatus !== undefined) {
    if (httpStatus >= 200 && httpStatus < 300) return 'delivered';
    if (httpStatus >= 400 && httpStatus < 500) return 'rejected';
    return 'server_error';
  }

  // No status. A timeout or a dropped connection means "no answer", and the
  // work may or may not have happened. Anything else never got there.
  if (/timed out|socket hang up|ECONNRESET|aborted/i.test(error ?? '')) return 'no_reply';
  return 'refused';
}

/** Which lane an event belongs in, from nothing but its stored state. */
export function laneFor(event) {
  switch (event.status) {
    case 'delivering':
      return 'flying';
    case 'delivered':
      return 'delivered';
    case 'failed':
      return 'failed';
    case 'cancelled':
      return 'cancelled';
    // Waiting: either for its first attempt, or between retries.
    default:
      return event.attemptCount > 0 ? 'retry' : 'queue';
  }
}

/**
 * Where every packet sits. Oldest first within a lane, so the packet closest
 * to the front of a queue is the one that has waited longest. Beyond a lane's
 * capacity events are counted in `overflow` instead of drawn on top of each other.
 */
export function placePackets(events, layout) {
  const ordered = [...events].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const counts = {};
  const packets = [];
  const overflow = {};

  for (const event of ordered) {
    const lane = laneFor(event);
    const index = counts[lane] ?? 0;
    counts[lane] = index + 1;

    if (index >= LANE_CAPACITY[lane]) {
      overflow[lane] = (overflow[lane] ?? 0) + 1;
      continue;
    }
    packets.push({ eventId: event.eventId, lane, index, ...layout[lane](index) });
  }

  return { packets, overflow };
}

/**
 * Which events made a new attempt since the last look.
 *
 * `previous` maps eventId to the attempt count last seen. An event not in the
 * map is new, and counts as having had its attempts already: it slides in from
 * the sender instead of flying. An unchanged count means nothing happened.
 */
export function detectFlights(previous, events) {
  const flights = [];

  for (const event of events) {
    const before = previous.get(event.eventId);
    if (before === undefined || event.attemptCount <= before) continue;

    const kind = classifyAttempt(event.lastAttempt);
    if (kind) {
      flights.push({
        eventId: event.eventId,
        // Unique per attempt, so the same kind of outcome twice still replays.
        id: `${event.eventId}#${event.attemptCount}`,
        kind,
      });
    }
  }

  return flights;
}

/** The attempt counts to remember for next time. */
export function snapshotAttempts(events) {
  return new Map(events.map((event) => [event.eventId, event.attemptCount]));
}

/**
 * The path a packet takes for one attempt, as keyframes ending at `landing`.
 * A null first keyframe means "from wherever it is now".
 *
 * Only a delivery, a rejection and an unanswered request reach the
 * destination, so those are the only ones drawn arriving there.
 */
export function flightPath(kind, layout, landing) {
  const gate = layout.gate;
  const destination = layout.destination;
  const edge = layout.orientation === 'horizontal'
    ? { x: gate.x - 70, y: gate.y }
    : { x: gate.x, y: gate.y - 90 };

  let points;
  switch (kind) {
    case 'delivered':
    case 'rejected':
      points = [gate, { x: destination.x - (layout.orientation === 'horizontal' ? 34 : 0), y: destination.y - (layout.orientation === 'horizontal' ? 0 : 34) }, landing];
      break;
    case 'no_reply':
      // Gets there, then comes back with nothing to show for it.
      points = [gate, { x: destination.x - (layout.orientation === 'horizontal' ? 34 : 0), y: destination.y - (layout.orientation === 'horizontal' ? 0 : 34) }, gate, landing];
      break;
    default:
      // Never got through: reaches the gate, then is turned away.
      points = [gate, edge, landing];
  }

  return { x: [null, ...points.map((p) => p.x)], y: [null, ...points.map((p) => p.y)] };
}

/**
 * The state of the line to the destination, from what is actually known.
 *
 * With the built-in catcher the visitor chose how it behaves, so that is the
 * answer. With their own URL the only evidence is how the most recent attempt
 * ended, so that is used, and "unknown" is a fair answer before any attempt.
 */
export function trackState({ destinationUrl, catcherMode }, events) {
  if (!destinationUrl) {
    return { offline: 'closed', slow: 'slow', rejects: 'stop', reply_lost: 'lossy' }[catcherMode] ?? 'open';
  }

  const latest = [...events]
    .filter((event) => event.lastAttempt)
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))[0];
  if (!latest) return 'unknown';

  switch (classifyAttempt(latest.lastAttempt)) {
    case 'delivered':
      return 'open';
    case 'rejected':
      return 'stop';
    case 'no_reply':
      return 'lossy';
    default:
      return 'closed';
  }
}
