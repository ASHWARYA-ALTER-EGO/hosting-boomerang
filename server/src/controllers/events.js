import { z } from 'zod';

import { ingestEvent } from '../services/ingest.js';
import { listEvents, getEventWithAttempts, replayEvent } from '../services/events.js';
import { eventTypeNames } from '../config/eventTypes.js';
import { EVENT_STATUSES } from '../models/Event.js';

export const createEventSchema = z.object({
  eventId: z.string().min(1).max(200),
  type: z.enum(eventTypeNames),
  // Checked again per type inside the ingest service.
  payload: z.record(z.string(), z.unknown()),
});

export const listEventsSchema = z.object({
  status: z.enum(EVENT_STATUSES).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export async function postEvent(req, res, next) {
  try {
    const { event, isDuplicate } = await ingestEvent(req.body);
    // 200 says "we already had this", 201 says "this is new".
    res.status(isDuplicate ? 200 : 201).json({ data: { event, duplicate: isDuplicate } });
  } catch (error) {
    next(error);
  }
}

export async function getEvents(req, res, next) {
  try {
    res.json({ data: await listEvents(req.validatedQuery) });
  } catch (error) {
    next(error);
  }
}

export async function getEvent(req, res, next) {
  try {
    res.json({ data: { event: await getEventWithAttempts(req.params.eventId) } });
  } catch (error) {
    next(error);
  }
}

export async function postReplay(req, res, next) {
  try {
    res.json({ data: { event: await replayEvent(req.params.eventId) } });
  } catch (error) {
    next(error);
  }
}
