import { request } from 'node:https';
import { resolveSafeTarget, signPayload } from './webhook-security.js';

export type OutgoingWebhook = {
  url: string;
  secret: string;
  event: string;
  deliveryId: string;
  body: string;
};

const TIMEOUT_MS = 10_000;

// Sends one webhook and returns the HTTP status code. It connects to the
// exact IP that resolveSafeTarget checked, so DNS cannot change in between.
// Redirects are never followed.
export async function sendWebhook(hook: OutgoingWebhook): Promise<number> {
  const target = await resolveSafeTarget(hook.url);

  return new Promise<number>((resolve, reject) => {
    const req = request(
      target.url,
      {
        method: 'POST',
        timeout: TIMEOUT_MS,
        headers: {
          'content-type': 'application/json',
          'user-agent': 'docflow-webhooks/1',
          'x-docflow-event': hook.event,
          'x-docflow-delivery': hook.deliveryId,
          'x-docflow-signature': signPayload(hook.secret, hook.body),
        },
        lookup: (_host, options, callback) => {
          const entry = { address: target.address, family: target.family };
          if (options.all) callback(null, [entry]);
          else callback(null, entry.address, entry.family);
        },
      },
      (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode ?? 0));
      },
    );
    req.on('timeout', () => req.destroy(new Error('Request timed out')));
    req.on('error', reject);
    req.end(hook.body);
  });
}
