import { Router } from 'express';

import { runProof, getLastProofReport, isProofRunning } from '../services/proofRun.js';
import { writeLimiter } from '../middleware/rateLimit.js';

export const proofRouter = Router();

proofRouter.post('/run', writeLimiter, async (req, res, next) => {
  try {
    res.json({ data: { report: await runProof() } });
  } catch (error) {
    next(error);
  }
});

proofRouter.get('/', (req, res) => {
  res.json({ data: { report: getLastProofReport(), running: isProofRunning() } });
});
