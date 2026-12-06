import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { DocumentsRepository } from './documents.repository.js';
import type { CreateDocumentBody } from './documents.schemas.js';

@Injectable()
export class DocumentsService {
  constructor(private readonly documents: DocumentsRepository) {}

  create(user: AuthUser, body: CreateDocumentBody) {
    return this.documents.create(user.id, body);
  }

  listMine(user: AuthUser) {
    return this.documents.listByOwner(user.id);
  }

  async getOne(user: AuthUser, id: string) {
    const doc = await this.documents.findById(id);
    if (!doc) throw new NotFoundException('Document not found');
    // The owner can always read it. Reviewers, managers and admins can too,
    // because they need to see a document to approve it. Other employees cannot.
    if (doc.ownerId !== user.id && user.role === 'EMPLOYEE') {
      throw new ForbiddenException('You cannot access this document');
    }
    return doc;
  }
}
