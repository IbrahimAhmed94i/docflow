import type { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from './audit.service.js';

function setup(hooks: { id: string }[] = []) {
  const row = {
    id: 'event-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  const tx = {
    auditLog: { create: vi.fn().mockResolvedValue(row) },
    webhook: { findMany: vi.fn().mockResolvedValue(hooks) },
    webhookDelivery: {
      createMany: vi.fn().mockResolvedValue({ count: hooks.length }),
    },
  };
  const prisma = {
    auditLog: { findMany: vi.fn().mockResolvedValue([row]) },
  };
  const service = new AuditService(prisma as unknown as PrismaService);
  return { prisma, service, tx };
}

describe('AuditService.record', () => {
  it('creates an audit row and skips delivery creation when no hooks match', async () => {
    const { service, tx } = setup();
    const event = {
      actorId: 'user-1',
      action: 'document.created',
      entityType: 'Document',
      entityId: 'doc-1',
    };

    await service.record(tx as unknown as Prisma.TransactionClient, event);

    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining(event),
    });
    expect(tx.webhook.findMany).toHaveBeenCalledWith({
      where: {
        active: true,
        OR: [{ events: { isEmpty: true } }, { events: { has: event.action } }],
      },
      select: { id: true },
    });
    expect(tx.webhookDelivery.createMany).not.toHaveBeenCalled();
  });

  it('queues a delivery for each matching hook with the audit event payload', async () => {
    const { service, tx } = setup([{ id: 'hook-1' }, { id: 'hook-2' }]);
    const event = {
      actorId: 'user-1',
      action: 'document.created',
      entityType: 'Document',
      entityId: 'doc-1',
      metadata: { source: 'test' },
    };

    await service.record(tx as unknown as Prisma.TransactionClient, event);

    expect(tx.webhookDelivery.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          webhookId: 'hook-1',
          event: event.action,
          eventId: 'event-1',
          nextAttemptAt: expect.any(Date),
          payload: {
            id: 'event-1',
            event: event.action,
            createdAt: '2026-01-01T00:00:00.000Z',
            actorId: event.actorId,
            entityType: event.entityType,
            entityId: event.entityId,
            metadata: event.metadata,
          },
        }),
        expect.objectContaining({
          webhookId: 'hook-2',
          event: event.action,
          eventId: 'event-1',
        }),
      ],
    });
  });
});

describe('AuditService.list', () => {
  it('applies filters, cursor, newest-first order, and requested limit', async () => {
    const { prisma, service } = setup();
    const before = '2026-01-02T03:04:05.000Z';

    await service.list({
      action: 'document.created',
      actorId: 'user-1',
      before,
      limit: 10,
    });

    expect(prisma.auditLog.findMany).toHaveBeenCalledWith({
      where: {
        action: 'document.created',
        actorId: 'user-1',
        createdAt: { lt: new Date(before) },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
  });
});
