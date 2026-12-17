import net from 'node:net';
import dns from 'node:dns';

import { AppError } from '../middleware/errors.js';
import {
  ALLOWED_DESTINATION_PORTS,
  MAX_DESTINATION_LENGTH,
} from '../config/relay.js';

/**
 * Keeps the relay from being used to reach things only the server can reach.
 *
 * A visitor can type any URL, and Boomerang then makes the request. Without a
 * check, someone could point it at 127.0.0.1, a database on the private
 * network, or a cloud metadata address and read the answer back in the attempt
 * log. This is called server side request forgery, and the rule here is simple:
 * only addresses on the public internet are allowed.
 */

// Every range that is not the public internet.
const blocked = new net.BlockList();
[
  ['0.0.0.0', 8], // "this network"
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // carrier grade NAT, used inside some clouds
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link local, includes the cloud metadata address
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // reserved
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarking
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved
].forEach(([address, prefix]) => blocked.addSubnet(address, prefix, 'ipv4'));
[
  ['::', 128], // unspecified
  ['::1', 128], // loopback
  ['fc00::', 7], // unique local, which is how private networks like Railway's look
  ['fe80::', 10], // link local
  ['ff00::', 8], // multicast
  ['64:ff9b::', 96], // translates to IPv4, so it could reach a private one
  ['2001:db8::', 32], // documentation
].forEach(([address, prefix]) => blocked.addSubnet(address, prefix, 'ipv6'));

/**
 * IPv6 can wrap an IPv4 address, for example ::ffff:127.0.0.1, and Node's URL
 * parser rewrites that to ::ffff:7f00:1. Unwrap both spellings, otherwise a
 * private address gets through dressed as an IPv6 one.
 */
function unwrapMappedIPv4(address) {
  const dotted = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(address);
  if (dotted) return dotted[1];

  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(address);
  if (hex) {
    const high = parseInt(hex[1], 16);
    const low = parseInt(hex[2], 16);
    return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
  }
  return address;
}

/** True only for an address on the public internet. Anything odd is refused. */
export function isPublicAddress(address) {
  const ip = unwrapMappedIPv4(String(address).replace(/^\[|\]$/g, ''));
  const family = net.isIP(ip);
  if (family === 0) return false;
  return !blocked.check(ip, family === 4 ? 'ipv4' : 'ipv6');
}

const refuse = (message) => new AppError('INVALID_DESTINATION', message, 400);

/**
 * Checks a destination URL a visitor typed, and returns it in normal form.
 *
 * This is the early check that gives a clear message. It is not the one that
 * protects the server, because a name can be pointed at a public address now
 * and a private one later. The connection time check in httpPost does that.
 *
 * allowPrivate is for local development only, so a developer can aim the relay
 * at a server on their own machine.
 */
export async function assertSafeDestination(raw, { allowPrivate = false, lookup = dns.promises.lookup } = {}) {
  if (typeof raw !== 'string' || raw.length === 0) throw refuse('Enter a URL.');
  if (raw.length > MAX_DESTINATION_LENGTH) throw refuse('That URL is too long.');

  let url;
  try {
    url = new URL(raw);
  } catch {
    throw refuse('That is not a valid URL. Include https:// at the start.');
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw refuse('Only http and https URLs are supported.');
  }
  // user:pass@host is a classic way to hide where a link really goes.
  if (url.username || url.password) throw refuse('URLs with a username or password are not allowed.');

  if (allowPrivate) return url.toString();

  const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80;
  if (!ALLOWED_DESTINATION_PORTS.includes(port)) {
    throw refuse(`Port ${port} is not allowed. Use one of ${ALLOWED_DESTINATION_PORTS.join(', ')}.`);
  }

  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) {
    throw refuse('That address points at a private network, which is not allowed.');
  }

  // A literal IP needs no lookup, and the connection never calls one for it.
  if (net.isIP(unwrapMappedIPv4(host))) {
    if (!isPublicAddress(host)) throw refuse('That address points at a private network, which is not allowed.');
    return url.toString();
  }

  let addresses;
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw refuse(`Could not find a server called ${host}.`);
  }
  if (addresses.length === 0 || !addresses.every((entry) => isPublicAddress(entry.address))) {
    throw refuse('That address points at a private network, which is not allowed.');
  }

  return url.toString();
}
