import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateTemplateBody } from './workflows.schemas.js';

const withSteps = { steps: { orderBy: { order: 'asc' } } } as const;

@Injectable()
export class WorkflowsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(body: CreateTemplateBody) {
    try {
      // The template and all its steps are saved together, or not at all.
      return await this.prisma.workflowTemplate.create({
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
