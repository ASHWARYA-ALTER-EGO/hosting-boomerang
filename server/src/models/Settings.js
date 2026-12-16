import mongoose from 'mongoose';

export const RECEIVER_MODES = ['healthy', 'offline', 'slow', 'rejects', 'reply_lost'];

const settingsSchema = new mongoose.Schema(
  {
    // A fixed key keeps this collection to exactly one document.
    key: { type: String, required: true, unique: true, default: 'singleton' },
    receiverMode: { type: String, required: true, enum: RECEIVER_MODES, default: 'healthy' },
    protection: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
);

export const Settings = mongoose.model('Settings', settingsSchema);

/** Settings survive restarts, so read-or-create rather than hold in memory. */
export async function getSettings() {
  const existing = await Settings.findOne({ key: 'singleton' });
  if (existing) return existing;
  return Settings.create({ key: 'singleton' });
}
