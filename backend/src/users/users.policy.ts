import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/auth.types.js';

// Who may manage users. Only admins; every other role is denied.
@Policy()
export class UsersPolicy {
  list(user: AuthUser | null) {
    return user?.role === 'ADMIN';
  }

  changeRole(user: AuthUser | null) {
    return user?.role === 'ADMIN';
  }
}
