/**
 * Constants for the relay: the part of Boomerang a visitor points at their own
 * URL. Kept in one place so a limit is changed once and tests can read it.
 */

// Relay events carry whatever JSON the sender posted, so they have no schema
// of their own and sit outside the three built-in demo event types.
export const RELAY_TYPE = 'webhook.relayed';

// How the built-in catcher behaves. The same five situations the receiver
// simulator always had, now chosen per visitor instead of for everyone.
export const CATCHER_MODES = ['healthy', 'offline', 'slow', 'rejects', 'reply_lost'];

// A public site must not grow without bound, so each hook is capped, and a
// hook nobody has touched for a day is deleted together with everything it owns.
export const MAX_EVENTS_PER_HOOK = 500;
export const HOOK_TTL_MS = 24 * 60 * 60 * 1000;

// Where a visitor's own server may live. Wide enough for tunnels and
// platforms, narrow enough that this is not a port scanner.
export const ALLOWED_DESTINATION_PORTS = [80, 443, 8080, 8443];
export const MAX_DESTINATION_LENGTH = 500;

// How much of a response body is kept for the inspector.
export const RESPONSE_SNIPPET_BYTES = 500;
