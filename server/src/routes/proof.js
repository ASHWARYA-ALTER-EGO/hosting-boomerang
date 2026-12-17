import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { describeScenarios, runScenario } from '../services/proof.js';

export const proofRouter = Router();

// Each scenario holds a worker slot for a few seconds, so it is limited more
// tightly than ordinary writes.
const proofLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many proof runs, slow down', details: null } },
});

proofRouter.get('/', (req, res) => {
  res.json({ data: { scenarios: describeScenarios() } });
});

proofRouter.post('/:id', proofLimiter, async (req, res, next) => {
  try {
    res.json({ data: { result: await runScenario(req.params.id) } });
  } catch (error) {
    next(error);
  }
});
