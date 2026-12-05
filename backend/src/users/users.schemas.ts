import { z } from 'zod';

export const userIdSchema = z.uuid();

export const changeRoleSchema = z.object({
  role: z.enum(['EMPLOYEE', 'REVIEWER', 'MANAGER', 'ADMIN']),
});
export type ChangeRoleBody = z.infer<typeof changeRoleSchema>;
