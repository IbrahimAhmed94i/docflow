import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../auth/auth.types.js';

// Who may manage webhooks. Only admins: a webhook sends audit data out.
@Policy()
export class WebhooksPolicy {
  manage(user: AuthUser | null) {
    return user?.role === 'ADMIN';
  }
}
