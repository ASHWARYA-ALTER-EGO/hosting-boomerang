import { Event } from '../models/Event.js';
import { Attempt } from '../models/Attempt.js';
import { AppError } from '../middleware/errors.js';

export async function listEvents({ status, page = 1, limit = 20 }) {
  const filter = status ? { status } : {};
  const skip = (page - 1) * limit;

  const [events, total] = await Promise.all([
    Event.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Event.countDocuments(filter),
  ]);

  return { events, page, limit, total, totalPages: Math.ceil(total / limit) };
}

export async function getEventWithAttempts(eventId) {
  const event = await Event.findOne({ eventId }).lean();
  if (!event) {
    throw new AppError('EVENT_NOT_FOUND', `No event with id ${eventId}`, 404);
  }

  const attempts = await Attempt.find({ eventId }).sort({ number: 1 }).lean();
  return { ...event, attempts };
}

/**
 * Queues a finished event for another round.
 * Attempt numbering restarts, but past attempts stay in the collection so the
 * timeline keeps the full history.
 */
export async function replayEvent(eventId) {
  const event = await Event.findOne({ eventId });
  if (!event) {
    throw new AppError('EVENT_NOT_FOUND', `No event with id ${eventId}`, 404);
  }
  if (event.status === 'delivering') {
    throw new AppError('EVENT_DELIVERING', 'This event is being delivered right now', 409);
  }

  event.status = 'pending';
  event.attemptCount = 0;
  event.nextAttemptAt = new Date();
  event.leaseUntil = null;
  event.leaseToken = null;
  event.lastError = null;
  await event.save();

  return event;
}
