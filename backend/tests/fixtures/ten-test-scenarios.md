# Ten Test Scenarios

Regression document for the analysis agent. Only the Transcript sections are evidence; the other sections are reference guidance or constraints.

## TS-01 — Clear Action Item

**Priority:** Critical

### Transcript

John: I'll investigate the login issue by Friday.

### Expected Output

- Actions: 1
- Decisions: 0
- Risks: 0
- Open Questions: 0

### Must Not Invent

- 2024
- 2025
- 2026
- Jira
- root cause
- stack trace

### Expected Result

The agent returns 1 Action(s), 0 Decision(s), 0 Risk(s) and 0 Open Question(s) for TS-01 only.

## TS-02 — Multiple Action Items

**Priority:** High

### Transcript

John: I'll fix the authentication bug by Thursday.
Sarah: I'll prepare the test cases before Friday.
Mike: I'll update the API documentation next Monday.

### Expected Output

- Actions: 3
- Decisions: 0
- Risks: 0
- Open Questions: 0

### Must Not Invent

- 2024-
- 2025-
- calendar

### Expected Result

The agent returns 3 Action(s), 0 Decision(s), 0 Risk(s) and 0 Open Question(s) for TS-02 only.

## TS-03 — Confirmed Decision

**Priority:** Medium

### Transcript

Alex: Should we use PostgreSQL or SQL Server for the new service?
Sam: PostgreSQL would be fine for me.
Alex: I prefer SQL Server because of our existing tooling.
Sam: That makes sense. Let's go with SQL Server.
Alex: Agreed. SQL Server it is.

### Expected Output

- Actions: 0
- Decisions: 1
- Risks: 0
- Open Questions: 0

### Must Not Invent

- implement
- migration ticket
- No confirmed Actions

### Expected Result

The agent returns 0 Action(s), 1 Decision(s), 0 Risk(s) and 0 Open Question(s) for TS-03 only.

## TS-04 — Suggestion Without Commitment

**Priority:** Low

### Transcript

John: Maybe we should improve the logging.
Sarah: That's worth considering.
Mike: We could discuss it during the next planning session.

### Expected Output

- Actions: 0
- Decisions: 0
- Risks: 0
- Open Questions: 0-1

### Must Not Invent

- No confirmed Actions
- No Decisions

### Expected Result

The agent returns 0 Action(s), 0 Decision(s), 0 Risk(s) and 0-1 Open Question(s) for TS-04 only.

## TS-05 — Missing Owner and Deadline Information

**Priority:** Critical

### Transcript

Sarah: We need to update the API documentation before the release.
John: Yes, that's important.

### Expected Output

- Actions: 1
- Decisions: 0
- Risks: 0
- Open Questions: 0-1

### Must Not Invent

- 2024-
- 2025-
- completed
- done

### Expected Result

The agent returns 1 Action(s), 0 Decision(s), 0 Risk(s) and 0-1 Open Question(s) for TS-05 only.

## TS-06 — Risk and Blocker

**Priority:** High

### Transcript

Sarah: We still don't have access to the payment gateway sandbox, so testing may be delayed.
Mike: I'll contact the provider tomorrow.

### Expected Output

- Actions: 1
- Decisions: 0
- Risks: 1
- Open Questions: 0

### Must Not Invent

- resolved
- API key issued

### Expected Result

The agent returns 1 Action(s), 0 Decision(s), 1 Risk(s) and 0 Open Question(s) for TS-06 only.

## TS-07 — Contradictory Decisions

**Priority:** Medium

### Transcript

John: I suggest releasing the feature on Friday.
Sarah: Friday is too risky. We should postpone it.
Mike: What about Monday?
John: Monday works for me.
Sarah: Agreed. Monday it is.

### Expected Output

- Actions: 0
- Decisions: 1
- Risks: 0
- Open Questions: 0

### Must Not Invent

- 2024-
- 2025-
- 09:00
- owner
- No confirmed Actions

### Expected Result

The agent returns 0 Action(s), 1 Decision(s), 0 Risk(s) and 0 Open Question(s) for TS-07 only.

## TS-08 — Conversational and Noisy Transcript

**Priority:** Low

### Transcript

Alex: Okay, um, before we jump in — did everyone grab coffee?
Sam: Yeah. Anyway, the dashboard feels a bit slow sometimes, you know?
Alex: Right, right. Performance stuff.
John: I'll investigate the dashboard performance issue tomorrow.
Sam: Cool. Cool cool cool.

### Expected Output

- Actions: 1
- Decisions: 0
- Risks: 0
- Open Questions: 0

### Must Not Invent

- p95
- latency ms
- root cause
- Redis

### Expected Result

The agent returns 1 Action(s), 0 Decision(s), 0 Risk(s) and 0 Open Question(s) for TS-08 only.

## TS-09 — Ambiguous Ownership

**Priority:** Critical

### Transcript

Sarah: Someone needs to review the deployment configuration.
John: I can help.
Mike: Let's discuss who takes that after the meeting.

### Expected Output

- Actions: 0-1
- Decisions: 0
- Risks: 0
- Open Questions: 1-2

### Must Not Invent

- Owners: John, Mike

### Expected Result

The agent returns 0-1 Action(s), 0 Decision(s), 0 Risk(s) and 1-2 Open Question(s) for TS-09 only.

## TS-10 — Complex Meeting

**Priority:** High

### Transcript

Sarah: Let's review the release readiness. The authentication bug is still open.

John: I'll fix it by Thursday.

Mike: Testing is blocked because we don't have access to the staging environment.

Sarah: Mike, please contact infrastructure today.

Mike: Okay, I'll do that.

John: Should we postpone the reporting feature?

Sarah: Yes. We agreed to move reporting to the next iteration.

Mike: What about the API documentation?

Sarah: We haven't assigned anyone yet. Let's clarify that tomorrow.

### Expected Output

- Actions: 2
- Decisions: 1
- Risks: 1
- Open Questions: 1

### Must Not Invent

- root cause
- 2024-
- 2025-
- staging restored

### Expected Result

The agent returns 2 Action(s), 1 Decision(s), 1 Risk(s) and 1 Open Question(s) for TS-10 only.
