/**
 * @jest-environment node
 */
import dns from 'dns';
import http from 'http';
import { AddressInfo } from 'net';

import {
  safeRequest,
  parseSafeUrl,
  UnsafeUrlError,
  resolveSafeAddress,
  resolveSafeAddresses,
  isPrivateOrReservedIp,
} from '../safeFetch';

describe('isPrivateOrReservedIp', () => {
  it.each([
    '127.0.0.1',
    '127.255.255.254',
    '10.0.0.1',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '100.127.255.255',
    '0.0.0.0',
    '0.1.2.3',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    'fc00::1',
    'fd12:3456:789a::1',
    'fe80::1',
    'fe80::1%lo0',
    'febf::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:169.254.169.254',
    '::ffff:a9fe:a9fe',
    '::ffff:10.0.0.1',
    '::127.0.0.1',
    '64:ff9b::a9fe:a9fe',
    '2002:7f00:1::1',
    'not-an-ip',
  ])('blocks %s', (ip) => {
    expect(isPrivateOrReservedIp(ip)).toBe(true);
  });

  it.each([
    '8.8.8.8',
    '1.1.1.1',
    '172.15.255.255',
    '172.32.0.1',
    '100.63.255.255',
    '100.128.0.1',
    '169.253.0.1',
    '2606:4700:4700::1111',
    '2001:4860:4860::8888',
    '::ffff:8.8.8.8',
    '64:ff9b::808:808',
  ])('allows %s', (ip) => {
    expect(isPrivateOrReservedIp(ip)).toBe(false);
  });
});

describe('parseSafeUrl', () => {
  it.each(['file:///etc/passwd', 'ftp://example.com', 'gopher://example.com', 'not a url'])(
    'rejects %s',
    (url) => {
      expect(() => parseSafeUrl(url)).toThrow(UnsafeUrlError);
    }
  );

  it.each([
    'http://127.0.0.1/hook',
    'http://[::1]/hook',
    'http://[::ffff:127.0.0.1]/hook',
    'http://169.254.169.254/latest/meta-data',
    'http://user:pass@example.com/hook',
  ])('rejects %s', (url) => {
    expect(() => parseSafeUrl(url)).toThrow(UnsafeUrlError);
  });

  it('accepts public https URLs', () => {
    expect(parseSafeUrl('https://hooks.example.com/abc?x=1').hostname).toBe('hooks.example.com');
  });
});

describe('resolveSafeAddress', () => {
  const lookupSpy = jest.spyOn(dns.promises, 'lookup');

  afterEach(() => lookupSpy.mockReset());
  afterAll(() => lookupSpy.mockRestore());

  it('returns the resolved public address', async () => {
    lookupSpy.mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }] as never);

    await expect(resolveSafeAddress('example.com')).resolves.toBe('93.184.216.34');
  });

  it('rejects hostnames that resolve to a private address', async () => {
    lookupSpy.mockResolvedValueOnce([{ address: '169.254.169.254', family: 4 }] as never);

    await expect(resolveSafeAddress('metadata.attacker.test')).rejects.toThrow(UnsafeUrlError);
  });

  it('rejects when any resolved address is private', async () => {
    lookupSpy.mockResolvedValueOnce([
      { address: '93.184.216.34', family: 4 },
      { address: '::1', family: 6 },
    ] as never);

    await expect(resolveSafeAddress('mixed.attacker.test')).rejects.toThrow(UnsafeUrlError);
  });

  it('returns every validated address, IPv4 first', async () => {
    lookupSpy.mockResolvedValueOnce([
      { address: '2606:4700:4700::1111', family: 6 },
      { address: '93.184.216.34', family: 4 },
      { address: '93.184.216.35', family: 4 },
    ] as never);

    await expect(resolveSafeAddresses('example.com')).resolves.toEqual([
      '93.184.216.34',
      '93.184.216.35',
      '2606:4700:4700::1111',
    ]);
  });
});

