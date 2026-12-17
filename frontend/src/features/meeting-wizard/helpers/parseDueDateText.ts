const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

export const formatLocalDate = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

const addDays = (date: Date, days: number): Date => {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
};

/** Next occurrence of a weekday strictly after today (a same-day name means next week). */
const nextWeekday = (today: Date, weekdayIndex: number): Date => {
  const delta = (weekdayIndex - today.getDay() + 7) % 7 || 7;
  return addDays(today, delta);
};

const resolveRelativeDate = (text: string, today: Date): Date | null => {
  const value = text.toLowerCase().replace(/[.,!]/g, ' ').replace(/\s+/g, ' ');

  if (/\b(today|eod|end of (the )?day)\b/.test(value)) {
    return addDays(today, 0);
  }
  if (/\btomorrow\b/.test(value)) {
    return addDays(today, 1);
  }

  const inDays = /\bin (\d{1,3}) (day|days|week|weeks)\b/.exec(value);
  if (inDays) {
    const amount = Number(inDays[1]);
    return addDays(today, inDays[2].startsWith('week') ? amount * 7 : amount);
  }

  if (/\b(eow|end of (the )?week)\b/.test(value)) {
    return nextWeekday(addDays(today, -1), 5);
  }

  const weekdayIndex = WEEKDAYS.findIndex((name) =>
    new RegExp(`\\b${name}\\b`).test(value),
  );
  if (weekdayIndex >= 0) {
    return nextWeekday(today, weekdayIndex);
  }

  return null;
};

/**
 * Convert the AI's free-text deadline into a `YYYY-MM-DD` date.
 * - ISO dates and wording with a four-digit year ("March 5, 2026") are exact.
 * - Simple relative wording ("Friday", "tomorrow", "in 2 weeks", "end of week")
 *   is resolved against `today`, assuming the transcript is analyzed right
 *   after the meeting. The user can always change the picked date.
 * - Anything else ("next sprint", "soon") returns null.
 */
export const parseDueDateText = (
  text: string | null | undefined,
  today: Date = new Date(),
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

  const relative = resolveRelativeDate(value, today);
  return relative ? formatLocalDate(relative) : null;
};
