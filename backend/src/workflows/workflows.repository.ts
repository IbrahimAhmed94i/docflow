import { ConflictException, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateTemplateBody } from './workflows.schemas.js';

const withSteps = { steps: { orderBy: { order: 'asc' } } } as const;

@Injectable()
export class WorkflowsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(actorId: string, body: CreateTemplateBody) {
    try {
      // The template, its steps and its audit row are saved together, or not
      // at all.
      return await this.prisma.$transaction(async (tx) => {
        const template = await tx.workflowTemplate.create({
          data: {
            name: body.name,
            steps: {
              create: body.steps.map((step, index) => ({
                order: index + 1,
                name: step.name,
                requiredRole: step.requiredRole,
              })),
            },
          },
          include: withSteps,
        });
        await this.audit.record(tx, {
          actorId,
          action: 'workflow_template.created',
          entityType: 'WorkflowTemplate',
          entityId: template.id,
          metadata: { name: template.name, steps: template.steps.length },
        });
        return template;
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('A template with this name already exists');
      }
      throw error;
    }
  }

  list() {
    return this.prisma.workflowTemplate.findMany({
      include: withSteps,
      orderBy: { createdAt: 'asc' },
    });
  }

  findById(id: string) {
    return this.prisma.workflowTemplate.findUnique({
      where: { id },
      include: withSteps,
    });
  }
}
