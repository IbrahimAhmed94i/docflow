import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { Can } from '@nestjs/authorization';
import { AuditPolicy } from './audit.policy.js';
import { auditQuerySchema, type AuditQuery } from './audit.schemas.js';
import { AuditService } from './audit.service.js';

@ApiBearerAuth()
@Controller('audit-log')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @Can(AuditPolicy, 'read')
  list(@Query({ schema: auditQuerySchema }) query: AuditQuery) {
    return this.audit.list(query);
  }
}
