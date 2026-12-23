import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appUrl, requireEnv } from "@/lib/env";
import { OAUTH_STATE_COOKIE, ONE_TIME_TOKEN_COOKIE } from "@/lib/session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  cookieStore.delete(OAUTH_STATE_COOKIE);

  const adminUrl = (params: string) => NextResponse.redirect(`${appUrl()}/admin${params}`);

  if (error) return adminUrl(`?oauth_error=${encodeURIComponent(error)}`);
  if (!code || !state || state !== expectedState) {
    return adminUrl("?oauth_error=state_invalide");
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: requireEnv("GOOGLE_CLIENT_ID"),
      client_secret: requireEnv("GOOGLE_CLIENT_SECRET"),
      redirect_uri: `${appUrl()}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });

  if (!res.ok) {
    console.error("Échec de l'échange OAuth :", await res.text());
    return adminUrl("?oauth_error=echange_refuse");
  }

  const data = (await res.json()) as { refresh_token?: string };
  if (!data.refresh_token) {
    return adminUrl("?oauth_error=pas_de_refresh_token");
  }

  cookieStore.set(ONE_TIME_TOKEN_COOKIE, data.refresh_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return adminUrl("?oauth=ok");
}
