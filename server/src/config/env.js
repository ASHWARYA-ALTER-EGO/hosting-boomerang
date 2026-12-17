import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// Coerce because every process.env value arrives as a string.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  CLIENT_ORIGIN: z.string().min(1, 'CLIENT_ORIGIN is required'),
  RECEIVER_SECRET: z.string().min(8, 'RECEIVER_SECRET must be at least 8 characters'),

  // Local development only: lets the relay deliver to a server on this machine.
  // Refused in production, where it would let visitors reach private networks.
  ALLOW_PRIVATE_DESTINATIONS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),

  // Delivery timing. Defaults keep a fresh clone runnable without tuning.
  DELIVERY_TIMEOUT_MS: z.coerce.number().int().positive().default(3000),
  LEASE_MS: z.coerce.number().int().positive().default(10000),
  BACKOFF_BASE_MS: z.coerce.number().int().positive().default(1000),
  BACKOFF_FACTOR: z.coerce.number().positive().default(2),
  BACKOFF_MAX_MS: z.coerce.number().int().positive().default(30000),
  MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
});

function loadEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    // Fail loudly at startup rather than mid-request with a confusing error.
    console.error(`Invalid environment configuration:\n${problems}`);
    process.exit(1);
  }

  const env = result.data;

  if (env.NODE_ENV === 'production' && env.ALLOW_PRIVATE_DESTINATIONS) {
    console.error(
      'Invalid environment configuration:\n  - ALLOW_PRIVATE_DESTINATIONS must not be true in production',
    );
    process.exit(1);
  }

  // A lease shorter than the timeout would let a second worker claim an event
  // that is still being delivered, which is exactly the duplicate we prevent.
  if (env.LEASE_MS <= env.DELIVERY_TIMEOUT_MS) {
    console.error(
      `Invalid environment configuration:\n  - LEASE_MS (${env.LEASE_MS}) must be greater than DELIVERY_TIMEOUT_MS (${env.DELIVERY_TIMEOUT_MS})`,
    );
    process.exit(1);
  }

  return env;
}

export const env = loadEnv();
