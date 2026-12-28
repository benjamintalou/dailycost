const eur = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

/** 1250 (centimes) -> "12,50 €" */
export function formatCents(cents: number): string {
  return eur.format(cents / 100);
}

/** 1250 -> 12.5 (pour pré-remplir un champ en euros) */
export function centsToEuros(cents: number): number {
  return cents / 100;
}

/** 12.5 -> 1250 */
export function eurosToCents(euros: number): number {
  return Math.round(euros * 100);
}

const dateFmt = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** "2026-12-23" -> "23/12/2026" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return dateFmt.format(new Date(y, m - 1, d));
}

/** ("2026-12-28", "2027-01-03") -> "Du 28/12/2026 au 03/01/2027" */
export function formatPeriod(startIso: string, endIso: string): string {
  return `Du ${formatDate(startIso)} au ${formatDate(endIso)}`;
}

const monthFmt = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
});

/** "2026-12" -> "décembre 2026" */
export function formatMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const label = monthFmt.format(new Date(y, m - 1, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Date locale du jour en ISO YYYY-MM-DD. */
export function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
