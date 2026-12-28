import { NextResponse } from "next/server";
import { badRequest, handleApiError } from "@/lib/api";
import { renameProduct } from "@/lib/repo";

type Params = { params: Promise<{ id: string }> };

/** Renomme un produit du catalogue. Body : { name: string } */
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return badRequest("JSON invalide");
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) return badRequest("Nom requis");

  try {
    const result = await renameProduct(id, name);
    if (result === "not_found") {
      return NextResponse.json({ error: "Produit introuvable" }, { status: 404 });
    }
    if (result === "conflict") {
      return NextResponse.json(
        { error: "Un autre produit porte déjà ce nom" },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
