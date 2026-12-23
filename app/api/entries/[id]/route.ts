import { NextResponse } from "next/server";
import {
  DATE_RE,
  MONTH_RE,
  badRequest,
  handleApiError,
  sanitizeBuyer,
  sanitizeItems,
} from "@/lib/api";
import { deleteEntry, findEntry, updateCatalogFromCourse, updateEntry } from "@/lib/repo";
import type { CourseEntry, DepenseEntry, Entry } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

/**
 * Mise à jour d'une entrée (édition, coches en magasin, clôture, réouverture).
 * Body : { month: "YYYY-MM" (mois actuel de l'entrée), entry: {...}, close?: boolean, reopen?: boolean }
 * `close: true` passe la course au statut « effectuée » et met à jour le
 * catalogue des prix.
 */
export async function PUT(request: Request, { params }: Params) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return badRequest("JSON invalide");
  }

  const month = typeof body.month === "string" ? body.month : "";
  if (!MONTH_RE.test(month)) return badRequest("Mois invalide");

  try {
    const found = await findEntry(id, month);
    if (!found) return NextResponse.json({ error: "Entrée introuvable" }, { status: 404 });
    const existing = found.entry;

    const patch = (body.entry ?? {}) as Record<string, unknown>;
    const store =
      typeof patch.store === "string" && patch.store.trim()
        ? patch.store.trim()
        : existing.store;
    const date =
      typeof patch.date === "string" && DATE_RE.test(patch.date)
        ? patch.date
        : existing.date;
    const buyer =
      patch.buyer !== undefined ? sanitizeBuyer(patch.buyer) : (existing.buyer ?? null);
    const now = new Date().toISOString();

    let entry: Entry;
    if (existing.type === "depense") {
      const amount =
        patch.amount !== undefined ? Math.round(Number(patch.amount)) : existing.amount;
      if (!Number.isFinite(amount) || amount <= 0) return badRequest("Montant invalide");
      entry = {
        ...existing,
        store,
        buyer,
        date,
        amount,
        updatedAt: now,
      } satisfies DepenseEntry;
    } else {
      const items =
        patch.items !== undefined ? sanitizeItems(patch.items) : existing.items;
      if (!items || items.length === 0) return badRequest("Au moins un article est requis");

      let status = existing.status;
      let closedAt = existing.closedAt;
      const actualTotal =
        patch.actualTotal !== undefined
          ? patch.actualTotal === null
            ? null
            : Math.round(Number(patch.actualTotal))
          : existing.actualTotal;
      if (actualTotal !== null && (!Number.isFinite(actualTotal) || actualTotal < 0)) {
        return badRequest("Total réel invalide");
      }

      if (body.close === true) {
        if (actualTotal === null) return badRequest("Total réel requis pour clôturer");
        status = "effectuee";
        closedAt = now;
      } else if (body.reopen === true) {
        status = "prevue";
        closedAt = null;
      }

      entry = {
        ...existing,
        store,
        buyer,
        date,
        items,
        status,
        actualTotal,
        closedAt,
        updatedAt: now,
      } satisfies CourseEntry;
    }

    await updateEntry(id, found.month, entry);

    if (body.close === true && entry.type === "course") {
      await updateCatalogFromCourse(entry);
    }

    return NextResponse.json({ entry });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const { id } = await params;
  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (!MONTH_RE.test(month)) return badRequest("Mois invalide");

  try {
    const found = await findEntry(id, month);
    if (!found) return NextResponse.json({ error: "Entrée introuvable" }, { status: 404 });
    await deleteEntry(id, found.month);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
