import { Event } from '../models/Event.js';
import { AppError } from '../middleware/errors.js';

/** Queues a finished event for another round. */
export async function replayEvent(eventId, hookToken = null) {
  const event = await Event.findOne({ eventId, hookToken });
  if (!event) {
    throw new AppError('EVENT_NOT_FOUND', `No event with id ${eventId}`, 404);
  }
  if (event.status === 'delivering') {
    throw new AppError('EVENT_DELIVERING', 'This event is being delivered right now', 409);
  }

  event.status = 'pending';
  event.replayOffset = event.attemptCount;
  event.nextAttemptAt = new Date();
  event.leaseUntil = null;
  event.leaseToken = null;
  event.lastError = null;
  event.cancelRequested = false;
  event.cancelledAt = null;
  await event.save();

  return event;
}
