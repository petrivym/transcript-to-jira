import { z } from 'zod';

export const TranscriptPrevalidationSchema = z.object({
  status: z.enum(['valid', 'invalid', 'uncertain']),
  reason: z.string().nullable(),
});
