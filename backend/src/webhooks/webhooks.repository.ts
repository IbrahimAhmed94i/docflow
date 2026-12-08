import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// The secret is never selected, so it cannot leak through a list or a read.
const publicFields = {
  id: true,
  url: true,
  events: true,
  active: true,
  consecutiveFailures: true,
  disabledAt: true,
  disabledReason: true,
  createdById: true,
  createdAt: true,
} as const;

@Injectable()
export class WebhooksRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  create(
    actorId: string,
    data: { url: string; events: string[]; secret: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const hook = await tx.webhook.create({
        data: { ...data, createdById: actorId },
        select: publicFields,
      });
      await this.audit.record(tx, {
        actorId,
        action: 'webhook.created',
        entityType: 'Webhook',
        entityId: hook.id,
        metadata: { url: hook.url, events: hook.events },
      });
      return hook;
    });
  }

  list() {
    return this.prisma.webhook.findMany({
      select: publicFields,
      orderBy: { createdAt: 'desc' },
    });
  }

  findOne(id: string) {
    return this.prisma.webhook.findUnique({
      where: { id },
      select: publicFields,
    });
  }

  async remove(actorId: string, id: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const hook = await tx.webhook.findUnique({
        where: { id },
        select: { url: true },
      });
      if (!hook) return false;
      await this.audit.record(tx, {
        actorId,
        action: 'webhook.deleted',
        entityType: 'Webhook',
        entityId: id,
        metadata: { url: hook.url },
      });
      await tx.webhook.delete({ where: { id } });
      return true;
    });
  }

  listDeliveries(webhookId: string) {
    return this.prisma.webhookDelivery.findMany({
      where: { webhookId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        event: true,
        status: true,
        responseCode: true,
        attempts: true,
        lastError: true,
        nextAttemptAt: true,
        deliveredAt: true,
        createdAt: true,
      },
    });
  }

  // Puts a finished delivery back in the queue for the worker to retry.
  async requeue(webhookId: string, deliveryId: string): Promise<boolean> {
    const result = await this.prisma.webhookDelivery.updateMany({
      where: { id: deliveryId, webhookId, status: { not: 'PENDING' } },
      data: {
        status: 'PENDING',
        attempts: 0,
        responseCode: null,
        lastError: null,
        deliveredAt: null,
        nextAttemptAt: new Date(),
      },
    });
    return result.count === 1;
  }
}
