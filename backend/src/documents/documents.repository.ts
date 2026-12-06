import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateDocumentBody } from './documents.schemas.js';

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
}
