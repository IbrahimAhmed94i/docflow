import { Module } from '@nestjs/common';
import { WebhookWorker } from './webhook-worker.service.js';

@Module({
  providers: [WebhookWorker],
})
export class WebhooksModule {}
