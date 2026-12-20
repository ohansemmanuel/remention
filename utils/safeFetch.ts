/* eslint-disable no-bitwise -- IP address/CIDR math */
import dns from 'dns';
import net from 'net';
import http from 'http';
import https from 'https';

import { assertNever } from './assertNever';

/**
 * Outbound HTTP for URLs that come from users (e.g. automation webhooks).
 *
 * Guards against SSRF:
 * - only http/https URLs
 * - every address the hostname resolves to must be public (no loopback, private,
 *   link-local, CGNAT, unspecified, multicast or reserved ranges, IPv4-mapped included)
 * - the socket connects to an IP address that was validated (not the hostname), so DNS
 *   rebinding between check and connect is not possible. Validated addresses are tried
 *   in order (IPv4 first) when a connection can't be made
 * - up to 3 redirects are followed, each target checked the same way (resolved, validated
 *   and pinned); 307/308 keep the method and body, 301/302 after a POST and 303 become a
 *   GET without a body (as fetch does). After that, the 3xx is returned as a non-ok status
 * - the response body is discarded; callers only get the status code
 *
 * Self-hosters who need webhooks to reach their own network can set
 * ALLOW_PRIVATE_WEBHOOK_URLS=true (protocol rules still apply, redirects included).
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeUrlError';
  }
}

export type SafeRequestOptions = {
  method?: 'POST' | 'GET' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
};

export type SafeRequestResult = {
  ok: boolean;
  status: number;
};

type CidrV4 = [number, number, number, number, number];

const BLOCKED_IPV4_RANGES: CidrV4[] = [
  [0, 0, 0, 0, 8], // "this" network
  [10, 0, 0, 0, 8], // RFC1918
  [100, 64, 0, 0, 10], // CGNAT
  [127, 0, 0, 0, 8], // loopback
  [169, 254, 0, 0, 16], // link-local (cloud metadata)
  [172, 16, 0, 0, 12], // RFC1918
  [192, 0, 0, 0, 24], // IETF protocol assignments
  [192, 0, 2, 0, 24], // TEST-NET-1
  [192, 168, 0, 0, 16], // RFC1918
  [198, 18, 0, 0, 15], // benchmarking
  [198, 51, 100, 0, 24], // TEST-NET-2
  [203, 0, 113, 0, 24], // TEST-NET-3
  [224, 0, 0, 0, 4], // multicast
  [240, 0, 0, 0, 4], // reserved + broadcast
];

const ipv4ToInt = (bytes: number[]) =>
  ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;

const parseIpv4 = (ip: string): number[] | null => {
  if (net.isIPv4(ip) === false) {
    return null;
  }

  return ip.split('.').map(Number);
};

const isBlockedIpv4Bytes = (bytes: number[]) => {
  const value = ipv4ToInt(bytes);

  return BLOCKED_IPV4_RANGES.some(([a, b, c, d, prefix]) => {
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;

    return (value & mask) >>> 0 === (ipv4ToInt([a, b, c, d]) & mask) >>> 0;
  });
};

/**
 * Parses an IPv6 address (including `::` compression and an embedded IPv4 tail)
 * into 16 bytes. Returns null if the address is not valid IPv6.
 */
export const parseIpv6 = (rawIp: string): number[] | null => {
  const ip = rawIp.split('%')[0];

  if (net.isIPv6(ip) === false) {
    return null;
  }

  let head = ip;
  let ipv4Tail: number[] = [];

  const lastColon = ip.lastIndexOf(':');
  const maybeIpv4 = ip.slice(lastColon + 1);

  if (maybeIpv4.includes('.')) {
    const parsed = parseIpv4(maybeIpv4);

    if (!parsed) {
      return null;
    }

    ipv4Tail = parsed;
    head = `${ip.slice(0, lastColon + 1)}0:0`;
  }

  const [left, right] = head.includes('::') ? head.split('::') : [head, undefined];
  const leftGroups = left ? left.split(':') : [];
  const rightGroups = right ? right.split(':') : [];
  const missing = 8 - leftGroups.length - rightGroups.length;
  const groups = [
    ...leftGroups,
    ...Array.from({ length: right === undefined ? 0 : missing }, () => '0'),
    ...rightGroups,
  ];

  if (groups.length !== 8) {
    return null;
  }

  const bytes = groups.flatMap((group) => {
    const value = parseInt(group || '0', 16);

    return [(value >> 8) & 0xff, value & 0xff];
  });

  if (ipv4Tail.length === 4) {
    bytes.splice(12, 4, ...ipv4Tail);
  }

  return bytes;
};

