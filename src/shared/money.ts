export function roundRatio(numerator: bigint, denominator: bigint): number {
  if (numerator < 0n || denominator <= 0n)
    throw new Error("Invalid rounding input");
  const result = Number((numerator + denominator / 2n) / denominator);
  if (!Number.isSafeInteger(result))
    throw new Error("Amount exceeds safe range");
  return result;
}
// Largest remainder allocation; ties follow original line order.
export function allocate(total: number, weights: number[]): number[] {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    weights.some((w) => !Number.isSafeInteger(w) || w < 0)
  )
    throw new Error("Invalid allocation");
  const sum = weights.reduce((a, b) => a + BigInt(b), 0n);
  if (sum === 0n) {
    if (total) throw new Error("Discount exceeds value");
    return weights.map(() => 0);
  }
  const rows = weights.map((w, i) => ({
    i,
    base: Number((BigInt(total) * BigInt(w)) / sum),
    rem: (BigInt(total) * BigInt(w)) % sum,
  }));
  let rest = total - rows.reduce((s, r) => s + r.base, 0);
  for (const row of [...rows].sort((a, b) =>
    a.rem === b.rem ? a.i - b.i : a.rem > b.rem ? -1 : 1,
  ))
    if (rest-- > 0) row.base++;
  return rows.map((r) => r.base);
}
export function tax(
  value: number,
  rateBps: number,
  inclusive: boolean,
  interstate: boolean,
) {
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    !Number.isInteger(rateBps) ||
    rateBps < 0 ||
    rateBps > 10000
  )
    throw new Error("Invalid tax input");
  const taxable = inclusive
    ? roundRatio(BigInt(value) * 10000n, BigInt(10000 + rateBps))
    : value;
  const totalTax = inclusive
    ? value - taxable
    : roundRatio(BigInt(value) * BigInt(rateBps), 10000n);
  const [cgst, sgst] = interstate ? [0, 0] : allocate(totalTax, [1, 1]);
  return {
    taxable,
    cgst,
    sgst,
    igst: interstate ? totalTax : 0,
    total: taxable + totalTax,
  };
}
export function fiscalYear(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")!.value),
    month = Number(parts.find((p) => p.type === "month")!.value);
  const start = month < 4 ? year - 1 : year;
  return `${String(start).slice(-2)}-${String(start + 1).slice(-2)}`;
}
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    paise / 100,
  );
export function parseMoney(value: string): number {
  if (!/^\d{1,7}(\.\d{0,2})?$/.test(value))
    throw new Error("Enter rupees with up to two decimal places");
  const [whole, decimal = ""] = value.split(".");
  return Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
}
