import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { Role } from '@prisma/client';
import type { AuthUser } from '../auth/auth.types.js';

const userSelect = { id: true, email: true, name: true, role: true } as const;

@Injectable()
export class UsersRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list(): Promise<AuthUser[]> {
    return this.prisma.user.findMany({
      select: userSelect,
      orderBy: { createdAt: 'asc' },
    });
  }

  async updateRole(
    id: string,
    role: Role,
    actorId: string,
  ): Promise<AuthUser> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const before = await tx.user.findUnique({
          where: { id },
          select: { role: true },
        });
        const user = await tx.user.update({
          where: { id },
          data: { role },
          select: userSelect,
        });
        await this.audit.record(tx, {
          actorId,
          action: 'user.role_changed',
          entityType: 'User',
          entityId: id,
          metadata: { from: before?.role ?? null, to: role },
        });
        return user;
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2025') {
        throw new NotFoundException('User not found');
      }
      throw error;
    }
  }

  findById(id: string): Promise<AuthUser | null> {
    return this.prisma.user.findUnique({ where: { id }, select: userSelect });
  }

  // The password hash never leaves the repository except through this method.
  async findCredentials(
    email: string,
  ): Promise<{ user: AuthUser; passwordHash: string } | null> {
    const row = await this.prisma.user.findUnique({ where: { email } });
    if (!row) return null;
    const { passwordHash, ...user } = row;
    return {
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      passwordHash,
    };
  }

  async create(
    email: string,
    name: string,
    passwordHash: string,
  ): Promise<AuthUser> {
    try {
      // The role is never taken from the request: new accounts are always EMPLOYEE.
      return await this.prisma.user.create({
        data: { email, name, passwordHash },
        select: userSelect,
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
  }
}
