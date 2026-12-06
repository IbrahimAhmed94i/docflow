import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/auth.types.js';

// Who may manage approval templates. Only admins create them.
@Policy()
export class WorkflowsPolicy {
  create(user: AuthUser | null) {
    return user?.role === 'ADMIN';
  }
}
