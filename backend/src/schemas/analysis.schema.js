import { z } from 'zod';

export const AnalysisSchema = z.object({
  summary: z.string(),
  description: z.string(),
  dueDateText: z.string().nullable(),
  priority: z.enum(['Highest', 'High', 'Medium', 'Low']).nullable(),
  evidence: z.object({
    quote: z.string(),
  }),
});
