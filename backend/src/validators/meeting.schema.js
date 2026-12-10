import { z } from 'zod';
import { TRANSCRIPT_MAX_LENGTH } from '../constants/transcript.js';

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
    })
    .refine((value) => value.length <= TRANSCRIPT_MAX_LENGTH, {
      message: `Transcript must be at most ${TRANSCRIPT_MAX_LENGTH} characters.`,
    }),
});
