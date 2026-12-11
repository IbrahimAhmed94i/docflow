import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { AuthUser } from '../auth/auth.types.js';
import { documentIdSchema } from '../documents/documents.schemas.js';
import { ApprovalsService } from './approvals.service.js';
import {
  decisionSchema,
  submitSchema,
  type DecisionBody,
  type SubmitBody,
} from './approvals.schemas.js';

@ApiBearerAuth()
@Controller('documents')
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Post(':id/submit')
  @HttpCode(200)
  @Can.Anyone()
  submit(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: documentIdSchema }) id: string,
    @Body({ schema: submitSchema }) body: SubmitBody,
  ) {
    return this.approvals.submit(user, id, body.templateId);
  }

  @Post(':id/decision')
  @HttpCode(200)
  @Can.Anyone()
  decide(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: documentIdSchema }) id: string,
    @Body({ schema: decisionSchema }) body: DecisionBody,
  ) {
    return this.approvals.decide(user, id, body);
  }

  @Get(':id/approvals')
  @Can.Anyone()
  history(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: documentIdSchema }) id: string,
  ) {
    return this.approvals.history(user, id);
  }
}

@ApiBearerAuth()
@Controller('approvals')
export class PendingApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Get('pending')
  @Can.Anyone()
  @ApiOperation({
    summary: 'List documents awaiting the current user role',
    description:
      'Returns in-review documents whose next undecided step requires the current user role.',
  })
  @ApiOkResponse({ description: 'Documents pending the current user role' })
  pending(@CurrentUser() user: AuthUser) {
    return this.approvals.pending(user);
  }
}
