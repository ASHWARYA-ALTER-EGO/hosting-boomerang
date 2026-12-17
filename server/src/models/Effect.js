import mongoose from 'mongoose';
import { eventTypeNames } from '../config/eventTypes.js';

/** A real-world action the receiver performed: */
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
