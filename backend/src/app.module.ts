import { Module } from '@nestjs/common';
import { AuthorizationModule } from '@nestjs/authorization';
import { LocalDisk, StorageModule } from '@nestjs/storage';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ApprovalsModule } from './approvals/approvals.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { UsersModule } from './users/users.module.js';
import { WorkflowsModule } from './workflows/workflows.module.js';
import { WebhooksModule } from './webhooks/webhooks.module.js';

@Module({
  imports: [
    AuditModule,
    PrismaModule,
    // One private disk for document files. Nothing here is public: files are
    // only served through our own endpoint, after the access check.
    StorageModule.forRoot({
      default: 'files',
      disks: {
        files: new LocalDisk({ root: process.env.STORAGE_ROOT ?? 'storage' }),
      },
    }),
    AuthModule, // authentication first: its guard sets the user that authorization reads
    UsersModule,
    DocumentsModule,
    WorkflowsModule,
    ApprovalsModule,
    WebhooksModule,
    AuthorizationModule.forRoot(),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
