import { z } from 'zod';

export const analyzeMeetingSchema = z.object({
  transcript: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? 'Transcript is required.'
          : 'Transcript must be a string.',
    })
    .refine((value) => value.trim().length > 0, {
      message: 'Transcript must not be empty.',
    }),
});
