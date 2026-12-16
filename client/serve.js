import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * A static file server for the built client, with no dependencies.
 *
 * Railway needs a long running process; `vite build` only produces files. The
 * usual answer is to add a package such as `serve`, but everything needed is
 * already in Node, and forty lines that can be explained in an interview are
 * worth more here than a dependency that cannot.
 */

const DIST = join(fileURLToPath(new URL('.', import.meta.url)), 'dist');
const PORT = Number(process.env.PORT ?? 4173);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * Resolves a URL path to a file inside dist, or null if it escapes.
 *
 * normalize collapses any '..' segments, so a request for /../../etc/passwd
 * becomes /etc/passwd and then fails the prefix check below rather than
 * reading a file outside the build.
 */
function resolve(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const candidate = join(DIST, normalize(decoded));
  return candidate.startsWith(DIST) ? candidate : null;
}

async function readIfFile(path) {
  try {
    const info = await stat(path);
    return info.isFile() ? await readFile(path) : null;
  } catch {
    return null;
  }
}

const server = createServer(async (request, response) => {
  // A browser may only read; anything else is a mistake worth naming.
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { allow: 'GET, HEAD' }).end('Method not allowed');
    return;
  }

  // The container orchestrator needs an endpoint that does not depend on the
  // build having produced any particular file.
  if (request.url === '/healthz') {
    response.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
    return;
  }

  const path = resolve(request.url === '/' ? '/index.html' : request.url);
  if (!path) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  let body = await readIfFile(path);
  let file = path;

  // Anything that is not a real file is handed index.html, so a deep link
  // still boots the app. Routing here is by hash, so this mostly guards
  // against a stray path rather than being load bearing.
  if (!body) {
    file = join(DIST, 'index.html');
    body = await readIfFile(file);
    if (!body) {
      response.writeHead(404).end('Build not found. Run npm run build first.');
      return;
    }
  }

  // Vite fingerprints asset filenames, so those may be cached indefinitely.
  // index.html must not be, or a visitor keeps an old build forever.
  const immutable = file.includes(`${'assets'}`) && file !== join(DIST, 'index.html');

  response.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    'x-content-type-options': 'nosniff',
  });
  response.end(request.method === 'HEAD' ? undefined : body);
});

server.listen(PORT, () => {
  console.log(`client listening on ${PORT}`);
});
