import { z } from 'zod';

export const EvidenceSchema = z.object({
  quote: z.string(),
});

export const AcceptanceCriterionSchema = z.object({
  id: z.string().min(1),
  description: z.string(),
  evidence: EvidenceSchema,
});

export const ActionSchema = z.object({
  id: z.string().min(1),
  summary: z.string(),
  description: z.string(),
  ownerName: z.string().nullable(),
  /** Refs ("U3") of the listed Jira users the owner is: one when sure, several when ambiguous, [] otherwise. */
  ownerJiraRefs: z.array(z.string()),
  dueDateText: z.string().nullable(),
  priority: z.enum(['Highest', 'High', 'Medium', 'Low']).nullable(),
  status: z.enum(['confirmed', 'candidate']),
  jiraIssueType: z.enum(['Task', 'Bug']),
  missingInformation: z.array(z.string()),
  acceptanceCriteria: z.array(AcceptanceCriterionSchema),
  evidence: EvidenceSchema,
});

export const DecisionSchema = z.object({
  id: z.string().min(1),
  summary: z.string(),
  description: z.string(),
  context: z.string().nullable(),
  relatedActionIds: z.array(z.string()),
  evidence: EvidenceSchema,
});

export const RiskSchema = z.object({
  id: z.string().min(1),
  description: z.string(),
  impact: z.string().nullable(),
  mitigation: z.string().nullable(),
  ownerName: z.string().nullable(),
  relatedActionIds: z.array(z.string()),
  evidence: EvidenceSchema,
});

export const OpenQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string(),
  context: z.string().nullable(),
  relatedActionSummary: z.string().nullable(),
  ownerName: z.string().nullable(),
  relatedActionIds: z.array(z.string()),
  evidence: EvidenceSchema,
});

/**
 * Verdict on whether the submitted text is a plausible conversation or meeting
 * transcript. Decided by the analysis model itself (no separate agent).
 */
export const InputValidationSchema = z.object({
  status: z.enum(['valid', 'invalid', 'uncertain']),
  reason: z.string().nullable(),
});

export const AnalysisSchema = z.object({
  inputValidation: InputValidationSchema,
  actions: z.array(ActionSchema),
  decisions: z.array(DecisionSchema),
  risks: z.array(RiskSchema),
  openQuestions: z.array(OpenQuestionSchema),
});
