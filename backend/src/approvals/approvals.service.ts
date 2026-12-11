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

  async pending(user: AuthUser) {
    const documents = await this.approvals.findPendingDocuments();
    return documents.flatMap((document) => {
      const [latestVersion] = document.versions;
      if (!document.template || !latestVersion) return [];

      const decidedStepIds = new Set(
        latestVersion.approvals.map((approval) => approval.stepId),
      );
      const currentStep = document.template.steps.find(
        (step) => !decidedStepIds.has(step.id),
      );
      if (!currentStep || currentStep.requiredRole !== user.role) return [];

      return [
        {
          id: document.id,
          title: document.title,
          description: document.description,
          ownerId: document.ownerId,
          owner: document.owner,
          createdAt: document.createdAt,
          updatedAt: document.updatedAt,
          template: {
            id: document.template.id,
            name: document.template.name,
          },
          versionNumber: latestVersion.versionNumber,
          currentStep,
        },
      ];
    });
  }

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
    await this.approvals.submit(documentId, templateId, user.id);
    return this.approvals.findDocument(documentId);
  }

  async decide(user: AuthUser, documentId: string, body: DecisionBody) {
    const doc = await this.approvals.findDocument(documentId);
    if (!doc) throw new NotFoundException('Document not found');
    if (doc.status !== 'IN_REVIEW' || !doc.template) {
      throw new ConflictException('Document is not in review');
    }
    // Separation of duties: nobody decides on their own document.
    if (doc.ownerId === user.id) {
      throw new ForbiddenException('You cannot decide on your own document');
    }

    const version = await this.approvals.latestVersion(documentId);
    if (!version) throw new ConflictException('Document has no file');

    // The current step is computed, never stored: it is the first step of the
    // template with no decision yet for this version.
    const decided = await this.approvals.decidedStepIds(version.id);
    const remaining = doc.template.steps.filter((s) => !decided.includes(s.id));
    const current = remaining[0];
    if (!current) throw new ConflictException('All steps are already decided');

    // The role must match exactly: being an admin does not approve a step.
    if (user.role !== current.requiredRole) {
      throw new ForbiddenException(
        `This step needs the ${current.requiredRole} role`,
      );
    }

    // A rejection ends the review. An approval ends it only on the last step.
    const isLastStep = remaining.length === 1;
    const newStatus =
      body.decision === 'REJECTED'
        ? 'REJECTED'
        : isLastStep
          ? 'APPROVED'
          : 'IN_REVIEW';

    await this.approvals.decide({
      documentId,
      versionId: version.id,
      stepId: current.id,
      approverId: user.id,
      decision: body.decision,
      comment: body.comment,
      newStatus,
    });
    return this.approvals.findDocument(documentId);
  }

  // The decision history of a document: who decided what, on which version.
  async history(user: AuthUser, documentId: string) {
    const doc = await this.approvals.findDocument(documentId);
    if (!doc) throw new NotFoundException('Document not found');
    // Same access rule as reading the document itself.
    if (doc.ownerId !== user.id && user.role === 'EMPLOYEE') {
      throw new ForbiddenException('You cannot access this document');
    }
    return this.approvals.listForDocument(documentId);
  }
}
