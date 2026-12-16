import { z } from 'zod';

// 50000 paise reads as ₹500, not ₹500.00; 50050 still needs its paise.
function formatRupees(paise) {
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
}

/**
 * Every difference between the three event types lives here.
 * Delivery, retry and duplicate logic never branch on type.
 */
export const eventTypes = {
  'payment.completed': {
    schema: z.object({
      orderId: z.string().min(1).max(100),
      amountPaise: z.int().positive(),
    }),
    quantity: (payload) => payload.amountPaise,
    describe: (quantity) => `₹${formatRupees(quantity)} charged`,
  },

  'order.placed': {
    schema: z.object({
      orderId: z.string().min(1).max(100),
      item: z.string().min(1).max(200),
    }),
    quantity: () => 1,
    describe: (quantity) => `${quantity} parcel shipped`,
  },

  'notification.requested': {
    schema: z.object({
      recipient: z.string().min(1).max(200),
      message: z.string().min(1).max(500),
    }),
    quantity: () => 1,
    describe: (quantity) => `${quantity} message sent`,
  },
};

export const eventTypeNames = Object.keys(eventTypes);

export function getEventType(type) {
  return eventTypes[type] ?? null;
}
