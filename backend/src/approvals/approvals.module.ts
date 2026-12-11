import { Module } from '@nestjs/common';
import {
  ApprovalsController,
  PendingApprovalsController,
} from './approvals.controller.js';
import { ApprovalsRepository } from './approvals.repository.js';
import { ApprovalsService } from './approvals.service.js';

@Module({
  controllers: [ApprovalsController, PendingApprovalsController],
  providers: [ApprovalsService, ApprovalsRepository],
})
export class ApprovalsModule {}
