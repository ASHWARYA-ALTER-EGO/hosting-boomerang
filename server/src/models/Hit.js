import mongoose from 'mongoose';

export const HIT_OUTCOMES = ['applied', 'duplicate_blocked', 'refused', 'rejected', 'late'];

/** One request that reached the built-in catcher, and what the catcher did. */
const hitSchema = new mongoose.Schema(
  {
    hookToken: { type: String, required: true, index: true },
    eventId: { type: String, default: null },
    attempt: { type: Number, default: null },

    mode: { type: String, required: true },
    idempotent: { type: Boolean, required: true },
    outcome: { type: String, required: true, enum: HIT_OUTCOMES },
    // What the catcher answered. null when it deliberately never replied.
    status: { type: Number, default: null },

    // Whether the signature on the request checked out.
    signatureValid: { type: Boolean, default: false },
    body: { type: String, default: null },
    // Money, when the payload carries amountPaise. Otherwise each applied hit
    // simply counts as one effect.
    amountPaise: { type: Number, default: null },

    dedupeKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true },
);

export const Hit = mongoose.model('Hit', hitSchema);
