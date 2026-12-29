// Utilitaires de dates sans dépendance : mois civils et semaines lundi-dimanche.
//
// Deux notions de « mois » coexistent :
// - le mois civil (monthOf) : sert au stockage des fichiers par mois ;
// - le mois statistique (statsMonthOf) : les bilans regroupent des semaines
//   entières (lundi-dimanche), chaque semaine étant rattachée au mois où
//   tombe son dimanche. Ex. : la semaine du 28/12/2026 au 03/01/2027 compte
//   dans janvier 2027.

const pad = (n: number) => String(n).padStart(2, "0");

function toIso(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Ajoute n jours (n peut être négatif) à une date ISO. */
function addDays(dateIso: string, n: number): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  return toIso(new Date(y, m - 1, d + n));
}

/** "2026-12-23" -> "2026-12" (mois civil, utilisé pour le stockage). */
export function monthOf(dateIso: string): string {
  return dateIso.slice(0, 7);
}

/** Mois civil courant "YYYY-MM". */
export function currentMonth(): string {
  return monthOf(toIso(new Date()));
}

/** Lundi (ISO YYYY-MM-DD) de la semaine contenant la date donnée. */
export function mondayOf(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const day = date.getDay(); // 0 = dimanche
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return toIso(date);
}

/** Lundi (ISO YYYY-MM-DD) de la semaine courante. */
export function currentWeek(): string {
  return mondayOf(toIso(new Date()));
}

/** Dimanche (ISO YYYY-MM-DD) de la semaine contenant la date donnée. */
export function sundayOf(dateIso: string): string {
  return addDays(mondayOf(dateIso), 6);
}

/**
 * Mois statistique "YYYY-MM" d'une date : celui où se termine sa semaine
 * (lundi-dimanche). La semaine du 28/12/2026 au 03/01/2027 -> "2027-01".
 */
export function statsMonthOf(dateIso: string): string {
  return monthOf(sundayOf(dateIso));
}

/** Mois statistique courant "YYYY-MM". */
export function currentStatsMonth(): string {
  return statsMonthOf(toIso(new Date()));
}

/**
 * Bornes du mois statistique : du lundi de sa première semaine au dimanche
 * de sa dernière. Ex. "2027-01" -> { start: "2026-12-28", end: "2027-01-31" }.
 */
export function statsMonthRange(month: string): { start: string; end: string } {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const last = new Date(y, m, 0);
  const firstSunday = addDays(toIso(first), (7 - first.getDay()) % 7);
  const lastSunday = addDays(toIso(last), -last.getDay());
  return { start: addDays(firstSunday, -6), end: lastSunday };
}

/** Nombre de semaines (4 ou 5) du mois statistique "YYYY-MM". */
export function statsMonthWeekCount(month: string): number {
  const { start, end } = statsMonthRange(month);
  const toDate = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const days = Math.round(
    (toDate(end).getTime() - toDate(start).getTime()) / 86_400_000,
  );
  return (days + 1) / 7;
}

/** "2026-12" -> mois précédent "2026-11" */
export function previousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(y, m - 2, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}
