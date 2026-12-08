import { Module } from '@nestjs/common';
import { WebhookWorker } from './webhook-worker.service.js';
import { WebhooksController } from './webhooks.controller.js';
import { WebhooksPolicy } from './webhooks.policy.js';
import { WebhooksRepository } from './webhooks.repository.js';
import { WebhooksService } from './webhooks.service.js';

@Module({
  controllers: [WebhooksController],
  providers: [
    WebhookWorker,
    WebhooksService,
    WebhooksRepository,
    WebhooksPolicy,
  ],
})
export class WebhooksModule {}
