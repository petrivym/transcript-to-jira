/**
 * Business validation for multi-category Claude meeting analysis.
 * Deterministic grounding checks only — no Jira lookup and no second LLM call.
 */

import {
  findScenarioIndex,
  getEvidenceSource,
  parseScenarioDocument,
} from "../helpers/scenario-document.js";

/** Validation finding codes (embedded in error/warning message strings). */
export const ANALYSIS_VALIDATION_CODES = {
  MISSING_ITEM_ID: "MISSING_ITEM_ID",
  DUPLICATE_ITEM_ID: "DUPLICATE_ITEM_ID",
  INVALID_RELATED_ACTION_IDS: "INVALID_RELATED_ACTION_IDS",
  UNKNOWN_RELATED_ACTION_ID: "UNKNOWN_RELATED_ACTION_ID",
  INVALID_EVIDENCE: "INVALID_EVIDENCE",
  RELATIONSHIP_REMAPPED: "RELATIONSHIP_REMAPPED",
  RELATIONSHIP_DROPPED_EVIDENCE: "RELATIONSHIP_DROPPED_EVIDENCE",
  RELATIONSHIP_DROPPED_UNAVAILABLE: "RELATIONSHIP_DROPPED_UNAVAILABLE",
  UNLINKED_OUTCOME_DROPPED: "UNLINKED_OUTCOME_DROPPED",
  SUGGESTION_NOT_FOLLOW_UP: "SUGGESTION_NOT_FOLLOW_UP",
};

/**
 * @param {string} code
 * @param {string} message
 * @returns {string}
 */
const formatFinding = (code, message) => `[${code}] ${message}`;

/**
 * @param {string} value
 * @returns {string}
 */
const normalizeUnicode = (value) => value.normalize("NFC");

/**
 * @param {string} haystack
 * @param {string} needle
 * @returns {boolean}
 */
const includesExact = (haystack, needle) =>
  normalizeUnicode(haystack).includes(normalizeUnicode(needle));

/**
 * @param {string} value
 * @returns {string}
 */
const normalizeForCompare = (value) =>
  normalizeUnicode(value).trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Normalize apostrophes so curly quotes still match first-person contractions.
 *
 * @param {string} value
 * @returns {string}
 */
const normalizeApostrophes = (value) =>
  normalizeUnicode(value).replace(/[\u2018\u2019\u2032\u02BC]/g, "'");

/**
 * First-person self-commitment cues (ASCII apostrophe after normalization).
 * "I can" only counts as a commitment when it is not a refusal ("I can't",
 * "I can not") and not bare willingness to help ("I can help"): willingness
 * does not establish ownership.
 */
const FIRST_PERSON_COMMITMENT_SOURCE =
  "I'll|I will|I'm going to|I am going to|I can(?!'t\\b)(?!\\s+not\\b)(?!\\s+help\\b)";
const FIRST_PERSON_COMMITMENT_PATTERN = new RegExp(
  `\\b(${FIRST_PERSON_COMMITMENT_SOURCE})`,
  "i",
);

/**
 * The evidence quote plus the transcript line(s) that contain it. Ownership cues
 * are checked here, never against the whole transcript: another speaker's
 * "I can help" or a speaker label elsewhere must not grant ownership.
 *
 * @param {string} transcript
 * @param {string} quote
 * @returns {string}
 */
const getEvidenceContext = (transcript, quote) => {
  const normalizedQuote = normalizeApostrophes(quote).trim();
  if (normalizedQuote.length === 0) {
    return "";
  }
  const quoteBody = normalizedQuote.replace(/^[^:\n]+:\s*/, "").trim();
  const lines = normalizeApostrophes(transcript)
    .split(/\r?\n/)
    .filter(
      (line) =>
        line.includes(normalizedQuote) ||
        (quoteBody.length > 0 && line.includes(quoteBody)),
    );
  return [normalizedQuote, ...lines].join("\n");
};

/**
 * @param {string | null} priority
 * @param {string} transcript
 * @param {string} quote
 * @returns {boolean}
 */
const isPrioritySupported = (priority, transcript, quote) => {
  if (priority == null) {
    return true;
  }

  const source = `${transcript}\n${quote}`.toLowerCase();

  switch (priority) {
    case "Highest":
      return /\b(highest|critical|urgent|blocker)\b/.test(source);
    case "High":
      return /\b(high(\s+priority)?|highest|critical|urgent)\b/.test(source);
    case "Medium":
      return /\b(medium(\s+priority)?|moderate)\b/.test(source);
    case "Low":
      return /\b(low(\s+priority)?|minor)\b/.test(source);
    default:
      return false;
  }
};

