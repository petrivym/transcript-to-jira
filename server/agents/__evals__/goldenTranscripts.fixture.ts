export interface GoldenTranscriptCase {
  readonly id: string
  readonly name: string
  readonly transcript: string
  readonly expectedMinTickets: number
  readonly expectedMaxTickets: number
  readonly mustIncludeTopics: readonly string[]
  readonly mustExcludeTopics: readonly string[]
}

export const GOLDEN_TRANSCRIPT_CASES: readonly GoldenTranscriptCase[] = [
  {
    id: 'sprint-planning-standard',
    name: 'Standard Sprint Planning with 2 Stories and 1 Bug',
    transcript: `Sprint 14 Planning Transcript
PM (Elena): First item: customers asked for CSV export on the billing invoices table so finance teams can download monthly statements.
Backend (Liam): I will build GET /api/invoices/export?format=csv streaming UTF-8 CSV rows with invoice ID, date, amount, and status. High priority Story.
Frontend (Nora): Second item: on Safari iOS, the date range picker modal closes immediately when tapping the month dropdown. That is a High priority Bug we need to fix today.
Backend (Liam): Third item: let's add a healthcheck ping for our Redis cluster on /api/health/redis with a 2-second timeout. Medium priority Task.`,
    expectedMinTickets: 3,
    expectedMaxTickets: 3,
    mustIncludeTopics: ['csv', 'safari', 'redis'],
    mustExcludeTopics: ['graphql', 'kubernetes'],
  },
  {
    id: 'watercooler-zero-tasks',
    name: 'Noisy Watercooler Chat with Zero Actionable Engineering Tasks',
    transcript: `Pre-Meeting Coffee Chat
Alex: Hey everyone, how was the weekend?
Sam: Pretty good! Watched the football match on Sunday and tried a new coffee shop downtown.
Alex: Nice! By the way, no new engineering tasks from product today, we are just waiting on the Q3 executive presentation next week.`,
    expectedMinTickets: 0,
    expectedMaxTickets: 0,
    mustIncludeTopics: [],
    mustExcludeTopics: ['coffee', 'football'],
  },
  {
    id: 'architecture-debate-with-rejected-idea',
    name: 'Architecture Debate Where One Proposal Is Explicitly Rejected',
    transcript: `Architecture Sync
Dev 1 (Marcus): Should we migrate our PostgreSQL database to MongoDB this week?
Tech Lead (Priya): No, let's explicitly reject migrating to MongoDB—it would delay the release by a month and we don't need document storage.
Dev 1 (Marcus): Fair point, we won't touch MongoDB. Instead, let's add a composite index on (organization_id, created_at) in thePostgreSQL events table to speed up dashboard queries.
Tech Lead (Priya): Agreed! Create a High priority Task for adding the composite index on (organization_id, created_at).`,
    expectedMinTickets: 1,
    expectedMaxTickets: 1,
    mustIncludeTopics: ['index'],
    mustExcludeTopics: ['mongodb'],
  },
]
