/**
 * How long to wait before attempt number `attempt` (1 is the first retry).
 *
 * Pure on purpose: randomness arrives as an argument, so a test can pin it
 * and assert exact numbers instead of ranges.
 *
 * Jitter spreads retries out. Without it, many events failing at the same
 * moment would all come back at the same moment and hit the receiver together.
 */
export function backoffDelayMs(attempt, config, random = Math.random) {
  const { baseMs, factor, maxMs } = config;

  const raw = baseMs * Math.pow(factor, attempt - 1);
  const capped = Math.min(raw, maxMs);

  // Full jitter: anywhere in [50%, 100%] of the capped delay.
  const jittered = capped * (0.5 + 0.5 * random());

  return Math.round(Math.min(jittered, maxMs));
}

export function nextAttemptDate(attempt, config, now = Date.now(), random = Math.random) {
  return new Date(now + backoffDelayMs(attempt, config, random));
}
