import { Injectable, NotFoundException } from '@nestjs/common';
import { WorkflowsRepository } from './workflows.repository.js';
import type { CreateTemplateBody } from './workflows.schemas.js';

@Injectable()
export class WorkflowsService {
  constructor(private readonly workflows: WorkflowsRepository) {}

  create(actorId: string, body: CreateTemplateBody) {
    return this.workflows.create(actorId, body);
  }

  list() {
    return this.workflows.list();
  }

  async getOne(id: string) {
    const template = await this.workflows.findById(id);
    if (!template) throw new NotFoundException('Template not found');
    return template;
  }
}
