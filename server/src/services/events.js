import { Event } from '../models/Event.js';
import { Attempt } from '../models/Attempt.js';
import { AppError } from '../middleware/errors.js';

export async function listEvents({ status, page = 1, limit = 20 }) {
  // The built-in demo only. Relay events belong to a visitor's hook.
  const filter = status ? { hookToken: null, status } : { hookToken: null };
  const skip = (page - 1) * limit;

  const [events, total] = await Promise.all([
    Event.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Event.countDocuments(filter),
  ]);

  return { events, page, limit, total, totalPages: Math.ceil(total / limit) };
}

export async function getEventWithAttempts(eventId) {
  const event = await Event.findOne({ eventId, hookToken: null }).lean();
  if (!event) {
    throw new AppError('EVENT_NOT_FOUND', `No event with id ${eventId}`, 404);
  }

  const attempts = await Attempt.find({ eventId, hookToken: null }).sort({ number: 1 }).lean();
  return { ...event, attempts };
}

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
