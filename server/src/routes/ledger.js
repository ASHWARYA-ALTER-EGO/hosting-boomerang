import { Router } from 'express';

import { buildLedger, listReceipts } from '../services/ledger.js';

export const ledgerRouter = Router();

ledgerRouter.get('/', async (req, res, next) => {
  try {
    const [ledger, receipts] = await Promise.all([buildLedger(), listReceipts()]);
    res.json({ data: { ledger, receipts } });
  } catch (error) {
    next(error);
  }
});