/** Tentative wording: a suggestion or discussion topic, not agreed work. */
const SUGGESTION_CUE_PATTERN =
  /\b(maybe|perhaps|might|worth considering|we could|could discuss|if we have time|it would be nice)\b/i;

/** Wording that states the work is needed / required. */
const FIRM_NEED_CUE_PATTERN =
  /\b(need(s)?\s+to|needs?\s+(\w+\s+)?to\s+be|has\s+to|have\s+to|must|required|ought\s+to)\b/i;

/**
 * A Follow-up (candidate Action) must be concrete work the team acknowledged.
 * Evidence that is only tentative ("Maybe we should improve the logging.")
 * is a suggestion or discussion topic and never becomes a ticket.
 *
 * @param {string} quote
 * @returns {boolean}
 */
const isOnlySuggestion = (quote) =>
  SUGGESTION_CUE_PATTERN.test(quote) && !FIRM_NEED_CUE_PATTERN.test(quote);

/**
 * Summary key for duplicate detection: case, articles and punctuation ignored.
 *
 * @param {string} value
 * @returns {string}
 */
const normalizeSummaryKey = (value) =>
  normalizeForCompare(String(value ?? ""))
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\b(a|an|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * @param {string} quote
 * @returns {boolean}
 */
const hasValidEvidenceQuote = (quote) =>
  typeof quote === "string" && quote.trim().length > 0;

/**
 * @param {unknown} id
 * @returns {id is string}
 */
const isValidItemId = (id) => typeof id === "string" && id.trim().length > 0;

/**
 * Commitment / assignment cues near an owner name in evidence or transcript.
 * @param {string} ownerName
 * @param {string} source
 * @returns {boolean}
 */
const hasOwnershipCommitmentCue = (ownerName, source) => {
  const normalized = normalizeApostrophes(source);
  const escaped = ownerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `\\b${escaped}\\b\\s*[:,]?\\s*(please\\s+)?(will|can(?!\\s+help\\b)|should|must|needs?\\s+to)\\b`,
      "i",
    ),
    // Explicit self-commitment immediately after a speaker label, e.g. "Olena: I'll ..."
    new RegExp(
      `\\b${escaped}\\b\\s*:\\s*(${FIRST_PERSON_COMMITMENT_SOURCE})`,
      "i",
    ),
    new RegExp(
      `\\b(please\\s+)?(ask\\s+)?${escaped}\\b\\s+(to|please)\\b`,
      "i",
    ),
    new RegExp(`\\b${escaped}\\b\\s+will\\b`, "i"),
    // Vocative assignment: "Mike, please contact infrastructure today."
    new RegExp(`\\b${escaped}\\b\\s*,\\s*please\\b`, "i"),
    // A speaker label alone ("Mike: ...") is NOT a cue: speaking is not owning.
  ];

  return patterns.some((pattern) => pattern.test(normalized));
};

/**
 * First-person commitment with speaker label matching ownerName.
 * @param {string} ownerName
 * @param {string} source
 * @returns {boolean}
 */
const hasSpeakerFirstPersonCommitment = (ownerName, source) => {
  const normalized = normalizeApostrophes(source);
  const escaped = ownerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const speakerCommitment = new RegExp(
    `^\\s*${escaped}\\s*:\\s*.*\\b(${FIRST_PERSON_COMMITMENT_SOURCE})`,
    "im",
  );
  return speakerCommitment.test(normalized);
};

/**
 * Evidence quote is a first-person commitment spoken on an owner-labeled line.
 * Supports quotes that omit the speaker label when the transcript line attributes them.
 *
 * @param {string} ownerName
 * @param {string} transcript
 * @param {string} quote
 * @returns {boolean}
 */
