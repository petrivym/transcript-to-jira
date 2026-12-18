/**
 * Structured QA / test-scenario documents ("Ten Test Scenarios" style):
 *
 *   ## TS-01 — Clear Action Item
 *   **Priority:** Critical
 *   ### Transcript
 *   ...spoken lines...
 *   ### Expected Output        (reference guidance, never evidence)
 *   ### Must Not Invent        (constraints, never evidence)
 *   ### Expected Result        (reference guidance, never evidence)
 *
 * Only the `Transcript` sections are evidence. Each scenario is an independent
 * context. This module is deterministic: no LLM.
 */

const SCENARIO_ID_PATTERN = /^[\s#>*_-]*(TS-\d+)\b/i;
const SECTION_PATTERN =
  /^[\s#>*_-]*(Transcript|Expected Output|Must Not Invent|Expected Result)\s*[*_]*\s*:?\s*[*_]*\s*$/i;

const PRIORITY_LINE_PATTERN =
  /^[\s#>*_-]*Priority\s*[*_]*\s*:\s*[*_]*\s*([A-Za-z]+)/i;

const PRIORITY_BY_WORD = {
  critical: 'Highest',
  urgent: 'Highest',
  blocker: 'Highest',
  highest: 'Highest',
  high: 'High',
  major: 'High',
  medium: 'Medium',
  moderate: 'Medium',
  normal: 'Medium',
  low: 'Low',
  minor: 'Low',
  trivial: 'Low',
};

/** Map a scenario "Priority: <word>" value to a Jira priority name, or null. */
const toPriorityName = (word) => PRIORITY_BY_WORD[word.toLowerCase()] ?? null;

/** Separator between scenario transcripts; never appears in a model quote. */
export const SCENARIO_BREAK = '\n\n\u0000--scenario-break--\u0000\n\n';

/**
 * @typedef {{ id: string, transcript: string, priority: string | null }} Scenario
 *   `priority` is the scenario's own "Priority:" header mapped to a Jira
 *   priority name (Critical -> Highest); it is not evidence.
 */

/**
 * Parse a structured scenario document, or return null when the text is not one
 * (it needs at least one `TS-n` heading and one `Transcript` section).
 *
 * @param {string} text
 * @returns {{ scenarios: Scenario[] } | null}
 */
export const parseScenarioDocument = (text) => {
  if (typeof text !== 'string') {
    return null;
  }

  /** @type {Array<{ id: string, section: string | null, lines: string[], priority: string | null }>} */
  const scenarios = [];
  let current = null;

  for (const line of text.split(/\r?\n/)) {
    const idMatch = SCENARIO_ID_PATTERN.exec(line);
    if (idMatch && !SECTION_PATTERN.test(line)) {
      current = {
        id: idMatch[1].toUpperCase(),
        section: null,
        lines: [],
        priority: null,
      };
      scenarios.push(current);
      continue;
    }

    if (!current) {
      continue;
    }

    const sectionMatch = SECTION_PATTERN.exec(line);
    if (sectionMatch) {
      current.section = sectionMatch[1].toLowerCase();
      continue;
    }

    if (current.section === 'transcript') {
      current.lines.push(line);
    } else if (current.section === null && current.priority === null) {
      // Metadata header (before the first section).
      const priorityMatch = PRIORITY_LINE_PATTERN.exec(line);
      if (priorityMatch) {
        current.priority = toPriorityName(priorityMatch[1]);
      }
    }
  }

  const parsed = scenarios
    .map((scenario) => ({
      id: scenario.id,
      transcript: scenario.lines.join('\n').trim(),
      priority: scenario.priority,
    }))
    .filter((scenario) => scenario.transcript.length > 0);

  return parsed.length > 0 ? { scenarios: parsed } : null;
};

export const isScenarioDocument = (text) => parseScenarioDocument(text) != null;

/**
 * Text that evidence, owners, deadlines and priorities may be checked against:
 * the Transcript sections only, kept apart from each other. Plain transcripts
 * are returned unchanged.
 *
 * @param {string} text
 * @returns {string}
 */
export const getEvidenceSource = (text) => {
  const document = parseScenarioDocument(text);
  return document
    ? document.scenarios.map((scenario) => scenario.transcript).join(SCENARIO_BREAK)
    : text;
};

/**
 * Index of the scenario whose Transcript contains the quote, or -1.
 *
 * @param {{ scenarios: Scenario[] }} document
 * @param {unknown} quote
 * @returns {number}
 */
export const findScenarioIndex = (document, quote) => {
  if (typeof quote !== 'string' || quote.trim().length === 0) {
    return -1;
  }
  const needle = quote.normalize('NFC');
  return document.scenarios.findIndex((scenario) =>
    scenario.transcript.normalize('NFC').includes(needle),
  );
};