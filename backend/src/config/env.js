import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const analysisEffortSchema = z.enum(['low', 'medium', 'high', 'xhigh', 'max']);

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  FRONTEND_ORIGIN: z.string().url(),
  ANTHROPIC_API_KEY: z.string().min(1, 'ANTHROPIC_API_KEY is required.'),
  CLAUDE_MODEL: z.string().min(1).default('claude-haiku-5-5'),
  CLAUDE_MAX_TOKENS: z.coerce.number().int().positive().default(32_768),
  CLAUDE_ANALYSIS_EFFORT: analysisEffortSchema.default('medium'),
  CLAUDE_PREVALIDATION_MODEL: z.string().min(1).default('claude-haiku-5-5'),
  CLAUDE_PREVALIDATION_MAX_TOKENS: z.coerce
    .number()
    .int()
    .positive()
    .default(256),
  TRANSCRIPT_MAX_CHARACTERS: z.coerce
    .number()
    .int()
    .positive()
    .default(100_000),
  TRANSCRIPT_MAX_FILE_SIZE_MB: z.coerce.number().positive().default(1),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

const transcriptMaxFileSizeBytes = Math.round(
  parsed.data.TRANSCRIPT_MAX_FILE_SIZE_MB * 1024 * 1024,
);

export const env = {
  ...parsed.data,
  TRANSCRIPT_MAX_FILE_SIZE_BYTES: transcriptMaxFileSizeBytes,
};
