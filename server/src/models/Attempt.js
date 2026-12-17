import mongoose from 'mongoose';

const attemptSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true },
    hookToken: { type: String, default: null },
    number: { type: Number, required: true },
    trigger: { type: String, required: true, enum: ['auto', 'manual'], default: 'auto' },
    startedAt: { type: Date, required: true },
    durationMs: { type: Number, required: true },
    httpStatus: { type: Number, default: null },
    error: { type: String, default: null },
    outcome: { type: String, required: true, enum: ['delivered', 'retrying', 'failed'] },

    // What was actually sent and what came back, for the inspector. The
    // signature is a one way hash, so keeping it exposes nothing.
    destination: { type: String, default: null },
    requestHeaders: { type: mongoose.Schema.Types.Mixed, default: null },
    responseSnippet: { type: String, default: null },
  },
  { timestamps: true },
);

attemptSchema.index({ hookToken: 1, eventId: 1, number: 1 });

export const Attempt = mongoose.model('Attempt', attemptSchema);
