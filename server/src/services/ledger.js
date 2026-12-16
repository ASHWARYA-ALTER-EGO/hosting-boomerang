import { Effect } from '../models/Effect.js';
import { eventTypes } from '../config/eventTypes.js';

/**
 * Compares what should have happened with what did happen, per type.
 *
 * expected: one quantity for each unique eventId that produced an effect.
 * actual:   the sum of every effect row.
 * Any gap between them is work done more than once.
 *
 * Types are never added together: ₹50,000 and 1 parcel share no unit.
 */
export async function buildLedger() {
  const rows = await Effect.aggregate([
    {
      $group: {
        _id: { type: '$type', eventId: '$eventId' },
        actual: { $sum: '$quantity' },
        // Every effect for one eventId has the same quantity, so any one of
        // them is what a single correct delivery would have produced.
        expected: { $first: '$quantity' },
        count: { $sum: 1 },
      },
    },
    {
      $group: {
        _id: '$_id.type',
        actual: { $sum: '$actual' },
        expected: { $sum: '$expected' },
        duplicates: { $sum: { $subtract: ['$count', 1] } },
        eventCount: { $sum: 1 },
        // Every effect row the receiver stored, duplicates included.
        effects: { $sum: '$count' },
      },
    },
  ]);

  const byType = new Map(rows.map((row) => [row._id, row]));

  return Object.keys(eventTypes).map((type) => {
    const row = byType.get(type);
    const expected = row?.expected ?? 0;
    const actual = row?.actual ?? 0;

    return {
      type,
      expected,
      actual,
      duplicates: row?.duplicates ?? 0,
      eventCount: row?.eventCount ?? 0,
      effects: row?.effects ?? 0,
      expectedLabel: eventTypes[type].describe(expected),
      actualLabel: eventTypes[type].describe(actual),
      inSync: expected === actual,
    };
  });
}

/** One line per real effect, newest first, for the fare receipt. */
export async function listReceipts(limit = 50) {
  const effects = await Effect.find({}).sort({ createdAt: -1 }).limit(limit).lean();

  return effects.map((effect) => ({
    eventId: effect.eventId,
    type: effect.type,
    quantity: effect.quantity,
    label: eventTypes[effect.type].describe(effect.quantity),
    protectedByDedupeKey: Boolean(effect.dedupeKey),
    at: effect.createdAt,
  }));
}
