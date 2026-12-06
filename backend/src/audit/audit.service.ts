import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export type AuditEvent = {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
};

@Injectable()
export class AuditService {
  /**
   * Writes one audit row using the caller's transaction client, so the change
   * and its audit row commit or roll back together.
   */
  async record(tx: Prisma.TransactionClient, event: AuditEvent): Promise<void> {
    await tx.auditLog.create({
      data: {
        actorId: event.actorId,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId,
        metadata: event.metadata,
      },
    });
  }
}
