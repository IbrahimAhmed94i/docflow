import { describe, expect, it } from 'vitest';
import { MAX_ATTEMPTS, decideOutcome } from './webhook-outcome.js';

const retry = (retryInSeconds: number) => ({
  status: 'PENDING',
  retryInSeconds,
});

describe('decideOutcome', () => {
  it.each([200, 201, 204, 299])('treats %i as success', (code) => {
    expect(decideOutcome(1, code)).toEqual({ status: 'SUCCESS' });
  });

  it.each([199, 300, 301, 404, 500, null])('retries %s', (code) => {
    expect(decideOutcome(1, code)).toEqual(retry(30));
  });

  it('backs off as attempts grow', () => {
    expect(decideOutcome(2, 500)).toEqual(retry(60));
    expect(decideOutcome(3, 500)).toEqual(retry(120));
  });

  it('keeps retrying until the last allowed attempt', () => {
    expect(decideOutcome(MAX_ATTEMPTS - 1, 500).status).toBe('PENDING');
  });

  it('gives up after the last attempt', () => {
    expect(decideOutcome(MAX_ATTEMPTS, 500)).toEqual({ status: 'FAILED' });
    expect(decideOutcome(MAX_ATTEMPTS, null)).toEqual({ status: 'FAILED' });
  });

  it('still succeeds on the last attempt', () => {
    expect(decideOutcome(MAX_ATTEMPTS, 200)).toEqual({ status: 'SUCCESS' });
  });
});
