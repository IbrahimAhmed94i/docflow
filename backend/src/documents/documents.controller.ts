import { ApiBearerAuth } from '@nestjs/swagger';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  serveFile,
  StorageDisk,
  uploadToDisk,
  type StoredUpload,
} from '@nestjs/storage';
import type { Request, Response } from 'express';
import type { AuthUser } from '../auth/auth.types.js';
import { DocumentsService } from './documents.service.js';
import {
  createDocumentSchema,
  documentIdSchema,
  versionNumberSchema,
  type CreateDocumentBody,
} from './documents.schemas.js';
import { ALLOWED_TYPES, MAX_FILE_SIZE } from './upload-rules.js';

@ApiBearerAuth()
@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documents: DocumentsService,
    // The default disk, `files`: used to send a stored file back to the client
    private readonly files: StorageDisk,
  ) {}

  @Post()
  @Can.Anyone()
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createDocumentSchema }) body: CreateDocumentBody,
  ) {
    return this.documents.create(user, body);
  }

  @Get()
  @Can.Anyone()
  listMine(@CurrentUser() user: AuthUser) {
    return this.documents.listMine(user);
  }

  @Get(':id')
  @Can.Anyone()
  getOne(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: documentIdSchema }) id: string,
  ) {
    return this.documents.getOne(user, id);
  }

  @Post(':id/versions')
  @Can.Anyone()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: uploadToDisk({ contentTypes: ALLOWED_TYPES }),
      limits: { fileSize: MAX_FILE_SIZE, files: 1 },
    }),
  )
  uploadVersion(
    @CurrentUser() user: AuthUser,
    // No schema here: the file is already stored when pipes run, and the service
    // deletes it if the document is not found, so a bad id cannot leave a file behind.
    @Param('id') id: string,
    @UploadedFile() file: StoredUpload | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Attach the file as the "file" field');
    }
    return this.documents.uploadVersion(user, id, file);
  }

  @Get(':id/versions')
  @Can.Anyone()
  listVersions(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: documentIdSchema }) id: string,
  ) {
    return this.documents.listVersions(user, id);
  }

  @Get(':id/versions/:number/file')
  @Can.Anyone()
  async download(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: documentIdSchema }) id: string,
    @Param('number', { schema: versionNumberSchema }) number: number,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // The access check runs first: no one gets a file of a document they cannot read.
    const version = await this.documents.getVersion(user, id, number);
    return serveFile(this.files, version.storagePath, {
      req,
      res,
      disposition: 'attachment',
      filename: version.fileName,
    });
  }
}
