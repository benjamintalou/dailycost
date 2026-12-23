import { NextResponse } from "next/server";
import { badRequest, handleApiError } from "@/lib/api";
import { getSettings, saveSettings } from "@/lib/repo";

export async function GET() {
  try {
    return NextResponse.json(await getSettings());
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return badRequest("JSON invalide");
  }

  const budget = (body.budget ?? {}) as Record<string, unknown>;
  const parse = (v: unknown): number | null => {
    if (v === null || v === undefined || v === "") return null;
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  try {
    await saveSettings({
      version: 1,
      budget: { monthly: parse(budget.monthly), weekly: parse(budget.weekly) },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
