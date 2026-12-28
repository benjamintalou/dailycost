// Bilans minimaux : total dépensé par mois et par semaine (lundi-dimanche),
// comparé au budget cible éventuel. Les mois regroupent des semaines
// entières : chaque semaine compte dans le mois où tombe son dimanche.

import { mondayOf, statsMonthOf } from "./dates";
import { entryAmount, type Entry } from "./types";

export type PeriodTotal = {
  /** "2026-12" pour un mois, "2026-12-21" (lundi) pour une semaine. */
  key: string;
  total: number;
  count: number;
};

function totalsBy(entries: Entry[], keyOf: (date: string) => string): PeriodTotal[] {
  const map = new Map<string, PeriodTotal>();
  for (const entry of entries) {
    const amount = entryAmount(entry);
    if (amount === null) continue; // courses « prévues » exclues des totaux
    const key = keyOf(entry.date);
    const t = map.get(key) ?? { key, total: 0, count: 0 };
    t.total += amount;
    t.count += 1;
    map.set(key, t);
  }
  return [...map.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
}

export function monthlyTotals(entries: Entry[]): PeriodTotal[] {
  return totalsBy(entries, statsMonthOf);
}

export function weeklyTotals(entries: Entry[]): PeriodTotal[] {
  return totalsBy(entries, mondayOf);
}
