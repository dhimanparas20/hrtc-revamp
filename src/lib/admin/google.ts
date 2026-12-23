// Google sign-in (OpenID Connect, authorization code with PKCE). Pure, so the checks can be tested.
import { createHash } from "node:crypto";

export const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const TOKEN_URL = "https://oauth2.googleapis.com/token";
export const CALLBACK_PATH = "/admin/auth/google/callback";

export const adminEmails = (value = ""): string[] =>
  value.split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);

export function authUrl(o: { clientId: string; redirectUri: string; state: string; nonce: string; verifier: string }): string {
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    response_type: "code",
    scope: "openid email",
    state: o.state,
    nonce: o.nonce,
    code_challenge: createHash("sha256").update(o.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}

/**
 * The verified email inside an ID token, or null. The signature is not checked, so only
 * pass a token that came straight from TOKEN_URL over HTTPS, never one from the browser.
 */
export function emailFromIdToken(token: string, expected: { clientId: string; nonce: string; now: number }): string | null {
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as Record<string, unknown>;
    const ok =
      (claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com") &&
      claims.aud === expected.clientId &&
      claims.nonce === expected.nonce &&
      typeof claims.exp === "number" && claims.exp * 1000 > expected.now &&
      claims.email_verified === true;
    return ok && typeof claims.email === "string" ? claims.email.toLowerCase() : null;
  } catch {
    return null;
  }
}
