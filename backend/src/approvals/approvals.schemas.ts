import { z } from 'zod';

// Submitting a document for review: the owner picks the approval template.
export const submitSchema = z.object({
  templateId: z.uuid(),
});
export type SubmitBody = z.infer<typeof submitSchema>;

// One decision on the current step. A rejection must say why.
export const decisionSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    comment: z.string().trim().min(1).max(2000).optional(),
  })
  .refine((body) => body.decision !== 'REJECTED' || body.comment !== undefined, {
    path: ['comment'],
    message: 'A reason is required when rejecting',
  });
export type DecisionBody = z.infer<typeof decisionSchema>;