const hasAttributedFirstPersonEvidence = (ownerName, transcript, quote) => {
  if (typeof quote !== "string" || quote.trim().length === 0) {
    return false;
  }

  const normalizedTranscript = normalizeApostrophes(transcript);
  const normalizedQuote = normalizeApostrophes(quote).trim();
  if (!FIRST_PERSON_COMMITMENT_PATTERN.test(normalizedQuote)) {
    return false;
  }

  if (
    !normalizeUnicode(transcript).includes(normalizeUnicode(quote)) &&
    !normalizedTranscript.includes(normalizedQuote)
  ) {
    return false;
  }

  const escaped = ownerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const speakerLine = new RegExp(`^\\s*${escaped}\\s*:`, "i");
  const quoteBody = normalizedQuote.replace(/^[^:\n]+:\s*/, "").trim();

  return normalizedTranscript.split(/\r?\n/).some((line) => {
    if (!speakerLine.test(line)) {
      return false;
    }
    return (
      line.includes(normalizedQuote) ||
      (quoteBody.length > 0 && line.includes(quoteBody))
    );
  });
};

/**
 * Ownership check for non-Latin names (for example Ukrainian), where the English
 * cue words and ASCII word boundaries above cannot work. The evidence quote must
 * sit on a line spoken by the owner (self-commitment) or must address the owner
 * by name, allowing case endings ("Ярославе" for "Ярослав") and Markdown speaker
 * labels such as "**Ярослав:**".
 *
 * @param {string} ownerName
 * @param {string} transcript
 * @param {string} quote
 * @returns {boolean}
 */
const hasNonLatinOwnershipSupport = (ownerName, transcript, quote) => {
  if (!/\P{ASCII}/u.test(ownerName) || quote.trim().length === 0) {
    return false;
  }

  const escaped = ownerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const nameInText = new RegExp(
    `(?<![\\p{L}\\p{N}])${escaped}\\p{L}{0,3}(?![\\p{L}\\p{N}])`,
    "iu",
  );
  const speakerLabel = new RegExp(`^[\\s*_#>-]*${escaped}[\\s*_]*:`, "iu");

  const normalizedQuote = normalizeUnicode(quote).trim();
  const quoteBody = normalizedQuote.replace(/^[^:\n]+:\s*/, "").trim();
  const lines = normalizeUnicode(transcript).split(/\r?\n/);
  const quoteLines = lines.filter(
    (line) =>
      line.includes(normalizedQuote) ||
      (quoteBody.length > 0 && line.includes(quoteBody)),
  );

  return (
    nameInText.test(normalizedQuote) ||
    quoteLines.some((line) => speakerLabel.test(line) || nameInText.test(line))
  );
};

/**
 * @param {string | null} ownerName
 * @param {string} transcript
 * @param {string} quote
 * @returns {{ ownerName: string | null, warning: string | null }}
 */
const validateOwnerName = (ownerName, transcript, quote) => {
  if (ownerName == null) {
    return { ownerName: null, warning: null };
  }

  if (typeof ownerName !== "string" || ownerName.trim().length === 0) {
    return {
      ownerName: null,
      warning: "Owner was cleared because it was empty.",
    };
  }

  const trimmedOwner = ownerName.trim();
  if (!includesExact(transcript, trimmedOwner)) {
    return {
      ownerName: null,
      warning: `Owner "${trimmedOwner}" was cleared because the name does not appear in the transcript.`,
    };
  }

  const evidenceSource =
    typeof quote === "string" && quote.trim().length > 0 ? quote : "";
  // Cues must come from the evidence itself (the quote and its transcript
  // line), not from elsewhere in the transcript.
  const context = getEvidenceContext(transcript, evidenceSource);

  const supported =
    hasNonLatinOwnershipSupport(trimmedOwner, transcript, evidenceSource) ||
    hasOwnershipCommitmentCue(trimmedOwner, context) ||
    hasSpeakerFirstPersonCommitment(trimmedOwner, context) ||
    hasAttributedFirstPersonEvidence(trimmedOwner, transcript, evidenceSource);

  if (!supported) {
    return {
      ownerName: null,
      warning: `Owner "${trimmedOwner}" was cleared because ownership is not supported by commitment or assignment cues.`,
    };
  }

  return { ownerName: trimmedOwner, warning: null };
};

/**
 * Remove missingInformation entries that contradict an already-populated dueDateText.
 *
 * @param {unknown} missingInformation
 * @param {string | null} dueDateText
 * @returns {{ values: string[], warning: string | null }}
 */
