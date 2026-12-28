import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "dc_session";
export const OAUTH_STATE_COOKIE = "dc_oauth_state";
/** Cookie éphémère contenant le refresh token à afficher une fois sur /admin. */
export const ONE_TIME_TOKEN_COOKIE = "dc_rt_once";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 365; // 1 an

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("Variable d'environnement manquante : SESSION_SECRET");
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(): Promise<string> {
  return new SignJWT({ app: "cabascope" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string): Promise<boolean> {
  try {
    await jwtVerify(token, secretKey());
    return true;
  } catch {
    return false;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
};
