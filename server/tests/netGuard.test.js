import http from 'node:http';

import { isPublicAddress, assertSafeDestination } from '../src/services/netGuard.js';
import { postJson } from '../src/services/httpPost.js';

describe('isPublicAddress', () => {
  it.each([
    '8.8.8.8',
    '93.184.216.34',
    '172.32.0.1', // just outside 172.16.0.0/12
    '172.15.255.255', // just outside it on the other side
    '2606:4700:4700::1111',
  ])('allows the public address %s', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    '127.0.0.1',
    '127.255.255.254',
    '10.1.2.3',
    '172.16.5.5',
    '172.31.255.255',
    '192.168.0.1',
    '169.254.169.254', // the cloud metadata address
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    'fd12:3456:789a::1', // how a private network such as Railway's looks
    'fe80::1',
    '::ffff:127.0.0.1', // a private IPv4 wearing an IPv6 coat
    '::ffff:7f00:1', // the same address, spelled the way URL parsing rewrites it
    '::ffff:a00:1', // 10.0.0.1
    'not-an-ip',
    '',
  ])('refuses %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });
});

describe('assertSafeDestination', () => {
  const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }];

  it('accepts an ordinary https URL and returns it normalised', async () => {
    const url = await assertSafeDestination('https://example.com/hook', { lookup: publicLookup });
    expect(url).toBe('https://example.com/hook');
  });

  it.each([
    ['nothing at all', ''],
    ['text that is not a URL', 'not a url'],
    ['a non-web scheme', 'ftp://example.com/hook'],
    ['a username and password', 'https://admin:secret@example.com/hook'],
    ['a port that is not allowed', 'https://example.com:22/hook'],
    ['localhost', 'http://localhost/hook'],
    ['a localhost subdomain', 'http://app.localhost/hook'],
    ['a private network name', 'http://db.railway.internal/hook'],
    ['a loopback IP', 'http://127.0.0.1/hook'],
    ['the metadata address', 'http://169.254.169.254/latest/meta-data'],
    ['a private IP', 'https://10.0.0.5/hook'],
    ['an IPv6 loopback', 'http://[::1]/hook'],
    ['a mapped private IPv4', 'http://[::ffff:127.0.0.1]/hook'],
    ['a decimal spelling of 127.0.0.1', 'http://2130706433/hook'],
  ])('refuses %s', async (_label, raw) => {
    await expect(assertSafeDestination(raw, { lookup: publicLookup })).rejects.toMatchObject({
      code: 'INVALID_DESTINATION',
    });
  });

  it('refuses a name that resolves to a private address', async () => {
    const privateLookup = async () => [{ address: '10.0.0.7', family: 4 }];
    await expect(assertSafeDestination('https://sneaky.example.com/hook', { lookup: privateLookup })).rejects.toMatchObject({
      code: 'INVALID_DESTINATION',
    });
  });

  it('refuses a name that resolves to a mix of public and private addresses', async () => {
    const mixed = async () => [
      { address: '93.184.216.34', family: 4 },
      { address: '127.0.0.1', family: 4 },
    ];
    await expect(assertSafeDestination('https://mixed.example.com/hook', { lookup: mixed })).rejects.toMatchObject({
      code: 'INVALID_DESTINATION',
    });
  });

  it('says so plainly when the name does not exist', async () => {
    const missing = async () => {
      throw new Error('ENOTFOUND');
    };
    await expect(assertSafeDestination('https://no-such-host.example/hook', { lookup: missing })).rejects.toThrow(
      /Could not find a server/,
    );
  });

  it('allows a local address only when explicitly told to', async () => {
    await expect(assertSafeDestination('http://127.0.0.1:3000/hook', { allowPrivate: true })).resolves.toBe(
      'http://127.0.0.1:3000/hook',
    );
  });
});

describe('postJson', () => {
  let server;
  let port;
  let received;
  let behaviour;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        received.push({ headers: req.headers, body });
        behaviour(req, res);
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = server.address().port;
  });

  afterAll(() => new Promise((resolve) => server.close(resolve)));

  beforeEach(() => {
    received = [];
    behaviour = (req, res) => res.end('ok');
  });

  const post = (overrides = {}) =>
    postJson({
      url: `http://127.0.0.1:${port}/hook`,
      headers: { 'Content-Type': 'application/json', 'X-Test': 'yes' },
      body: JSON.stringify({ hello: 'world' }),
      timeoutMs: 500,
      allowPrivate: true,
      ...overrides,
    });

  it('sends the body and headers and reports status and a snippet', async () => {
    behaviour = (req, res) => {
      res.statusCode = 201;
      res.end('created it');
    };

    const result = await post();

    expect(result.httpStatus).toBe(201);
    expect(result.responseSnippet).toBe('created it');
    expect(result.error).toBeNull();
    expect(received[0].body).toBe('{"hello":"world"}');
    expect(received[0].headers['x-test']).toBe('yes');
  });

  it('never reaches a private address when private ones are not allowed', async () => {
    const result = await post({ allowPrivate: false });

    expect(result.httpStatus).toBeNull();
    expect(result.error).toMatch(/not allowed/);
    expect(received).toHaveLength(0);
  });

  it('refuses a hostname that resolves to loopback, checked when the connection is made', async () => {
    const result = await post({ url: `http://localhost:${port}/hook`, allowPrivate: false });

    expect(result.error).toMatch(/not allowed/);
    expect(received).toHaveLength(0);
  });

  it('does not follow a redirect', async () => {
    behaviour = (req, res) => {
      res.statusCode = 302;
      res.setHeader('Location', 'http://169.254.169.254/latest/meta-data');
      res.end();
    };

    const result = await post();

    // The 302 is reported as it is, so a redirect cannot carry the request on
    // to somewhere private.
    expect(result.httpStatus).toBe(302);
    expect(received).toHaveLength(1);
  });

  it('gives up after the timeout and says so', async () => {
    behaviour = () => {};
    const result = await post({ timeoutMs: 150 });

    expect(result.httpStatus).toBeNull();
    expect(result.error).toBe('Timed out waiting for the receiver');
  });

  it('keeps only the start of a very long response', async () => {
    behaviour = (req, res) => res.end('x'.repeat(5000));
    const result = await post();

    expect(result.httpStatus).toBe(200);
    expect(result.responseSnippet.length).toBeLessThanOrEqual(500);
  });

  it('reports a refused connection instead of throwing', async () => {
    const result = await post({ url: 'http://127.0.0.1:1/hook' });

    expect(result.httpStatus).toBeNull();
    expect(result.error).toBeTruthy();
  });
});