const sanitizeMissingInformation = (missingInformation, dueDateText) => {
  const values = Array.isArray(missingInformation)
    ? missingInformation.filter((entry) => typeof entry === "string")
    : [];

  if (dueDateText == null || dueDateText.trim().length === 0) {
    return { values, warning: null };
  }

  const filtered = values.filter((entry) => {
    const lower = entry.toLowerCase();
    const mentionsDeadline = /\b(deadline|due\s*date|due date)\b/.test(lower);
    const claimsMissing =
      /\b(not\s+(stated|specified|set|provided|known)|missing|unknown|unclear|absent)\b/.test(
        lower,
      );
    return !(mentionsDeadline && claimsMissing);
  });

  if (filtered.length === values.length) {
    return { values, warning: null };
  }

  return {
    values: filtered,
    warning:
      "Removed missingInformation entries that contradicted the populated dueDateText.",
  };
};

/**
 * @param {string | null} dueDateText
 * @param {string} transcript
 * @param {string} quote
 * @returns {{ dueDateText: string | null, warning: string | null }}
 */
const validateDueDateText = (dueDateText, transcript, quote) => {
  if (dueDateText == null) {
    return { dueDateText: null, warning: null };
  }

  if (typeof dueDateText !== "string" || dueDateText.trim().length === 0) {
    return {
      dueDateText: null,
      warning: "Deadline was cleared because it was empty.",
    };
  }

  if (!includesExact(transcript, dueDateText)) {
    return {
      dueDateText: null,
      warning:
        "Deadline was cleared because it is not supported by the transcript.",
    };
  }

  if (
    typeof quote === "string" &&
    quote.trim().length > 0 &&
    !includesExact(quote, dueDateText)
  ) {
    return {
      dueDateText: null,
      warning:
        "Deadline was cleared because it does not appear in the evidence quote.",
    };
  }

  return { dueDateText, warning: null };
};

/**
 * Deduplicate actions by scenario + normalized summary + owner, mapping removed IDs to retained IDs.
 * A Follow-up (candidate) repeating a confirmed Action's summary is folded into it.
 *
 * @param {Array<{ id: string, summary: string, ownerName: string | null }>} actions
 * @param {(action: any) => number} [scenarioOf]
 * @returns {{
 *   actions: typeof actions,
 *   remappedIds: Map<string, string>,
 * }}
 */
const dedupeActionsWithRemap = (actions, scenarioOf = () => 0) => {
  /** @type {Map<string, { id: string, summary: string, ownerName: string | null }>} */
  const retainedByKey = new Map();
  /** @type {typeof actions} */
  const result = [];
  /** @type {Map<string, string>} */
  const remappedIds = new Map();

  for (const action of actions) {
    // Scenarios are independent contexts: identical Actions in different ones stay separate.
    const key = `${scenarioOf(action)}::${normalizeSummaryKey(action.summary)}::${normalizeForCompare(action.ownerName ?? "")}`;
    const retained = retainedByKey.get(key);

    if (retained) {
      remappedIds.set(action.id, retained.id);
      continue;
    }

    retainedByKey.set(key, action);
    result.push(action);
  }

  // A Follow-up (candidate) that repeats a confirmed Action of the same scenario
  // is the same work: keep the confirmed Action only, so no duplicate ticket.
  /** @type {Map<string, { id: string }>} */
  const confirmedBySummary = new Map();
  for (const action of result) {
    if (action.status !== "candidate") {
      const summaryKey = `${scenarioOf(action)}::${normalizeSummaryKey(action.summary)}`;
      if (!confirmedBySummary.has(summaryKey)) {
        confirmedBySummary.set(summaryKey, action);
      }
    }
  }
  const deduped = result.filter((action) => {
    if (action.status !== "candidate") {
      return true;
    }
    const confirmed = confirmedBySummary.get(
      `${scenarioOf(action)}::${normalizeSummaryKey(action.summary)}`,
    );
    if (!confirmed) {
      return true;
    }
    remappedIds.set(action.id, confirmed.id);
    return false;
  });

  return { actions: deduped, remappedIds };
};

/**
 * @param {Array<Record<string, unknown>>} items
 * @param {string} categoryLabel
 * @param {string[]} errors
 * @returns {Set<string>}
 */
