import { nextRetryDelaySeconds } from './webhook-security.js';

export const MAX_ATTEMPTS = 8;
export const DISABLE_AFTER_FAILURES = 20;

export type Outcome =
  | { status: 'SUCCESS' }
  | { status: 'PENDING'; retryInSeconds: number }
  | { status: 'FAILED' };

// attemptsMade counts the attempt that just finished. A null statusCode
// means the request never got an HTTP answer (timeout, DNS, refused).
export function decideOutcome(
  attemptsMade: number,
  statusCode: number | null,
): Outcome {
  if (statusCode !== null && statusCode >= 200 && statusCode < 300) {
    return { status: 'SUCCESS' };
  }
  if (attemptsMade >= MAX_ATTEMPTS) return { status: 'FAILED' };
  return {
    status: 'PENDING',
    retryInSeconds: nextRetryDelaySeconds(attemptsMade),
  };
}
