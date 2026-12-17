import { Event } from '../models/Event.js';
import { claimDueEvent, deliverEvent } from '../services/delivery.js';

/**
 * Polls for due events and delivers them, one at a time.
 *
 * Deliberately sequential: the demo is about correctness under retries, not
 * throughput, and one event at a time keeps the dashboard easy to follow.
 */
export function createWorker({ receiverUrl, secret, config, resolveTarget = null, intervalMs = 500 }) {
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

        // Relay events say where to go through their hook; the built-in demo
        // events have no hook and use the demo receiver.
        const target = event.hookToken && resolveTarget ? await resolveTarget(event) : undefined;

        if (event.hookToken && !target) {
          // The hook was deleted while this event waited. Nowhere to send it.
          await Event.updateOne(
            { _id: event._id, leaseToken: event.leaseToken },
            { $set: { status: 'failed', lastError: 'The endpoint no longer exists', leaseToken: null, leaseUntil: null } },
          );
        } else {
          await deliverEvent({ event, receiverUrl, secret, target, config });
        }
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
