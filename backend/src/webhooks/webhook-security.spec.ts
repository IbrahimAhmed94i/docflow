import { describe, expect, it } from 'vitest';
import {
  isPrivateAddress,
  nextRetryDelaySeconds,
  resolveSafeTarget,
  signPayload,
  verifySignature,
} from './webhook-security.js';

const BODY = '{"event":"document.submitted"}';

describe('webhook signatures', () => {
  it('accepts a correct signature', () => {
    const header = signPayload('secret', BODY, 1000);
    expect(verifySignature('secret', BODY, header, 1000)).toBe(true);
  });

  it('rejects a signature made with another secret', () => {
    const header = signPayload('other', BODY, 1000);
    expect(verifySignature('secret', BODY, header, 1000)).toBe(false);
  });

  it('rejects a body that was changed after signing', () => {
    const header = signPayload('secret', BODY, 1000);
    expect(verifySignature('secret', BODY + ' ', header, 1000)).toBe(false);
  });

  it('rejects a request older than 5 minutes (replay)', () => {
    const header = signPayload('secret', BODY, 1000);
    expect(verifySignature('secret', BODY, header, 1000 + 299)).toBe(true);
    expect(verifySignature('secret', BODY, header, 1000 + 301)).toBe(false);
  });

  it('rejects a malformed header', () => {
    expect(verifySignature('secret', BODY, 'garbage', 1000)).toBe(false);
  });
});

describe('nextRetryDelaySeconds', () => {
  it('doubles after each failure, starting at 30 seconds', () => {
    expect(nextRetryDelaySeconds(1)).toBe(30);
    expect(nextRetryDelaySeconds(2)).toBe(60);
    expect(nextRetryDelaySeconds(3)).toBe(120);
  });

  it('never waits more than one hour', () => {
    expect(nextRetryDelaySeconds(20)).toBe(3600);
  });
});

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1',
    '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1',
  ])('blocks the internal address %s', (address) => {
    expect(isPrivateAddress(address)).toBe(true);
  });

  it.each([
    '8.8.8.8', '93.184.216.34', '172.15.0.1', '172.32.0.1', '2606:4700:4700::1111',
  ])('allows the public address %s', (address) => {
    expect(isPrivateAddress(address)).toBe(false);
  });

  it.each(['::ffff:127.0.0.1', '::ffff:7f00:1'])(
    'blocks an internal IPv4 hidden inside IPv6: %s',
    (address) => {
      expect(isPrivateAddress(address)).toBe(true);
    },
  );
});

describe('resolveSafeTarget', () => {
  it('refuses http, credentials and invalid URLs', async () => {
    await expect(resolveSafeTarget('http://93.184.216.34/h')).rejects.toThrow('https');
    await expect(resolveSafeTarget('https://u:p@93.184.216.34/h')).rejects.toThrow('credentials');
    await expect(resolveSafeTarget('not a url')).rejects.toThrow('Invalid URL');
  });

  it.each([
    'https://127.0.0.1/h',
    'https://10.0.0.5/h',
    'https://169.254.169.254/latest/meta-data',
    'https://[::1]/h',
    'https://[::ffff:127.0.0.1]/h',
  ])('refuses the internal target %s', async (url) => {
    await expect(resolveSafeTarget(url)).rejects.toThrow('private');
  });

  it('accepts a public address and returns the IP that was checked', async () => {
    const target = await resolveSafeTarget('https://93.184.216.34/hook');
    expect(target.address).toBe('93.184.216.34');
    expect(target.family).toBe(4);
  });
});
