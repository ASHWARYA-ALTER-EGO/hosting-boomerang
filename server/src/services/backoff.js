/** How long to wait before attempt number `attempt` (1 is the first retry). */
export function backoffDelayMs(attempt, config, random = Math.random) {
  const { baseMs, factor, maxMs } = config;

  const raw = baseMs * Math.pow(factor, attempt - 1);
  const capped = Math.min(raw, maxMs);

  // Equal jitter: anywhere in [50%, 100%] of the capped delay.
  const jittered = capped * (0.5 + 0.5 * random());

  return Math.round(Math.min(jittered, maxMs));
}

export function nextAttemptDate(attempt, config, now = Date.now(), random = Math.random) {
  return new Date(now + backoffDelayMs(attempt, config, random));
}
