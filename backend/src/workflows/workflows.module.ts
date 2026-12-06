import { Module } from '@nestjs/common';
import { WorkflowsController } from './workflows.controller.js';
import { WorkflowsPolicy } from './workflows.policy.js';
import { WorkflowsRepository } from './workflows.repository.js';
import { WorkflowsService } from './workflows.service.js';

@Module({
  controllers: [WorkflowsController],
  providers: [WorkflowsService, WorkflowsRepository, WorkflowsPolicy],
  exports: [WorkflowsRepository],
})
export class WorkflowsModule {}
