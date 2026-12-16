import mongoose from 'mongoose';

const attemptSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, index: true },
    number: { type: Number, required: true },
    trigger: { type: String, required: true, enum: ['auto', 'manual'], default: 'auto' },
    startedAt: { type: Date, required: true },
    durationMs: { type: Number, required: true },
    httpStatus: { type: Number, default: null },
    error: { type: String, default: null },
    outcome: { type: String, required: true, enum: ['delivered', 'retrying', 'failed'] },
  },
  { timestamps: true },
);

export const Attempt = mongoose.model('Attempt', attemptSchema);
