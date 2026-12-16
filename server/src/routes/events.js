import { Router } from 'express';

import { validate } from '../middleware/validate.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import {
  postEvent,
  getEvents,
  getEvent,
  postReplay,
  createEventSchema,
  listEventsSchema,
} from '../controllers/events.js';

export const eventsRouter = Router();

eventsRouter.post('/', writeLimiter, validate(createEventSchema), postEvent);
eventsRouter.get('/', validate(listEventsSchema, 'query'), getEvents);
eventsRouter.get('/:eventId', getEvent);
eventsRouter.post('/:eventId/replay', writeLimiter, postReplay);
