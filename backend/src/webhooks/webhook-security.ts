import { lookup } from 'node:dns/promises';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

// Signature: HMAC-SHA256 over "<timestamp>.<body>", sent as "t=<timestamp>,v1=<hex>".
// The timestamp stops an old request from being replayed later.
const TOLERANCE_SECONDS = 300;

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

export function signPayload(
  secret: string,
  body: string,
  timestamp: number = nowSeconds(),
): string {
  const digest = createHmac('sha256', secret)
    .update(`${timestamp}.${body}`)
    .digest('hex');
  return `t=${timestamp},v1=${digest}`;
}

export function verifySignature(
  secret: string,
  body: string,
  header: string,
  now: number = nowSeconds(),
): boolean {
  const timestamp = /(?:^|,)t=(\d+)/.exec(header)?.[1];
  const given = /(?:^|,)v1=([0-9a-f]{64})/.exec(header)?.[1];
  if (!timestamp || !given) return false;
  if (Math.abs(now - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${body}`)
    .digest();
  // Constant-time compare: the check does not leak how many bytes matched.
  return timingSafeEqual(Buffer.from(given, 'hex'), expected);
}

// True for any address that must never be a webhook target: loopback, private
// networks, link-local (cloud metadata lives at 169.254.169.254), and similar.
export function isPrivateAddress(address: string): boolean {
  // An IPv4 address can hide inside IPv6, written either with dots (::ffff:127.0.0.1)
  // or in hex (::ffff:7f00:1). Both forms must be unwrapped and checked as IPv4.
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(address);
  let ip = address;
  if (dotted) {
    ip = dotted[1];
  } else if (hex) {
    const high = parseInt(hex[1], 16);
    const low = parseInt(hex[2], 16);
    ip = `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
  }
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  const v6 = ip.toLowerCase();
  return (
    v6 === '::' ||
    v6 === '::1' ||
    v6.startsWith('fc') ||
    v6.startsWith('fd') ||
    v6.startsWith('fe8') ||
    v6.startsWith('fe9') ||
    v6.startsWith('fea') ||
    v6.startsWith('feb')
  );
}

export type SafeTarget = { url: URL; address: string; family: 4 | 6 };

// Checks a webhook URL and returns the exact IP that was checked. The worker must
// connect to that IP, not to the name again: otherwise an attacker's DNS could answer
// with a public address now and an internal one a moment later (DNS rebinding).
export async function resolveSafeTarget(raw: string): Promise<SafeTarget> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Invalid URL');
  }
  if (url.protocol !== 'https:') throw new Error('Only https URLs are allowed');
  if (url.username || url.password) {
    throw new Error('URLs with credentials are not allowed');
  }

  const host = url.hostname.replace(/^\[|\]$/g, '');
  const found = isIP(host)
    ? [{ address: host, family: isIP(host) }]
    : await lookup(host, { all: true });
  if (found.length === 0) throw new Error('Host does not resolve');

  // One internal address is enough to refuse: a name may return several.
  if (found.some((entry) => isPrivateAddress(entry.address))) {
    throw new Error('URL points to a private or internal address');
  }
  const first = found[0];
  return { url, address: first.address, family: first.family === 6 ? 6 : 4 };
}

const RETRY_BASE_SECONDS = 30;
const RETRY_MAX_SECONDS = 60 * 60;

// How long to wait before the next try, given how many tries have failed so far:
// 30s, 60s, 2min, 4min... doubling each time, never more than one hour.
export function nextRetryDelaySeconds(failedAttempts: number): number {
  const steps = Math.max(failedAttempts - 1, 0);
  return Math.min(RETRY_BASE_SECONDS * 2 ** steps, RETRY_MAX_SECONDS);
}
