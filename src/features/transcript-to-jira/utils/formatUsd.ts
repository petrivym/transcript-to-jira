export function formatUsd(amount: number): string {
  const maximumFractionDigits = Math.abs(amount) > 0 && Math.abs(amount) < 0.01 ? 6 : 2
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits,
  }).format(amount)
}

export function formatTokenCount(value: number): string {
  return value.toLocaleString('en-US')
}
