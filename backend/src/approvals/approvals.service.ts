import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { ApprovalsRepository } from './approvals.repository.js';
import type { DecisionBody } from './approvals.schemas.js';

@Injectable()
export class ApprovalsService {
  constructor(private readonly approvals: ApprovalsRepository) {}

  async submit(user: AuthUser, documentId: string, templateId: string) {
    const doc = await this.approvals.findDocument(documentId);
    if (!doc) throw new NotFoundException('Document not found');
    if (doc.ownerId !== user.id) {
      throw new ForbiddenException('Only the owner can submit a document');
    }
    if (doc.status !== 'DRAFT') {
      throw new ConflictException('Document is not a draft');
    }
    const template = await this.approvals.findTemplate(templateId);
    if (!template) throw new NotFoundException('Template not found');
    // There must be a file to review.
    const version = await this.approvals.latestVersion(documentId);
    if (!version) {
      throw new ConflictException('Upload a file before submitting');
    }
    await this.approvals.submit(documentId, templateId);
    return this.approvals.findDocument(documentId);
  }
