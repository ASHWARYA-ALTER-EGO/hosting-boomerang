import { claimDueEvent, deliverEvent } from '../services/delivery.js';

/**
 * Polls for due events and delivers them, one at a time.
 *
 * Deliberately sequential: the demo is about correctness under retries, not
 * throughput, and one event at a time keeps the dashboard easy to follow.
 */
export function createWorker({ receiverUrl, secret, config, intervalMs = 500 }) {
  let timer = null;
  let running = false;
  let stopped = false;

  async function tick() {
    if (running || stopped) return;
    running = true;

    try {
      // Drain everything that is due before sleeping again.
      for (;;) {
        const event = await claimDueEvent({ leaseMs: config.leaseMs });
        if (!event) break;

        await deliverEvent({ event, receiverUrl, secret, config });
        if (stopped) break;
      }
    } catch (error) {
      console.error('Worker tick failed:', error.message);
    } finally {
      running = false;
    }
  }

  return {
    start() {
      stopped = false;
      timer = setInterval(tick, intervalMs);
      return this;
    },
    async stop() {
      stopped = true;
      if (timer) clearInterval(timer);
      // Let an in-flight delivery finish so it is not abandoned mid-write.
      while (running) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    },
    tick,
  };
}
