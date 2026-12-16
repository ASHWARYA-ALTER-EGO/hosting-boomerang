import { z } from 'zod';

import { Settings, getSettings, RECEIVER_MODES } from '../models/Settings.js';

export const patchSettingsSchema = z
  .object({
    receiverMode: z.enum(RECEIVER_MODES).optional(),
    protection: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide receiverMode, protection, or both',
  });

export async function getSettingsHandler(req, res, next) {
  try {
    res.json({ data: { settings: await getSettings() } });
  } catch (error) {
    next(error);
  }
}

export async function patchSettingsHandler(req, res, next) {
  try {
    await getSettings();
    // Settings are read fresh on each attempt, so a change applies to the next one.
    const settings = await Settings.findOneAndUpdate(
      { key: 'singleton' },
      { $set: req.body },
      {
        returnDocument: 'after',
      },
    );
    res.json({ data: { settings } });
  } catch (error) {
    next(error);
  }
}
