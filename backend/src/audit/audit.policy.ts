import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/auth.types.js';

// Who may read the audit log. Only admins.
@Policy()
export class AuditPolicy {
  read(user: AuthUser | null) {
    return user?.role === 'ADMIN';
  }
}
