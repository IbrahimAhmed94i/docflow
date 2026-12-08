import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { resolveSafeTarget } from './webhook-security.js';
import { WebhooksRepository } from './webhooks.repository.js';
import type { CreateWebhookBody } from './webhooks.schemas.js';

@Injectable()
export class WebhooksService {
  constructor(private readonly webhooks: WebhooksRepository) {}

  // The secret is returned here once and never again. Receivers use it to
  // check the signature of every delivery.
  async create(actorId: string, body: CreateWebhookBody) {
    try {
      await resolveSafeTarget(body.url);
    } catch (error) {
      throw new UnprocessableEntityException(
        error instanceof Error ? error.message : 'Invalid URL',
      );
    }
    const secret = `whsec_${randomBytes(32).toString('hex')}`;
    const webhook = await this.webhooks.create(actorId, { ...body, secret });
    return { ...webhook, secret };
  }

  list() {
    return this.webhooks.list();
  }

  async getOne(id: string) {
    const webhook = await this.webhooks.findOne(id);
    if (!webhook) throw new NotFoundException('Webhook not found');
    return webhook;
  }

  async remove(actorId: string, id: string): Promise<void> {
    if (!(await this.webhooks.remove(actorId, id))) {
      throw new NotFoundException('Webhook not found');
    }
  }

  async deliveries(id: string) {
    await this.getOne(id);
    return this.webhooks.listDeliveries(id);
  }

  async resend(id: string, deliveryId: string): Promise<void> {
    const webhook = await this.getOne(id);
    if (!webhook.active) {
      throw new ConflictException('Webhook is disabled');
    }
    if (!(await this.webhooks.requeue(id, deliveryId))) {
      throw new ConflictException('Delivery not found or still pending');
    }
  }
}
