import dotenv from 'dotenv';
import { z } from 'zod';

import { getClaudeModelLimits } from './claude-model-limits.js';

dotenv.config();

const analysisEffortSchema = z.enum(['low', 'medium', 'high', 'xhigh', 'max']);

/** Treat blank env strings as unset so optional Jira config can be omitted. */
const emptyToUndefined = (value) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());
const optionalNonEmptyString = z.preprocess(
  emptyToUndefined,
  z.string().min(1).optional(),
);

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
  TRANSCRIPT_MAX_CHARACTERS: z.coerce
    .number()
    .int()
    .positive()
    .default(100_000),
  TRANSCRIPT_MAX_FILE_SIZE_MB: z.coerce.number().positive().default(1),
  JIRA_BASE_URL: optionalUrl,
  JIRA_EMAIL: optionalNonEmptyString,
  JIRA_API_TOKEN: optionalNonEmptyString,
  JIRA_PROJECT_KEY: optionalNonEmptyString,
});

const parsed = envSchema
  .superRefine((value, ctx) => {
    // Output budget (max_tokens) is capped per model; it is unrelated to the
    // input context window.
    const limits = getClaudeModelLimits(value.CLAUDE_MODEL);
    if (limits && value.CLAUDE_MAX_TOKENS > limits.maxOutputTokens) {
      ctx.addIssue({
        code: 'custom',
        path: ['CLAUDE_MAX_TOKENS'],
        message: `must not exceed ${limits.maxOutputTokens} (maximum output tokens of ${value.CLAUDE_MODEL})`,
      });
    }
  })
  .safeParse(process.env);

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
