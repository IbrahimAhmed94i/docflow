import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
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
  constructor(private readonly prisma: PrismaService) {}

  create(ownerId: string, body: CreateDocumentBody) {
    return this.prisma.document.create({
      data: { ownerId, title: body.title, description: body.description },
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

  createVersion(data: NewVersion) {
    return this.prisma.documentVersion.create({ data });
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
