import { z } from 'zod';

// Audit actions a webhook can subscribe to. An empty list means all of them.
export const WEBHOOK_EVENTS = [
  'document.created',
  'document.version_uploaded',
  'document.submitted',
  'approval.decided',
  'user.role_changed',
  'webhook.created',
  'webhook.deleted',
  'workflow_template.created',
] as const;

export const webhookIdSchema = z.uuid();

export const createWebhookSchema = z.object({
  url: z.url().max(2048),
  events: z
    .array(z.enum(WEBHOOK_EVENTS))
    .max(WEBHOOK_EVENTS.length)
    .default([]),
});
export type CreateWebhookBody = z.infer<typeof createWebhookSchema>;

export const deliveryParamsSchema = z.object({
  id: z.uuid(),
  deliveryId: z.uuid(),
});