const isBlockedIpv6Bytes = (bytes: number[]) => {
  const first10Zero = bytes.slice(0, 10).every((byte) => byte === 0);
  const embeddedIpv4 = bytes.slice(12, 16);

  // ::ffff:a.b.c.d (IPv4-mapped)
  if (first10Zero && bytes[10] === 0xff && bytes[11] === 0xff) {
    return isBlockedIpv4Bytes(embeddedIpv4);
  }

  // ::a.b.c.d (IPv4-compatible, deprecated) — also covers :: and ::1
  if (first10Zero && bytes[10] === 0 && bytes[11] === 0) {
    return true;
  }

  // 64:ff9b::/96 (NAT64)
  if (
    bytes[0] === 0x00 &&
    bytes[1] === 0x64 &&
    bytes[2] === 0xff &&
    bytes[3] === 0x9b &&
    bytes.slice(4, 12).every((byte) => byte === 0)
  ) {
    return isBlockedIpv4Bytes(embeddedIpv4);
  }

  // 2002::/16 (6to4) embeds an IPv4 address in bytes 2-5
  if (bytes[0] === 0x20 && bytes[1] === 0x02) {
    return isBlockedIpv4Bytes(bytes.slice(2, 6));
  }

  // fc00::/7 (unique local)
  if ((bytes[0] & 0xfe) === 0xfc) {
    return true;
  }

  // fe80::/10 (link-local) and fec0::/10 (deprecated site-local)
  if (bytes[0] === 0xfe && (bytes[1] & 0xc0) >= 0x80) {
    return true;
  }

  // ff00::/8 (multicast)
  if (bytes[0] === 0xff) {
    return true;
  }

  // 2001:db8::/32 (documentation)
  if (bytes[0] === 0x20 && bytes[1] === 0x01 && bytes[2] === 0x0d && bytes[3] === 0xb8) {
    return true;
  }

  return false;
};

/**
 * True if the IP is not a public unicast address (or is not an IP at all).
 */
export const isPrivateOrReservedIp = (ip: string): boolean => {
  const ipv4 = parseIpv4(ip);

  if (ipv4) {
    return isBlockedIpv4Bytes(ipv4);
  }

  const ipv6 = parseIpv6(ip);

  if (ipv6) {
    return isBlockedIpv6Bytes(ipv6);
  }

  return true;
};

const allowPrivateNetworks = () => process.env.ALLOW_PRIVATE_WEBHOOK_URLS === 'true';

const assertAddressAllowed = (address: string) => {
  if (!allowPrivateNetworks() && isPrivateOrReservedIp(address)) {
    throw new UnsafeUrlError('URL resolves to a private or reserved network address');
  }
};

/**
 * The URL's hostname, without the brackets around an IPv6 literal
 */
const getUrlHostname = (url: URL) => url.hostname.replace(/^\[|\]$/g, '');

/**
 * Parses and checks the URL's protocol and, for IP literals, its address.
 * Hostnames are checked by `resolveSafeAddress`.
 */
export const parseSafeUrl = (rawUrl: string): URL => {
  let url: URL;

  try {
    url = new URL(rawUrl);
  } catch {
    throw new UnsafeUrlError('Invalid URL');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new UnsafeUrlError('Only http and https URLs are allowed');
  }

  if (url.username || url.password) {
    throw new UnsafeUrlError('URLs with credentials are not allowed');
  }

  const hostname = getUrlHostname(url);

  if (net.isIP(hostname)) {
    assertAddressAllowed(hostname);
  }

  return url;
};

/**
 * Resolves the hostname and returns the addresses to connect to, after checking that
 * every address it resolves to is allowed. Connecting to one of these IPs (instead of
 * the hostname) pins the connection to what was validated, blocking DNS rebinding.
 * IPv4 addresses come first: many servers (and Docker hosts) have no working IPv6 route.
 */
export const resolveSafeAddresses = async (hostname: string): Promise<string[]> => {
  if (net.isIP(hostname)) {
    assertAddressAllowed(hostname);
    return [hostname];
  }

  const addresses = await dns.promises.lookup(hostname, { all: true, verbatim: true });

  if (addresses.length === 0) {
    throw new UnsafeUrlError('Could not resolve host');
  }

  addresses.forEach(({ address }) => assertAddressAllowed(address));

  const ordered = [
    ...addresses.filter(({ family }) => family === 4),
    ...addresses.filter(({ family }) => family !== 4),
  ].map(({ address }) => address);

  return Array.from(new Set(ordered));
};

/**
 * The first address `resolveSafeAddresses` would connect to
 */
export const resolveSafeAddress = async (hostname: string): Promise<string> => {
  const [address] = await resolveSafeAddresses(hostname);

  return address;
};

const MAX_REDIRECTS = 3;
const REDIRECT_STATUSES = [301, 302, 303, 307, 308];

// Dropped when a redirect turns the request into a body-less GET (as fetch does)
const REQUEST_BODY_HEADERS = [
  'content-type',
  'content-length',
  'content-encoding',
  'content-language',
  'content-location',
];

// Dropped when a redirect goes to another origin (as fetch does with Authorization)
const CROSS_ORIGIN_SENSITIVE_HEADERS = ['authorization', 'proxy-authorization', 'cookie'];

type RequestMethod = NonNullable<SafeRequestOptions['method']>;

type HopRequest = {
  url: URL;
  method: RequestMethod;
  headers: Record<string, string>;
  body?: string;
};

type HopResponse = {
  status: number;
  location?: string;
};

/**
 * `connection_failed`: no connection to the address could be made (nothing was sent),
 * so the next address can be tried
 */
