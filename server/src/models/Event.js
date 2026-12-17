import mongoose from 'mongoose';
import { eventTypeNames } from '../config/eventTypes.js';
import { RELAY_TYPE } from '../config/relay.js';

export const EVENT_STATUSES = ['pending', 'delivering', 'delivered', 'failed', 'cancelled'];

const eventSchema = new mongoose.Schema(
  {
    // Supplied by the sender. Unique within a hook (see the index below), not
    // across the whole database, because two visitors can both send "evt_1".
    eventId: { type: String, required: true },
    // Which visitor's hook owns this event. null means the built-in demo.
    hookToken: { type: String, default: null },
    type: { type: String, required: true, enum: [...eventTypeNames, RELAY_TYPE] },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },

    status: { type: String, required: true, enum: EVENT_STATUSES, default: 'pending' },
    attemptCount: { type: Number, required: true, default: 0 },
    // attemptCount at the moment of the last replay. The retry cap is measured
    // from here so a replay gets a full allowance. It must be in the schema:
    // Mongoose silently drops fields it does not know, which once made this
    // offset vanish and every replay fail after a single attempt.
    replayOffset: { type: Number, required: true, default: 0 },
    nextAttemptAt: { type: Date, required: true, default: () => new Date() },

    // Lease fields. Only the worker holding leaseToken may write the result.
    leaseUntil: { type: Date, default: null },
    leaseToken: { type: String, default: null },

    // Set when someone cancels an event that is being delivered right now. The
    // attempt in flight cannot be recalled, so it finishes, and if it did not
    // succeed the event stops there instead of being retried.
    cancelRequested: { type: Boolean, required: true, default: false },
    cancelledAt: { type: Date, default: null },

    // How many times this eventId was sent again after the first time.
    duplicateCount: { type: Number, required: true, default: 0 },

    lastError: { type: String, default: null },
  },
  // minimize: false keeps an empty payload, {}. By default Mongoose strips empty
  // objects before saving, so a webhook with an empty body came back with no
  // payload at all and delivery crashed trying to send it.
  { timestamps: true, minimize: false },
);

// This index is what makes ingest idempotent, one hook at a time. Two requests
// with the same id cannot both insert; the loser gets duplicate key error 11000.
eventSchema.index({ hookToken: 1, eventId: 1 }, { unique: true });

// The worker's only query: due events, oldest first.
eventSchema.index({ status: 1, nextAttemptAt: 1 });

export const Event = mongoose.model('Event', eventSchema);
