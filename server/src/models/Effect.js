import mongoose from 'mongoose';
import { eventTypeNames } from '../config/eventTypes.js';

/**
 * A real-world action the receiver performed: money charged, parcel shipped.
 * dedupeKey carries the protection. When protection is off the field is
 * omitted entirely, never set to null, so the sparse index ignores the row
 * and a second identical delivery is allowed to create a second effect.
 */
const effectSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, index: true },
    type: { type: String, required: true, enum: eventTypeNames },
    quantity: { type: Number, required: true },
    dedupeKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true },
);

export const Effect = mongoose.model('Effect', effectSchema);