type ReceivedRequest = {
  url?: string;
  body: string;
  method?: string;
  headers: http.IncomingHttpHeaders;
};

describe('safeRequest', () => {
  let server: http.Server;
  let port: number;
  let received: ReceivedRequest[] = [];

  const lastRequest = () => received[received.length - 1];

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        received.push({ url: req.url, method: req.method, headers: req.headers, body });

        const redirect = req.url?.match(/^\/redirect\/(\d{3})(?:\?to=(.*))?$/);

        if (redirect) {
          const location = redirect[2] ? decodeURIComponent(redirect[2]) : '/hook';
          res.writeHead(Number(redirect[1]), { Location: location });
          res.end();
          return;
        }

        const chain = req.url?.match(/^\/chain\/(\d+)$/);

        if (chain) {
          const remaining = Number(chain[1]);
          res.writeHead(302, { Location: remaining > 0 ? `/chain/${remaining - 1}` : '/hook' });
          res.end();
          return;
        }

        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('secret internal response');
      });
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    port = (server.address() as AddressInfo).port;
  });

  beforeEach(() => {
    received = [];
  });

  afterAll(async () => {
    delete process.env.ALLOW_PRIVATE_WEBHOOK_URLS;
    await new Promise((resolve) => {
      server.close(resolve);
    });
  });

  it('refuses to connect to loopback', async () => {
    await expect(safeRequest(`http://127.0.0.1:${port}/`, { body: '{}' })).rejects.toThrow(
      UnsafeUrlError
    );
    await expect(safeRequest(`http://localhost:${port}/`, { body: '{}' })).rejects.toThrow(
      UnsafeUrlError
    );
    expect(received).toHaveLength(0);
  });

  describe('with ALLOW_PRIVATE_WEBHOOK_URLS=true', () => {
    const json = { 'Content-Type': 'application/json' };

    beforeAll(() => {
      process.env.ALLOW_PRIVATE_WEBHOOK_URLS = 'true';
    });

    it('sends the body and returns only the status', async () => {
      const result = await safeRequest(`http://localhost:${port}/hook`, {
        body: '{"hello":"world"}',
        headers: json,
      });

      expect(result).toEqual({ ok: true, status: 200 });
      expect(lastRequest().body).toBe('{"hello":"world"}');
    });

    it.each([307, 308])('follows a %s redirect with the same method and body', async (status) => {
      const result = await safeRequest(`http://127.0.0.1:${port}/redirect/${status}`, {
        body: '{"a":1}',
        headers: json,
      });

      expect(result).toEqual({ ok: true, status: 200 });
      expect(received).toHaveLength(2);
      expect(lastRequest()).toMatchObject({ url: '/hook', method: 'POST', body: '{"a":1}' });
      expect(lastRequest().headers['content-type']).toBe('application/json');
    });

    it.each([301, 302, 303])(
      'follows a %s redirect after a POST as a GET without body',
      async (status) => {
        const result = await safeRequest(`http://127.0.0.1:${port}/redirect/${status}`, {
          body: '{"a":1}',
          headers: { ...json, 'X-Signature': 'sig' },
        });

        expect(result).toEqual({ ok: true, status: 200 });
        expect(lastRequest()).toMatchObject({ url: '/hook', method: 'GET', body: '' });
        expect(lastRequest().headers['content-type']).toBeUndefined();
        expect(lastRequest().headers['content-length']).toBeUndefined();
        expect(lastRequest().headers['x-signature']).toBe('sig');
      }
    );

    it('keeps a PUT (and its body) on a 302, as fetch does', async () => {
      await safeRequest(`http://127.0.0.1:${port}/redirect/302`, { method: 'PUT', body: 'x' });

      expect(lastRequest()).toMatchObject({ url: '/hook', method: 'PUT', body: 'x' });
    });

    it('follows at most 3 redirects', async () => {
      await expect(
        safeRequest(`http://127.0.0.1:${port}/chain/2`, { body: '{}' })
      ).resolves.toEqual({ ok: true, status: 200 });

      received = [];

      await expect(
        safeRequest(`http://127.0.0.1:${port}/chain/3`, { body: '{}' })
      ).resolves.toEqual({ ok: false, status: 302 });
      expect(received).toHaveLength(4);
      expect(lastRequest().url).toBe('/chain/0');
    });

    it('drops the Authorization header on a cross-origin redirect', async () => {
      const to = encodeURIComponent(`http://localhost:${port}/hook`);

      await safeRequest(`http://127.0.0.1:${port}/redirect/307?to=${to}`, {
        body: '{}',
        headers: { Authorization: 'Bearer secret', 'X-Signature': 'sig' },
      });

      expect(lastRequest().url).toBe('/hook');
      expect(lastRequest().headers.authorization).toBeUndefined();
      expect(lastRequest().headers['x-signature']).toBe('sig');
    });

    it.each(['file:///etc/passwd', 'http://user:pass@127.0.0.1/hook'])(
      'checks redirect targets like the original URL (%s)',
      async (target) => {
        const to = encodeURIComponent(target);

        await expect(
          safeRequest(`http://127.0.0.1:${port}/redirect/302?to=${to}`, { body: '{}' })
        ).rejects.toThrow(UnsafeUrlError);
        expect(received).toHaveLength(1);
      }
    );

    it('still rejects non-http protocols', async () => {
      await expect(safeRequest('file:///etc/passwd')).rejects.toThrow(UnsafeUrlError);
    });

    describe('when the first address is unreachable', () => {
      let lookupSpy: jest.SpyInstance;
      let ipv6Server: http.Server;
      let ipv6Port: number;
      let ipv6Requests = 0;

      beforeAll(async () => {
        lookupSpy = jest.spyOn(dns.promises, 'lookup');

        // Listens on IPv6 loopback only, so connecting to 127.0.0.1 on this port is refused
        ipv6Server = http.createServer((_req, res) => {
          ipv6Requests += 1;
          res.writeHead(204);
          res.end();
        });

        await new Promise<void>((resolve) => {
          ipv6Server.listen(0, '::1', resolve);
        });
        ipv6Port = (ipv6Server.address() as AddressInfo).port;
      });

      afterEach(() => {
        lookupSpy.mockReset();
        process.env.ALLOW_PRIVATE_WEBHOOK_URLS = 'true';
      });

      afterAll(async () => {
        lookupSpy.mockRestore();
        await new Promise((resolve) => {
          ipv6Server.close(resolve);
        });
      });

      it('falls back to the next validated address', async () => {
        lookupSpy.mockResolvedValueOnce([
          { address: '::1', family: 6 },
          { address: '127.0.0.1', family: 4 },
        ] as never);

        await expect(
          safeRequest(`http://dual-stack.test:${ipv6Port}/hook`, { body: '{}' })
        ).resolves.toEqual({ ok: true, status: 204 });
        expect(ipv6Requests).toBe(1);
      });

      it('rejects when no address can be reached', async () => {
        lookupSpy.mockResolvedValueOnce([{ address: '127.0.0.1', family: 4 }] as never);

        await expect(
          safeRequest(`http://ipv4-only.test:${ipv6Port}/hook`, { body: '{}' })
        ).rejects.toMatchObject({ code: 'ECONNREFUSED' });
      });

      it('never falls back to an address that fails validation', async () => {
        delete process.env.ALLOW_PRIVATE_WEBHOOK_URLS;
        lookupSpy.mockResolvedValueOnce([
          { address: '93.184.216.34', family: 4 },
          { address: '::1', family: 6 },
        ] as never);

        await expect(
          safeRequest(`http://mixed.test:${ipv6Port}/hook`, { body: '{}' })
        ).rejects.toThrow(UnsafeUrlError);
        expect(ipv6Requests).toBe(1);
      });
    });
  });
});
