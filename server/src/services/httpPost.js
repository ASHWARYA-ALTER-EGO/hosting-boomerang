import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';

import { isPublicAddress } from './netGuard.js';
import { RESPONSE_SNIPPET_BYTES } from '../config/relay.js';

/**
 * Posts a body to a URL and reports what came back, never throwing.
 *
 * It is written on node:http rather than fetch for two reasons. fetch follows
 * redirects, and a public address can redirect to a private one. And node:http
 * lets the address lookup be replaced, which is how every connection gets
 * re-checked at the moment it is made. Checking only when a URL is saved
 * leaves a gap: the name can be changed to point somewhere private afterwards.
 */
export function postJson({ url, headers, body, timeoutMs, allowPrivate = false }) {
  const startedAt = new Date();
  const finish = (fields) => ({
    startedAt,
    durationMs: Date.now() - startedAt.getTime(),
    httpStatus: null,
    responseSnippet: null,
    error: null,
    ...fields,
  });

  return new Promise((resolve) => {
    let target;
    try {
      target = new URL(url);
    } catch {
      resolve(finish({ error: 'The destination is not a valid URL' }));
      return;
    }

    const hostname = target.hostname.replace(/^\[|\]$/g, '');
    // A literal IP skips the lookup below, so it has to be checked here.
    if (!allowPrivate && net.isIP(hostname) && !isPublicAddress(hostname)) {
      resolve(finish({ error: 'Destination is not allowed: it points at a private network' }));
      return;
    }

    // Runs for every connection. Any private address in the answer refuses it.
    const guardedLookup = (name, options, callback) => {
      dns.lookup(name, { ...options, all: true }, (error, addresses) => {
        if (error) return callback(error);
        if (!allowPrivate && !addresses.every((entry) => isPublicAddress(entry.address))) {
          return callback(new Error('Destination is not allowed: it points at a private network'));
        }
        if (options.all) return callback(null, addresses);
        return callback(null, addresses[0].address, addresses[0].family);
      });
    };

    const transport = target.protocol === 'https:' ? https : http;
    const request = transport.request(
      target,
      {
        method: 'POST',
        headers: { ...headers, 'Content-Length': Buffer.byteLength(body) },
        lookup: guardedLookup,
      },
      (response) => {
        // Keep only the start of the body. The inspector shows a snippet, and
        // an unbounded read would let a destination stream data at the server.
        const chunks = [];
        let length = 0;
        let done = false;

        const end = () => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          const text = Buffer.concat(chunks).toString('utf8').slice(0, RESPONSE_SNIPPET_BYTES);
          resolve(finish({ httpStatus: response.statusCode, responseSnippet: text }));
        };

        response.on('data', (chunk) => {
          chunks.push(chunk);
          length += chunk.length;
          if (length >= RESPONSE_SNIPPET_BYTES) {
            end();
            response.destroy();
          }
        });
        response.on('end', end);
        response.on('error', end);
        response.on('close', end);
      },
    );

    // One clock for the whole exchange, connection and response included.
    const timer = setTimeout(() => {
      request.destroy(new Error('Timed out waiting for the receiver'));
    }, timeoutMs);

    request.on('error', (error) => {
      clearTimeout(timer);
      resolve(finish({ error: error.message }));
    });

    request.end(body);
  });
}
