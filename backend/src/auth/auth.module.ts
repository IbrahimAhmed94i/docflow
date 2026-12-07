import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { PrismaRefreshTokenStore } from './prisma-refresh-token.store.js';

@Module({
  imports: [
    AuthenticationModule.forRoot({
      accessToken: { key: process.env.JWT_ACCESS_SECRET!, ttl: '15m' },
    }),
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [CredentialsService, JwtAuth, PrismaRefreshTokenStore],
})
export class AuthModule {}
