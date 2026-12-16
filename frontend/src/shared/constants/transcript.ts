const parsePositiveInt = (
  value: string | undefined,
  fallback: number,
): number => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return Math.trunc(parsed);
};

export const TRANSCRIPT_MAX_CHARACTERS = parsePositiveInt(
  import.meta.env.VITE_TRANSCRIPT_MAX_CHARACTERS,
  100_000,
);

export const TRANSCRIPT_MAX_FILE_SIZE_MB = parsePositiveInt(
  import.meta.env.VITE_TRANSCRIPT_MAX_FILE_SIZE_MB,
  1,
);

export const TRANSCRIPT_MAX_FILE_SIZE_BYTES =
  TRANSCRIPT_MAX_FILE_SIZE_MB * 1024 * 1024;
