import { Module } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { UsersPolicy } from './users.policy.js';
import { UsersRepository } from './users.repository.js';

@Module({
  controllers: [UsersController],
  providers: [UsersRepository, UsersPolicy],
  exports: [UsersRepository],
})
export class UsersModule {}
