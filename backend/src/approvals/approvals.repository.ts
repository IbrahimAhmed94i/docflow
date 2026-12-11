import { ConflictException, Injectable } from '@nestjs/common';
import type { ApprovalDecision, DocumentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

const withSteps = {
  template: { include: { steps: { orderBy: { order: 'asc' } } } },
} as const;

@Injectable()
export class ApprovalsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  findDocument(id: string) {
    return this.prisma.document.findUnique({
      where: { id },
      include: withSteps,
    });
  }

  findPendingDocuments() {
    return this.prisma.document.findMany({
      where: { status: 'IN_REVIEW' },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        description: true,
        ownerId: true,
        createdAt: true,
        updatedAt: true,
        owner: { select: { id: true, name: true } },
        template: {
          select: {
            id: true,
            name: true,
            steps: {
              orderBy: { order: 'asc' },
              select: {
                id: true,
                order: true,
                name: true,
                requiredRole: true,
              },
            },
          },
        },
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          select: {
            versionNumber: true,
            approvals: { select: { stepId: true } },
          },
        },
      },
    });
  }

  findTemplate(id: string) {
    return this.prisma.workflowTemplate.findUnique({ where: { id } });
  }

  latestVersion(documentId: string) {
    return this.prisma.documentVersion.findFirst({
      where: { documentId },
      orderBy: { versionNumber: 'desc' },
    });
  }

  // The steps already decided for one version. A new version starts with none.
  async decidedStepIds(versionId: string): Promise<string[]> {
    const rows = await this.prisma.approval.findMany({
      where: { versionId },
      select: { stepId: true },
    });
    return rows.map((row) => row.stepId);
  }

  listForDocument(documentId: string) {
    return this.prisma.approval.findMany({
      where: { documentId },
      orderBy: { decidedAt: 'asc' },
      include: {
        step: { select: { order: true, name: true } },
        approver: { select: { id: true, name: true, role: true } },
        version: { select: { versionNumber: true } },
      },
    });
  }

  // Moves a draft into review. The status is part of the WHERE clause, so two
  // simultaneous submissions cannot both succeed.
  async submit(
    documentId: string,
    templateId: string,
    actorId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.document.updateMany({
        where: { id: documentId, status: 'DRAFT' },
        data: { status: 'IN_REVIEW', templateId },
      });
      if (count === 0) throw new ConflictException('Document is not a draft');
      await this.audit.record(tx, {
        actorId,
        action: 'document.submitted',
        entityType: 'Document',
        entityId: documentId,
        metadata: { templateId },
      });
    });
  }

  // Saves a decision and the new document status in ONE transaction:
  // either both happen or neither does.
  async decide(input: {
    documentId: string;
    versionId: string;
    stepId: string;
    approverId: string;
    decision: ApprovalDecision;
    comment?: string;
    newStatus: DocumentStatus;
  }) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const approval = await tx.approval.create({
          data: {
            documentId: input.documentId,
            versionId: input.versionId,
            stepId: input.stepId,
            approverId: input.approverId,
            decision: input.decision,
            comment: input.comment,
          },
        });
        const { count } = await tx.document.updateMany({
          where: { id: input.documentId, status: 'IN_REVIEW' },
          data: { status: input.newStatus },
        });
        // Throwing here cancels the whole transaction, including the approval above.
        if (count === 0) {
          throw new ConflictException('Document is not in review');
        }
        await this.audit.record(tx, {
          actorId: input.approverId,
          action: 'approval.decided',
          entityType: 'Document',
          entityId: input.documentId,
          metadata: {
            decision: input.decision,
            stepId: input.stepId,
            versionId: input.versionId,
            newStatus: input.newStatus,
          },
        });
        return approval;
      });
    } catch (error) {
      // The schema allows one decision per step per version.
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('This step was already decided');
      }
      throw error;
    }
  }
}
