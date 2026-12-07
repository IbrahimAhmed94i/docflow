import { ApiBearerAuth } from '@nestjs/swagger';
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { UsersPolicy } from './users.policy.js';
import { UsersRepository } from './users.repository.js';
import {
  changeRoleSchema,
  userIdSchema,
  type ChangeRoleBody,
} from './users.schemas.js';

@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersRepository) {}

  @Get()
  @Can(UsersPolicy, 'list')
  list() {
    return this.users.list();
  }

  @Patch(':id/role')
  @Can(UsersPolicy, 'changeRole')
  changeRole(
    @Param('id', { schema: userIdSchema }) id: string,
    @Body({ schema: changeRoleSchema }) body: ChangeRoleBody,
    @CurrentUser('id') actorId: string,
  ) {
    // Stops an admin from locking everyone out by demoting themselves.
    if (id === actorId) {
      throw new ForbiddenException('You cannot change your own role');
    }
    return this.users.updateRole(id, body.role, actorId);
  }
}