const collectUniqueIdsOrReport = (items, categoryLabel, errors) => {
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {Set<string>} */
  const duplicates = new Set();

  for (const [index, item] of items.entries()) {
    if (!isValidItemId(item.id)) {
      errors.push(
        formatFinding(
          ANALYSIS_VALIDATION_CODES.MISSING_ITEM_ID,
          `${categoryLabel} ${index + 1} is missing a valid non-empty id.`,
        ),
      );
      continue;
    }

    const id = item.id.trim();
    if (seen.has(id)) {
      duplicates.add(id);
    } else {
      seen.add(id);
    }
  }

  for (const id of duplicates) {
    errors.push(
      formatFinding(
        ANALYSIS_VALIDATION_CODES.DUPLICATE_ITEM_ID,
        `${categoryLabel} id "${id}" is duplicated within its category.`,
      ),
    );
  }

  return seen;
};

/**
 * @param {unknown} relatedActionIds
 * @param {string} categoryLabel
 * @param {string} itemIdOrIndex
 * @param {string[]} errors
 * @returns {string[] | null}
 */
const requireRelatedActionIds = (
  relatedActionIds,
  categoryLabel,
  itemIdOrIndex,
  errors,
) => {
  if (!Array.isArray(relatedActionIds)) {
    errors.push(
      formatFinding(
        ANALYSIS_VALIDATION_CODES.INVALID_RELATED_ACTION_IDS,
        `${categoryLabel} ${itemIdOrIndex} has missing or invalid relatedActionIds (expected an array; empty [] is valid for meeting-level items).`,
      ),
    );
    return null;
  }

  return relatedActionIds.map((value) => String(value));
};

/**
 * Apply duplicate remapping, drop evidence-rejected refs, and flag unknown IDs.
 *
 * @param {string[]} relatedActionIds
 * @param {{
 *   categoryLabel: string,
 *   itemId: string,
 *   remappedIds: Map<string, string>,
 *   evidenceRejectedActionIds: Set<string>,
 *   originalActionIds: Set<string>,
 *   survivingActionIds: Set<string>,
 *   actionIdsAreUnique: boolean,
 *   errors: string[],
 *   warnings: string[],
 * }} ctx
 * @returns {string[]}
 */
const resolveRelatedActionIds = (relatedActionIds, ctx) => {
  const {
    categoryLabel,
    itemId,
    remappedIds,
    evidenceRejectedActionIds,
    originalActionIds,
    survivingActionIds,
    actionIdsAreUnique,
    errors,
    warnings,
  } = ctx;

  /** @type {string[]} */
  let resolved = [];

  for (const relatedId of relatedActionIds) {
    if (actionIdsAreUnique && remappedIds.has(relatedId)) {
      const retainedId = remappedIds.get(relatedId);
      resolved.push(retainedId);
      warnings.push(
        formatFinding(
          ANALYSIS_VALIDATION_CODES.RELATIONSHIP_REMAPPED,
          `${categoryLabel} "${itemId}" relationship remapped from "${relatedId}" to "${retainedId}" because of Action Item deduplication.`,
        ),
      );
      continue;
    }

    resolved.push(relatedId);
  }

  // Deduplicate after remapping while preserving order.
  resolved = [...new Set(resolved)];

  /** @type {string[]} */
  const afterEvidenceFilter = [];
  for (const relatedId of resolved) {
    if (evidenceRejectedActionIds.has(relatedId)) {
      warnings.push(
        formatFinding(
          ANALYSIS_VALIDATION_CODES.RELATIONSHIP_DROPPED_EVIDENCE,
          `${categoryLabel} "${itemId}" relationship to "${relatedId}" was removed because that Action Item was rejected by evidence validation.`,
        ),
      );
      continue;
    }
    afterEvidenceFilter.push(relatedId);
  }

  /** @type {string[]} */
  const survivingRelated = [];
  for (const relatedId of afterEvidenceFilter) {
    if (!originalActionIds.has(relatedId)) {
      // Hard error: never existed in the Analyzer action collection.
      // Exclude from normalized payload (not silently treated as meeting-level).
      errors.push(
        formatFinding(
          ANALYSIS_VALIDATION_CODES.UNKNOWN_RELATED_ACTION_ID,
          `${categoryLabel} "${itemId}" references nonexistent Action Item id "${relatedId}".`,
        ),
      );
      continue;
    }

    if (!survivingActionIds.has(relatedId)) {
      // Present originally and not evidence-rejected, but not in the final action
      // list (e.g. deduped while remapping was skipped due to ambiguous duplicate IDs).
      warnings.push(
        formatFinding(
          ANALYSIS_VALIDATION_CODES.RELATIONSHIP_DROPPED_UNAVAILABLE,
          `${categoryLabel} "${itemId}" relationship to "${relatedId}" was removed because that Action Item is not present after validation.`,
        ),
      );
      continue;
    }

    survivingRelated.push(relatedId);
  }

  return survivingRelated;
};

