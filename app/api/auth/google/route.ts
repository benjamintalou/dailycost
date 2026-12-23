import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appUrl, requireEnv } from "@/lib/env";
import { OAUTH_STATE_COOKIE } from "@/lib/session";

export async function GET() {
  const clientId = requireEnv("GOOGLE_CLIENT_ID");
  const state = crypto.randomUUID();

  const cookieStore = await cookies();
  cookieStore.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${appUrl()}/api/auth/google/callback`,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/drive",
    access_type: "offline",
    prompt: "consent",
    state,
  });

  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
  );
}
