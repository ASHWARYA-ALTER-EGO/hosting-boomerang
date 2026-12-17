import mongoose from 'mongoose';
import { CATCHER_MODES } from '../config/relay.js';

/**
 * One visitor's private relay endpoint.
 *
 * There is no login. The token in the URL is the whole credential: long,
 * random and unguessable, so knowing it is what proves it is yours. Anything
 * that belongs to a hook is found by that token.
 */
const hookSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, unique: true },
    // Used to sign every delivery so a receiver can check it came from here.
    secret: { type: String, required: true },

    // Where events go. null means Boomerang's own catcher, which needs no
    // server. It is read at delivery time, so fixing a broken URL rescues the
    // events that were waiting on it.
    destinationUrl: { type: String, default: null },

    // How the built-in catcher behaves. Ignored when a real URL is set.
    catcherMode: { type: String, required: true, enum: CATCHER_MODES, default: 'healthy' },
    catcherIdempotent: { type: Boolean, required: true, default: true },

    // Touched on use. A hook idle for a day is deleted with everything it owns.
    lastUsedAt: { type: Date, required: true, default: () => new Date(), index: true },
  },
  { timestamps: true },
);

export const Hook = mongoose.model('Hook', hookSchema);
