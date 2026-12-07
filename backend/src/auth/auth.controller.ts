import { Can } from '@nestjs/authorization';
import { ApiBearerAuth } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { CurrentUser, Public, TokenService } from '@nestjs/authentication';
import { CredentialsService } from './credentials.service.js';
import {
  loginSchema,
  refreshSchema,
  registerSchema,
  type LoginBody,
  type RefreshBody,
  type RegisterBody,
} from './auth.schemas.js';
import type { AuthUser } from './auth.types.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
  ) {}

  @Public()
  @Post('register')
  register(@Body({ schema: registerSchema }) body: RegisterBody) {
    return this.credentials.register(body.email, body.name, body.password);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: loginSchema }) body: LoginBody) {
    const user = await this.credentials.verify(body.email, body.password);
    // Same answer for a wrong password and an unknown email.
    if (!user) throw new UnauthorizedException('Invalid email or password');
    return this.tokens.issue(user.id, { method: 'password' });
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body({ schema: refreshSchema }) body: RefreshBody) {
    return this.tokens.refresh(body.refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Body({ schema: refreshSchema }) body: RefreshBody) {
    await this.tokens.revoke(body.refreshToken);
  }

  @ApiBearerAuth()
  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
