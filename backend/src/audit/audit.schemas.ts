import { z } from 'zod';

export const auditQuerySchema = z.object({
  entityType: z.string().min(1).max(50).optional(),
  entityId: z.string().min(1).max(100).optional(),
  actorId: z.uuid().optional(),
  action: z.string().min(1).max(100).optional(),
  // The createdAt of the last row you got, to read the next (older) page.
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type AuditQuery = z.infer<typeof auditQuerySchema>;
