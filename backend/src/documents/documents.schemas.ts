import { z } from 'zod';

export const documentIdSchema = z.uuid();

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
});
export type CreateDocumentBody = z.infer<typeof createDocumentSchema>;

export const versionNumberSchema = z.coerce.number().int().min(1);
