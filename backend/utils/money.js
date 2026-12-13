export function rupeesToPaise(rupees) {
  const value = Number(rupees);
  if (!Number.isFinite(value)) return NaN;
  return Math.round(value * 100);
}

export function paiseToRupees(paise) {
  return Math.round(Number(paise)) / 100;
}

export function taxPercent() {
  const raw = process.env.TAX_PERCENT;
  if (raw === undefined || raw === "") return 5;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 28) {
    throw new Error("TAX_PERCENT must be a number from 0 to 28");
  }
  return parsed;
}
