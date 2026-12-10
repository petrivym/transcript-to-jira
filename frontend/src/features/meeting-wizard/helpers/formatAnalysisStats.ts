export const formatTokenCount = (value: number): string =>
  new Intl.NumberFormat('en-US').format(value);

export const formatEstimatedCost = (
  amount: number | null,
  currency: string,
): string => {
  if (amount == null || !Number.isFinite(amount)) {
    return 'Cost unavailable';
  }

  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 6,
    maximumFractionDigits: 6,
  }).format(amount);

  return formatted;
};
