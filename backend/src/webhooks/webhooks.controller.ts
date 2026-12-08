import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { WebhooksPolicy } from './webhooks.policy.js';
import { WebhooksService } from './webhooks.service.js';
import {
  type CreateWebhookBody,
  createWebhookSchema,
  webhookIdSchema,
} from './webhooks.schemas.js';

@ApiBearerAuth()
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooks: WebhooksService) {}

  @Post()
  @Can(WebhooksPolicy, 'manage')
  create(
    @CurrentUser('id') actorId: string,
    @Body({ schema: createWebhookSchema }) body: CreateWebhookBody,
  ) {
    return this.webhooks.create(actorId, body);
  }

  @Get()
  @Can(WebhooksPolicy, 'manage')
  list() {
    return this.webhooks.list();
  }

  @Get(':id')
  @Can(WebhooksPolicy, 'manage')
  getOne(@Param('id', { schema: webhookIdSchema }) id: string) {
    return this.webhooks.getOne(id);
  }

  @Delete(':id')
  @HttpCode(204)
  @Can(WebhooksPolicy, 'manage')
  remove(
    @CurrentUser('id') actorId: string,
    @Param('id', { schema: webhookIdSchema }) id: string,
  ) {
    return this.webhooks.remove(actorId, id);
  }

  @Get(':id/deliveries')
  @Can(WebhooksPolicy, 'manage')
  deliveries(@Param('id', { schema: webhookIdSchema }) id: string) {
    return this.webhooks.deliveries(id);
  }

  // Queues a finished delivery again. The worker picks it up within seconds.
  @Post(':id/deliveries/:deliveryId/resend')
  @HttpCode(202)
  @Can(WebhooksPolicy, 'manage')
  resend(
    @Param('id', { schema: webhookIdSchema }) id: string,
    @Param('deliveryId', { schema: webhookIdSchema }) deliveryId: string,
  ) {
    return this.webhooks.resend(id, deliveryId);
  }
}
