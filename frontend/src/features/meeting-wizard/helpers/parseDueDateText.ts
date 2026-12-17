const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const formatLocalDate = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

/**
 * Convert the AI's free-text deadline into a `YYYY-MM-DD` date, but only when
 * the text is an unambiguous absolute date (ISO, or wording that includes a
 * four-digit year such as "March 5, 2026"). Relative wording ("Friday",
 * "next week") cannot be resolved without the meeting date, so it returns null
 * and the user picks the date.
 */
export const parseDueDateText = (
  text: string | null | undefined,
): string | null => {
  const value = text?.trim() ?? '';
  if (!value) {
    return null;
  }

  const iso = ISO_DATE_PATTERN.exec(value);
  if (iso) {
    const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return formatLocalDate(date) === value ? value : null;
  }

  if (/\b\d{4}\b/.test(value) && /[a-z]/i.test(value)) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return formatLocalDate(parsed);
    }
  }

  return null;
};
