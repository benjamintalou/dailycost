import { NextResponse } from "next/server";
import {
  DATE_RE,
  badRequest,
  handleApiError,
  sanitizeBuyer,
  sanitizeItems,
} from "@/lib/api";
import { addEntry } from "@/lib/repo";
import type { Entry } from "@/lib/types";

/** Création d'une course « prévue » ou d'une dépense rapide. */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return badRequest("JSON invalide");
  }

  const store = typeof body.store === "string" ? body.store.trim() : "";
  const date = typeof body.date === "string" ? body.date : "";
  if (!store) return badRequest("Magasin requis");
  if (!DATE_RE.test(date)) return badRequest("Date invalide");

  const buyer = sanitizeBuyer(body.buyer);
  const now = new Date().toISOString();
  let entry: Entry;

  if (body.type === "depense") {
    const amount = Math.round(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) return badRequest("Montant invalide");
    entry = {
      id: crypto.randomUUID(),
      type: "depense",
      store,
      buyer,
      date,
      amount,
      createdAt: now,
      updatedAt: now,
    };
  } else if (body.type === "course") {
    const items = sanitizeItems(body.items);
    if (!items || items.length === 0) return badRequest("Au moins un article est requis");
    entry = {
      id: crypto.randomUUID(),
      type: "course",
      status: "prevue",
      store,
      buyer,
      date,
      items,
      actualTotal: null,
      createdAt: now,
      updatedAt: now,
      closedAt: null,
    };
  } else {
    return badRequest("Type d'entrée inconnu");
  }

  try {
    await addEntry(entry);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
