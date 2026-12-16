import mongoose from 'mongoose';
import { eventTypeNames } from '../config/eventTypes.js';

export const EVENT_STATUSES = ['pending', 'delivering', 'delivered', 'failed'];

const eventSchema = new mongoose.Schema(
  {
    // Supplied by the sender. The unique index is what makes ingest idempotent.
    eventId: { type: String, required: true, unique: true, index: true },
    type: { type: String, required: true, enum: eventTypeNames },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },

    status: { type: String, required: true, enum: EVENT_STATUSES, default: 'pending' },
    attemptCount: { type: Number, required: true, default: 0 },
    nextAttemptAt: { type: Date, required: true, default: () => new Date() },

    // Lease fields. Only the worker holding leaseToken may write the result.
    leaseUntil: { type: Date, default: null },
    leaseToken: { type: String, default: null },

    // How many times this eventId was sent again after the first time.
    duplicateCount: { type: Number, required: true, default: 0 },

    lastError: { type: String, default: null },
  },
  { timestamps: true },
);

// The worker's only query: due events, oldest first.
eventSchema.index({ status: 1, nextAttemptAt: 1 });

export const Event = mongoose.model('Event', eventSchema);
