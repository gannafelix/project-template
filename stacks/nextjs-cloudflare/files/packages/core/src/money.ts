// Example of a pure rule in core: money is stored as an integer (VND) and formatted only for display. Delete once there
// is real business logic.

const VND_FORMAT = new Intl.NumberFormat("vi-VN");

/** 1500000 → "1.500.000 ₫". Throws if not a non-negative integer: money never has a fractional part. */
export function formatVnd(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError(`Invalid amount: ${amount}`);
  return `${VND_FORMAT.format(amount)} ₫`;
}
