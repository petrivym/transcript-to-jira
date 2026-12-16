# Review Step: Reject/Restore, Due Date Removal, Status Labels

Approved 2026-12-11.

## Decisions

- `reviewStatus: 'active' | 'rejected'` on every draft item; separate from Action `status`.
- One shared collapsed Accordion: **Rejected items (N)** at the bottom of Review Step.
- Preserve API item IDs when creating the draft (no `action-${index}` regeneration).
- Active projection filters rejected items and strips rejected Action IDs from `relatedActionIds` in the projection only.
- Remove Due Date from Action UI only; keep `dueDateText` on draft/API.
- UI labels: `confirmed` → Committed, `candidate` → Needs owner.
- Session-only state in `MeetingWizard` (`meetingDraft`).
