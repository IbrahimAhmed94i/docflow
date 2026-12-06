import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { AuthUser } from '../auth/auth.types.js';
import { DocumentsService } from './documents.service.js';
import {
  createDocumentSchema,
  documentIdSchema,
  type CreateDocumentBody,
} from './documents.schemas.js';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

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
}
