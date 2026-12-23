import { NextResponse } from "next/server";
import { DriveError } from "./drive";
import type { CourseItem } from "./types";

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof DriveError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
  }
  console.error(err);
  return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 });
}

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Champ « par qui » : chaîne non vide trimée, sinon null. */
export function sanitizeBuyer(raw: unknown): string | null {
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}
export const MONTH_RE = /^\d{4}-\d{2}$/;

export function sanitizeItems(raw: unknown): CourseItem[] | null {
  if (!Array.isArray(raw)) return null;
  const items: CourseItem[] = [];
  for (const it of raw) {
    const name = typeof it?.name === "string" ? it.name.trim() : "";
    if (!name) continue;
    const quantity = Number(it.quantity);
    const estimatedPrice = Math.round(Number(it.estimatedPrice));
    const actualPrice =
      it.actualPrice === null || it.actualPrice === undefined
        ? null
        : Math.round(Number(it.actualPrice));
    if (!Number.isFinite(quantity) || quantity <= 0) return null;
    if (!Number.isFinite(estimatedPrice) || estimatedPrice < 0) return null;
    if (actualPrice !== null && (!Number.isFinite(actualPrice) || actualPrice < 0)) return null;
    items.push({
      id: typeof it.id === "string" && it.id ? it.id : crypto.randomUUID(),
      name,
      quantity,
      estimatedPrice,
      checked: Boolean(it.checked),
      actualPrice,
    });
  }
  return items;
}
