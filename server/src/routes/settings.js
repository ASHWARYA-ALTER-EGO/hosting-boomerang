import { Router } from 'express';

import { validate } from '../middleware/validate.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import {
  getSettingsHandler,
  patchSettingsHandler,
  patchSettingsSchema,
} from '../controllers/settings.js';

export const settingsRouter = Router();

settingsRouter.get('/', getSettingsHandler);
settingsRouter.patch('/', writeLimiter, validate(patchSettingsSchema), patchSettingsHandler);
