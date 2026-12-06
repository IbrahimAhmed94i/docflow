import { z } from 'zod';

export const templateIdSchema = z.uuid();

// An employee cannot approve anything, so a step needs one of the higher roles.
const approverRole = z.enum(['REVIEWER', 'MANAGER', 'ADMIN']);

const stepSchema = z.object({
  name: z.string().trim().min(1).max(100),
  requiredRole: approverRole,
});

// The order of a step is its position in the list, so it can never have gaps or duplicates.
export const createTemplateSchema = z.object({
  name: z.string().trim().min(1).max(100),
  steps: z.array(stepSchema).min(1).max(10),
});
export type CreateTemplateBody = z.infer<typeof createTemplateSchema>;