/**
 * Validate nested acceptance criteria on an Action Item.
 * Always returns an array (possibly empty). A criterion whose evidence is not an
 * exact transcript substring is dropped and reported as a warning: the Action
 * itself stays valid and the reviewer has nothing left to fix, so it must not
 * block the review.
 *
 * @param {unknown} rawCriteria
 * @param {string} actionLabel
 * @param {string} transcript
 * @param {string[]} warnings
 * @returns {Array<{ id: string, description: unknown, evidence: { quote: string } }>}
 */
const validateNestedAcceptanceCriteria = (
  rawCriteria,
  actionLabel,
  transcript,
  warnings,
) => {
  const source = Array.isArray(rawCriteria) ? rawCriteria : [];
  /** @type {Array<{ id: string, description: unknown, evidence: { quote: string } }>} */
  const result = [];

  for (const [index, criterion] of source.entries()) {
    const itemIdOrIndex = isValidItemId(criterion?.id)
      ? `"${criterion.id}"`
      : String(index + 1);

    if (!isValidItemId(criterion?.id)) {
      // ID error already recorded via collectUniqueIdsOrReport; skip the item.
      continue;
    }

    const quote = criterion.evidence?.quote;
    if (!hasValidEvidenceQuote(quote) || !includesExact(transcript, quote)) {
      warnings.push(
        formatFinding(
          ANALYSIS_VALIDATION_CODES.INVALID_EVIDENCE,
          `Acceptance criterion ${itemIdOrIndex} on Action item ${actionLabel} was dropped because its evidence quote is missing or not an exact transcript substring.`,
        ),
      );
      continue;
    }

    result.push({
      id: criterion.id.trim(),
      description: criterion.description,
      evidence: { quote },
    });
  }

  return result;
};

/**
 * @param {string} transcript
 * @param {{
 *   actions: Array<Record<string, unknown>>,
 *   decisions: Array<Record<string, unknown>>,
 *   risks: Array<Record<string, unknown>>,
 *   openQuestions: Array<Record<string, unknown>>,
 * }} analysis
 * @returns {{
 *   isValid: boolean,
 *   errors: string[],
 *   warnings: string[],
 *   analysis: {
 *     actions: Array<Record<string, unknown>>,
 *     decisions: Array<Record<string, unknown>>,
 *     risks: Array<Record<string, unknown>>,
 *     openQuestions: Array<Record<string, unknown>>,
 *   },
 * }}
 */
