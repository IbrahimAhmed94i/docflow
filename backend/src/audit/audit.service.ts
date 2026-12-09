import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuditQuery } from './audit.schemas.js';

export type AuditEvent = {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
};

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes one audit row using the caller's transaction client, so the change
   * and its audit row commit or roll back together. In the same transaction it
   * also queues one PENDING WebhookDelivery (outbox row) for every active
   * webhook subscribed to this event. An empty `events` list means "all events".
   */
  async record(tx: Prisma.TransactionClient, event: AuditEvent): Promise<void> {
    const row = await tx.auditLog.create({
      data: {
        actorId: event.actorId,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId,
        metadata: event.metadata,
      },
    });

    const hooks = await tx.webhook.findMany({
      where: {
        active: true,
        OR: [{ events: { isEmpty: true } }, { events: { has: event.action } }],
      },
      select: { id: true },
    });
    if (hooks.length === 0) return;

    const payload: Prisma.InputJsonValue = {
      id: row.id,
      event: event.action,
      createdAt: row.createdAt.toISOString(),
      actorId: event.actorId,
      entityType: event.entityType,
      entityId: event.entityId,
      metadata: (event.metadata ?? null) as Prisma.InputJsonValue,
    };

    await tx.webhookDelivery.createMany({
      data: hooks.map((h) => ({
        webhookId: h.id,
        event: event.action,
        eventId: row.id,
        payload,
        nextAttemptAt: new Date(),
      })),
    });
  }

  // Newest first. `before` is the createdAt of the last row of the page you
  // already have.
  list(query: AuditQuery) {
    const { before, limit, ...filters } = query;
    return this.prisma.auditLog.findMany({
      where: {
        ...filters,
        ...(before ? { createdAt: { lt: new Date(before) } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
