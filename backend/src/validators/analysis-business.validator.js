/**
 * Business validation for Claude analysis results.
 *
 * Owner/assignee validation is intentionally deferred: AnalysisSchema does not
 * include owner or assigneeName fields, and this project must not invent assignees.
 */

/**
 * @param {string} value
 * @returns {string}
 */
const normalizeUnicode = (value) => value.normalize('NFC');

/**
 * @param {string} haystack
 * @param {string} needle
 * @returns {boolean}
 */
const includesExact = (haystack, needle) =>
  normalizeUnicode(haystack).includes(normalizeUnicode(needle));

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
    case 'Highest':
      return /\b(highest|critical|urgent|blocker)\b/.test(source);
    case 'High':
      return /\b(high(\s+priority)?|highest|critical|urgent)\b/.test(source);
    case 'Medium':
      return /\b(medium(\s+priority)?|moderate)\b/.test(source);
    case 'Low':
      return /\b(low(\s+priority)?|minor)\b/.test(source);
    default:
      return false;
  }
};

/**
 * @typedef {{
 *   summary: string,
 *   description: string,
 *   dueDateText: string | null,
 *   priority: 'Highest' | 'High' | 'Medium' | 'Low' | null,
 *   evidence: { quote: string },
 * }} Analysis
 */

/**
 * @param {string} transcript
 * @param {Analysis} analysis
 * @returns {{
 *   isValid: boolean,
 *   errors: string[],
 *   warnings: string[],
 *   analysis: Analysis | null,
 * }}
 */
export const validateAnalysisBusinessRules = (transcript, analysis) => {
  const errors = [];
  const warnings = [];

  const quote = analysis.evidence?.quote;
  if (typeof quote !== 'string' || quote.trim().length === 0) {
    errors.push('Evidence quote must be a non-empty string.');
  } else if (!includesExact(transcript, quote)) {
    errors.push(
      'Evidence quote must be an exact substring of the original transcript.',
    );
  }

  let dueDateText = analysis.dueDateText;
  if (dueDateText != null) {
    if (typeof dueDateText !== 'string' || dueDateText.trim().length === 0) {
      dueDateText = null;
      warnings.push('Deadline was cleared because it was empty.');
    } else if (!includesExact(transcript, dueDateText)) {
      dueDateText = null;
      warnings.push(
        'Deadline was cleared because it is not supported by the transcript.',
      );
    } else if (
      typeof quote === 'string' &&
      quote.trim().length > 0 &&
      !includesExact(quote, dueDateText)
    ) {
      dueDateText = null;
      warnings.push(
        'Deadline was cleared because it does not appear in the evidence quote.',
      );
    }
  }

  let priority = analysis.priority;
  if (priority != null) {
    const quoteForPriority =
      typeof quote === 'string' && quote.trim().length > 0 ? quote : '';
    if (!isPrioritySupported(priority, transcript, quoteForPriority)) {
      priority = null;
      warnings.push(
        'Priority was cleared because it is not explicitly supported by the transcript.',
      );
    }
  }

  if (errors.length > 0) {
    return {
      isValid: false,
      errors,
      warnings,
      analysis: null,
    };
  }

  return {
    isValid: true,
    errors,
    warnings,
    analysis: {
      summary: analysis.summary,
      description: analysis.description,
      dueDateText,
      priority,
      evidence: {
        quote,
      },
    },
  };
};
