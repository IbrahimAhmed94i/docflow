import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { WorkflowsPolicy } from './workflows.policy.js';
import { WorkflowsService } from './workflows.service.js';
import {
  createTemplateSchema,
  templateIdSchema,
  type CreateTemplateBody,
} from './workflows.schemas.js';

@ApiBearerAuth()
@Controller('workflow-templates')
export class WorkflowsController {
  constructor(private readonly workflows: WorkflowsService) {}

  @Post()
  @Can(WorkflowsPolicy, 'create')
  create(
    @CurrentUser('id') actorId: string,
    @Body({ schema: createTemplateSchema }) body: CreateTemplateBody,
  ) {
    return this.workflows.create(actorId, body);
  }

  @Get()
  @Can.Anyone()
  list() {
    return this.workflows.list();
  }

  @Get(':id')
  @Can.Anyone()
  getOne(@Param('id', { schema: templateIdSchema }) id: string) {
    return this.workflows.getOne(id);
  }
}
