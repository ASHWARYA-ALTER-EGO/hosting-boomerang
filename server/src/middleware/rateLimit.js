import { rateLimit } from 'express-rate-limit';

/** Writes are rate limited; reads are left alone so polling still works. */
export const writeLimiter = rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  // The storm buttons fire 50 requests at once on purpose, so the ceiling is
  // high enough to allow a demo but low enough to stop sustained abuse.
  message: {
    error: { code: 'RATE_LIMITED', message: 'Too many requests, slow down', details: null },
  },
});
