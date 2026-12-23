import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ONE_TIME_TOKEN_COOKIE } from "@/lib/session";

/** Supprime le cookie éphémère une fois le refresh token copié. */
export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(ONE_TIME_TOKEN_COOKIE);
  return NextResponse.json({ ok: true });
}
