const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
  useGrouping: true,
});

export function formatRupiah(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  return `Rp${rupiahFormatter.format(Math.round(safe))}`;
}

export const SOLD_COUNT_MIN = 10;

export function formatRating(n: number): string {
  return n.toFixed(1).replace(".", ",");
}

export function formatSoldCount(n: number): string {
  if (n < 1000) return String(n);
  return `${String(Math.floor(n / 100) / 10).replace(".", ",")} rb`;
}
