export function describeAmount(amount: number): string {
  if (amount < 0) {
    return 'negative';
  }
  if (amount === 0) {
    return 'zero';
  }
  if (amount < 100) {
    return 'small';
  }
  if (amount < 1000) {
    return 'medium';
  }
  return 'large';
}
