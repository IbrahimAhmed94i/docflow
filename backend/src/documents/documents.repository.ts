import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { CreateDocumentBody } from './documents.schemas.js';

export interface NewVersion {
  documentId: string;
  versionNumber: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  storagePath: string;
  uploadedById: string;
}

@Injectable()
export class DocumentsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  create(ownerId: string, body: CreateDocumentBody) {
    return this.prisma.$transaction(async (tx) => {
      const document = await tx.document.create({
        data: { ownerId, title: body.title, description: body.description },
      });
      await this.audit.record(tx, {
        actorId: ownerId,
        action: 'document.created',
        entityType: 'Document',
        entityId: document.id,
      });
      return document;
    });
  }

  listByOwner(ownerId: string) {
    return this.prisma.document.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
  }

  findById(id: string) {
    return this.prisma.document.findUnique({ where: { id } });
  }

  async lastVersionNumber(documentId: string): Promise<number> {
    const last = await this.prisma.documentVersion.findFirst({
      where: { documentId },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });
    return last?.versionNumber ?? 0;
  }

  // One transaction: the status check, the move back to draft and the new version.
  createVersion(data: NewVersion) {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.document.updateMany({
        where: { id: data.documentId, status: { in: ['DRAFT', 'REJECTED'] } },
        data: { status: 'DRAFT' },
      });
      if (count === 0) {
        throw new ConflictException('This document can no longer get a new version');
      }
      const version = await tx.documentVersion.create({ data });
      await this.audit.record(tx, {
        actorId: data.uploadedById,
        action: 'document.version_uploaded',
        entityType: 'Document',
        entityId: data.documentId,
        metadata: { versionNumber: data.versionNumber, sha256: data.sha256 },
      });
      return version;
    });
  }

  listVersions(documentId: string) {
    return this.prisma.documentVersion.findMany({
      where: { documentId },
      orderBy: { versionNumber: 'asc' },
    });
  }

  findVersion(documentId: string, versionNumber: number) {
    return this.prisma.documentVersion.findUnique({
      where: { documentId_versionNumber: { documentId, versionNumber } },
    });
  }
}
