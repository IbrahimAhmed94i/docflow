import { createHash } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StorageDisk, type StoredUpload } from '@nestjs/storage';
import type { AuthUser } from '../auth/auth.types.js';
import { DocumentsRepository } from './documents.repository.js';
import type { CreateDocumentBody } from './documents.schemas.js';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly documents: DocumentsRepository,
    // No name: the default disk, `files`
    private readonly files: StorageDisk,
  ) {}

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

  async listVersions(user: AuthUser, id: string) {
    await this.getOne(user, id); // same access rule as reading the document
    return this.documents.listVersions(id);
  }

  async getVersion(user: AuthUser, id: string, versionNumber: number) {
    await this.getOne(user, id);
    const version = await this.documents.findVersion(id, versionNumber);
    if (!version) throw new NotFoundException('Version not found');
    return version;
  }

  async uploadVersion(user: AuthUser, id: string, file: StoredUpload) {
    try {
      const doc = await this.documents.findById(id);
      if (!doc) throw new NotFoundException('Document not found');
      if (doc.ownerId !== user.id) {
        throw new ForbiddenException('Only the owner can upload versions');
      }
      // A draft takes a new version. So does a rejected document: the new
      // version sends it back to draft. In review or approved, the file is locked.
      if (doc.status !== 'DRAFT' && doc.status !== 'REJECTED') {
        throw new ConflictException('This document can no longer get a new version');
      }

      const sha256 = await this.hashFile(file.key);
      const versionNumber = (await this.documents.lastVersionNumber(id)) + 1;
      return await this.documents.createVersion({
        documentId: id,
        versionNumber,
        fileName: file.originalname,
        mimeType: file.contentType, // detected from the bytes, not the client's claim
        sizeBytes: file.size,
        sha256,
        storagePath: file.key,
        uploadedById: user.id,
      });
    } catch (error) {
      // The upload is already stored when the checks run: don't leave it behind.
      await this.files.delete(file.key);
      throw error;
    }
  }

  // The SHA-256 lets anyone later prove the file was not changed.
  private async hashFile(key: string): Promise<string> {
    const { body } = await this.files.get(key);
    const hash = createHash('sha256');
    for await (const chunk of body) hash.update(chunk as Buffer);
    return hash.digest('hex');
  }
}
