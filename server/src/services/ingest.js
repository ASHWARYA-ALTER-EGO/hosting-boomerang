import { Event } from '../models/Event.js';
import { getEventType } from '../config/eventTypes.js';
import { AppError } from '../middleware/errors.js';

/**
 * Stores an event once, however many times it is sent.
 *
 * The unique index on eventId is the single source of truth. Two requests can
 * both find nothing and both try to insert; exactly one wins and the loser
 * gets duplicate key error 11000, which we treat as "already stored".
 * Checking first and then inserting would leave a gap between the two.
 */
export async function ingestEvent({ eventId, type, payload }) {
  const eventType = getEventType(type);
  if (!eventType) {
    throw new AppError('UNKNOWN_EVENT_TYPE', `Unknown event type: ${type}`, 400);
  }

  const parsed = eventType.schema.safeParse(payload);
  if (!parsed.success) {
    throw new AppError('INVALID_PAYLOAD', 'Payload does not match this event type', 400, {
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  try {
    const created = await Event.create({ eventId, type, payload: parsed.data });
    return { event: created, isDuplicate: false };
  } catch (error) {
    if (error?.code !== 11000) throw error;

    // Already stored. Count the repeat and hand back the original.
    const existing = await Event.findOneAndUpdate(
      { eventId, hookToken: null },
      { $inc: { duplicateCount: 1 } },
      { returnDocument: 'after' },
    );
    return { event: existing, isDuplicate: true };
  }
}