type HopOutcome =
  | ({ type: 'response' } & HopResponse)
  | { type: 'connection_failed'; error: unknown };

const omitHeaders = (headers: Record<string, string>, names: string[]) =>
  Object.fromEntries(
    Object.entries(headers).filter(([name]) => !names.includes(name.toLowerCase()))
  );

/**
 * Sends the request to one (already validated) address. Resolves with the status code
 * and Location header only; the response body is discarded.
 */
const sendToAddress = (
  { url, method, headers, body }: HopRequest,
  address: string,
  signal: AbortSignal
) => {
  const hostname = getUrlHostname(url);
  const requestHeaders: Record<string, string | number> = { ...headers, Host: url.host };

  if (body !== undefined) {
    requestHeaders['Content-Length'] = Buffer.byteLength(body);
  }

  const baseOptions = {
    method,
    signal,
    host: address,
    agent: false,
    headers: requestHeaders,
    port: url.port || undefined,
    path: `${url.pathname}${url.search}`,
  };

  return new Promise<HopOutcome>((resolve, reject) => {
    let isConnected = false;

    const onResponse = (response: http.IncomingMessage) => {
      // Discard the body; it is never exposed to callers.
      response.on('error', () => undefined);
      response.resume();

      const { location } = response.headers;

      resolve({ type: 'response', status: response.statusCode ?? 0, location });
    };

    const request =
      url.protocol === 'https:'
        ? https.request(
            // TLS certificate is verified against the original hostname
            { ...baseOptions, servername: net.isIP(hostname) ? undefined : hostname },
            onResponse
          )
        : http.request(baseOptions, onResponse);

    request.on('socket', (socket) => {
      socket.once('connect', () => {
        isConnected = true;
      });
    });

    request.on('error', (error) => {
      if (isConnected || signal.aborted) {
        reject(error);
        return;
      }

      resolve({ type: 'connection_failed', error });
    });

    if (body !== undefined) {
      request.write(body);
    }

    request.end();
  });
};

/**
 * Tries the validated addresses in order, moving on to the next one only when the
 * connection itself fails (e.g. no IPv6 route), never once the request was sent.
 */
const sendToFirstReachableAddress = async (
  request: HopRequest,
  addresses: string[],
  signal: AbortSignal
): Promise<HopResponse> => {
  const [address, ...fallbacks] = addresses;
  const outcome = await sendToAddress(request, address, signal);

  switch (outcome.type) {
    case 'response':
      return outcome;

    case 'connection_failed':
      if (fallbacks.length === 0) {
        throw outcome.error;
      }

      return sendToFirstReachableAddress(request, fallbacks, signal);

    default:
      return assertNever(outcome);
  }
};

/**
 * The request to send for a redirect response, following fetch semantics:
 * 307/308 keep the method and body; 303 (and 301/302 after a POST) become a
 * body-less GET. Null when the response isn't a redirect.
 * The new URL goes through the same checks as the original one.
 */
const getRedirectRequest = (request: HopRequest, response: HopResponse): HopRequest | null => {
  if (!REDIRECT_STATUSES.includes(response.status) || !response.location) {
    return null;
  }

  let location: string;

  try {
    location = new URL(response.location, request.url).toString();
  } catch {
    throw new UnsafeUrlError('Invalid redirect URL');
  }

  const url = parseSafeUrl(location);

  const isChangedToGet =
    (response.status === 303 && request.method !== 'GET') ||
    ((response.status === 301 || response.status === 302) && request.method === 'POST');

  const headers =
    url.origin === request.url.origin
      ? request.headers
      : omitHeaders(request.headers, CROSS_ORIGIN_SENSITIVE_HEADERS);

  return isChangedToGet
    ? { url, method: 'GET', headers: omitHeaders(headers, REQUEST_BODY_HEADERS) }
    : { url, method: request.method, headers, body: request.body };
};

const sendWithRedirects = async (
  request: HopRequest,
  redirectsLeft: number,
  signal: AbortSignal
): Promise<SafeRequestResult> => {
  const addresses = await resolveSafeAddresses(getUrlHostname(request.url));
  const response = await sendToFirstReachableAddress(request, addresses, signal);
  const redirectRequest = redirectsLeft > 0 ? getRedirectRequest(request, response) : null;

  if (redirectRequest) {
    return sendWithRedirects(redirectRequest, redirectsLeft - 1, signal);
  }

  const { status } = response;

  return { status, ok: status >= 200 && status < 300 };
};

/**
 * Sends a request to a user-supplied URL with SSRF protections. Resolves with the
 * final status code only; the response body is never read. Rejects with
 * UnsafeUrlError when the URL (or a redirect target) is not allowed.
 */
export const safeRequest = async (
  rawUrl: string,
  { method = 'POST', headers = {}, body, timeoutMs = 30000 }: SafeRequestOptions = {}
): Promise<SafeRequestResult> =>
  sendWithRedirects(
    { url: parseSafeUrl(rawUrl), method, headers, body },
    MAX_REDIRECTS,
    // One deadline for the whole call, redirects and address fallbacks included
    AbortSignal.timeout(timeoutMs)
  );