export const validateAnalysisBusinessRules = (rawTranscript, analysis) => {
  // Structured QA / test-scenario documents: only their Transcript sections are
  // evidence, so Expected Output / Must Not Invent text and scenario metadata
  // (for example "Priority: Critical") can never ground an item. The header
  // priority is only applied as a fallback Action priority (see below).
  const scenarioDocument = parseScenarioDocument(rawTranscript);
  const transcript = getEvidenceSource(rawTranscript);
  const errors = [];
  const warnings = [];

  // Work from shallow copies of collections so the original analysis object is not mutated.
  const sourceActions = [...(analysis.actions ?? [])];
  const sourceDecisions = [...(analysis.decisions ?? [])];
  const sourceRisks = [...(analysis.risks ?? [])];
  const sourceOpenQuestions = [...(analysis.openQuestions ?? [])];
  const sourceAcceptanceCriteria = sourceActions.flatMap((action) =>
    Array.isArray(action.acceptanceCriteria) ? action.acceptanceCriteria : [],
  );

  // 1. Validate IDs and uniqueness within each category.
  const actionIds = collectUniqueIdsOrReport(
    sourceActions,
    "Action item",
    errors,
  );
  collectUniqueIdsOrReport(sourceDecisions, "Decision", errors);
  collectUniqueIdsOrReport(sourceRisks, "Risk", errors);
  collectUniqueIdsOrReport(sourceOpenQuestions, "Open question", errors);
  collectUniqueIdsOrReport(
    sourceAcceptanceCriteria,
    "Acceptance criterion",
    errors,
  );

  const actionIdsAreUnique = !errors.some((message) =>
    message.startsWith(
      `[${ANALYSIS_VALIDATION_CODES.DUPLICATE_ITEM_ID}] Action item`,
    ),
  );

  // 2. Record original Action Item IDs (valid ones only).
  const originalActionIds = new Set(actionIds);

  // 3–4. Validate Action Item evidence; track evidence-rejected IDs.
  /** @type {Set<string>} */
  const evidenceRejectedActionIds = new Set();
  /** @type {Array<Record<string, unknown>>} */
  const validatedActions = [];

  for (const [index, action] of sourceActions.entries()) {
    const itemLabel = isValidItemId(action.id)
      ? `"${action.id}"`
      : String(index + 1);

    if (!isValidItemId(action.id)) {
      // ID error already recorded; do not invent an id or include the item.
      continue;
    }

    const actionId = action.id.trim();
    const quote = action.evidence?.quote;

    if (!hasValidEvidenceQuote(quote) || !includesExact(transcript, quote)) {
      evidenceRejectedActionIds.add(actionId);
      errors.push(
        formatFinding(
          ANALYSIS_VALIDATION_CODES.INVALID_EVIDENCE,
          `Action item ${itemLabel} was dropped because its evidence quote is missing or not an exact transcript substring.`,
        ),
      );
      continue;
    }

    // Follow-ups (candidate Actions) must be concrete work, never a suggestion.
    if (action.status === "candidate" && isOnlySuggestion(quote)) {
      warnings.push(
        formatFinding(
          ANALYSIS_VALIDATION_CODES.SUGGESTION_NOT_FOLLOW_UP,
          `Action item ${itemLabel} was dropped because its evidence is only a suggestion or discussion topic, not concrete follow-up work.`,
        ),
      );
      continue;
    }

    const ownerResult = validateOwnerName(action.ownerName, transcript, quote);
    if (ownerResult.warning) {
      warnings.push(`Action item ${itemLabel}: ${ownerResult.warning}`);
    }

    const dueResult = validateDueDateText(
      action.dueDateText,
      transcript,
      quote,
    );
    if (dueResult.warning) {
      warnings.push(`Action item ${itemLabel}: ${dueResult.warning}`);
    }

    let priority = action.priority;
    if (priority != null && !isPrioritySupported(priority, transcript, quote)) {
      priority = null;
      warnings.push(
        `Action item ${itemLabel}: Priority was cleared because it is not explicitly supported by the transcript.`,
      );
    }
    // A scenario document states the priority of the whole scenario in its
    // header ("Priority: Critical"): use it for that scenario's Actions when
    // the Transcript itself gave none. Not applied across scenarios.
    if (priority == null && scenarioDocument) {
      const scenarioIndex = findScenarioIndex(scenarioDocument, quote);
      priority = scenarioDocument.scenarios[scenarioIndex]?.priority ?? null;
    }

    const missingResult = sanitizeMissingInformation(
      action.missingInformation,
      dueResult.dueDateText,
    );
    if (missingResult.warning) {
      warnings.push(`Action item ${itemLabel}: ${missingResult.warning}`);
    }

    const acceptanceCriteria = validateNestedAcceptanceCriteria(
      action.acceptanceCriteria,
      itemLabel,
      transcript,
      warnings,
    );

    // Every Follow-up is exported as one Jira Task; Actions keep the AI class.
    const jiraIssueType =
      action.status !== 'candidate' &&
      (action.jiraIssueType === 'Bug' || action.jiraIssueType === 'Task')
        ? action.jiraIssueType
        : 'Task';

    validatedActions.push({
      id: actionId,
      summary: action.summary,
      description: action.description,
      ownerName: ownerResult.ownerName,
      // The AI's Jira user refs only count with a supported owner; they are
      // resolved to real accounts in jira-owner-matching.service.js.
      ...(ownerResult.ownerName && Array.isArray(action.ownerJiraRefs)
        ? {
            ownerJiraRefs: action.ownerJiraRefs.filter(
              (ref) => typeof ref === "string" && ref.trim().length > 0,
            ),
          }
        : {}),
      dueDateText: dueResult.dueDateText,
      priority,
      status: action.status,
      jiraIssueType,
      missingInformation: missingResult.values,
      acceptanceCriteria,
      evidence: { quote },
    });
  }

  // 5–6. Deduplicate remaining actions and build removed -> retained remap.
  const { actions, remappedIds } = dedupeActionsWithRemap(
    validatedActions,
    scenarioDocument
      ? (action) => findScenarioIndex(scenarioDocument, action.evidence?.quote)
      : () => 0,
  );
  if (remappedIds.size > 0) {
    warnings.push(
      "Duplicate action items with the same summary and owner were folded together.",
    );
  }

  // When action IDs are not unique, remapping is ambiguous — do not remap.
  const effectiveRemappedIds = actionIdsAreUnique ? remappedIds : new Map();
  const survivingActionIds = new Set(actions.map((action) => action.id));

  /**
   * @param {Array<Record<string, unknown>>} items
   * @param {string} categoryLabel
   * @param {(item: Record<string, unknown>, relatedActionIds: string[]) => Record<string, unknown>} buildItem
   * @returns {Array<Record<string, unknown>>}
   */
  const processRelatedCollection = (items, categoryLabel, buildItem) => {
    /** @type {Array<Record<string, unknown>>} */
    const result = [];

    for (const [index, item] of items.entries()) {
      const itemIdOrIndex = isValidItemId(item.id)
        ? `"${item.id}"`
        : String(index + 1);

      if (!isValidItemId(item.id)) {
        continue;
      }

      const itemId = item.id.trim();
      const quote = item.evidence?.quote;

      if (!hasValidEvidenceQuote(quote) || !includesExact(transcript, quote)) {
        errors.push(
          formatFinding(
            ANALYSIS_VALIDATION_CODES.INVALID_EVIDENCE,
            `${categoryLabel} ${itemIdOrIndex} was dropped because its evidence quote is missing or not an exact transcript substring.`,
          ),
        );
        continue;
      }

      const relatedActionIds = requireRelatedActionIds(
        item.relatedActionIds,
        categoryLabel,
        itemIdOrIndex,
        errors,
      );

      if (relatedActionIds == null) {
        // Malformed relationship field — hard error, do not invent [].
        continue;
      }

      // 7–9. Remap duplicates, drop evidence-rejected refs, flag unknown IDs.
      const resolvedRelatedActionIds = resolveRelatedActionIds(
        relatedActionIds,
        {
          categoryLabel,
          itemId,
          remappedIds: effectiveRemappedIds,
          evidenceRejectedActionIds,
          originalActionIds,
          survivingActionIds,
          actionIdsAreUnique,
          errors,
          warnings,
        },
      );

      // Meeting-level outcomes are not supported: an item that no surviving
      // Action relates to (never linked, or its Actions were dropped) is removed.
      if (resolvedRelatedActionIds.length === 0) {
        warnings.push(
          formatFinding(
            ANALYSIS_VALIDATION_CODES.UNLINKED_OUTCOME_DROPPED,
            `${categoryLabel} ${itemIdOrIndex} was dropped because it is not linked to an Action Item (meeting-level outcomes are not supported).`,
          ),
        );
        continue;
      }

      result.push(buildItem(item, resolvedRelatedActionIds));
    }

    return result;
  };

  const decisions = processRelatedCollection(
    sourceDecisions,
    "Decision",
    (item, relatedActionIds) => ({
      id: item.id.trim(),
      summary: item.summary,
      description: item.description,
      context: item.context ?? null,
      relatedActionIds,
      evidence: { quote: item.evidence.quote },
    }),
  );

  const risks = processRelatedCollection(
    sourceRisks,
    "Risk",
    (item, relatedActionIds) => ({
      id: item.id.trim(),
      description: item.description,
      impact: item.impact ?? null,
      // Preserve Analyzer values; do not invent mitigation/owner or apply Action-owner heuristics.
      mitigation: item.mitigation ?? null,
      ownerName: item.ownerName ?? null,
      relatedActionIds,
      evidence: { quote: item.evidence.quote },
    }),
  );

  const openQuestions = processRelatedCollection(
    sourceOpenQuestions,
    "Open question",
    (item, relatedActionIds) => ({
      id: item.id.trim(),
      question: item.question,
      context: item.context ?? null,
      relatedActionSummary: item.relatedActionSummary ?? null,
      // Preserve Analyzer values; do not invent owner or apply Action-owner heuristics.
      ownerName: item.ownerName ?? null,
      relatedActionIds,
      evidence: { quote: item.evidence.quote },
    }),
  );

  // Final actions should only keep relationships that still exist after evidence + dedupe.
  // (Actions themselves do not carry relatedActionIds; acceptanceCriteria are nested.)

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    analysis: {
      actions,
      decisions,
      risks,
      openQuestions,
    },
  };
};
