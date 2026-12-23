import { NextResponse, type NextRequest } from "next/server";
import { googleConfig, startSession, type LoginError } from "@/lib/admin/auth";
import { CALLBACK_PATH, emailFromIdToken, TOKEN_URL } from "@/lib/admin/google";
import { FLOW_COOKIE, siteOrigin } from "../flow";

async function signIn(request: NextRequest): Promise<LoginError | null> {
  const config = googleConfig();
  if (!config) return "not-configured";
  const [state, nonce, verifier] = (request.cookies.get(FLOW_COOKIE)?.value ?? "").split(".");
  const code = request.nextUrl.searchParams.get("code");
  if (!code || !state || !nonce || !verifier || request.nextUrl.searchParams.get("state") !== state) return "failed";
  try {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: siteOrigin(request) + CALLBACK_PATH,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json()) as { id_token?: unknown };
    if (!response.ok || typeof body.id_token !== "string") return "failed";
    const email = emailFromIdToken(body.id_token, { clientId: config.clientId, nonce, now: Date.now() });
    return email ? await startSession(email) : "failed";
  } catch {
    return "failed";
  }
}

export async function GET(request: NextRequest) {
  const error = await signIn(request);
  // A page, not a redirect: the session cookie is SameSite=Strict, and a redirect
  // chain that began at Google would not send it. This step is same-site.
  const response = error
    ? NextResponse.redirect(new URL(`/admin/login?error=${error}`, siteOrigin(request)))
    : new NextResponse('<!doctype html><meta http-equiv="refresh" content="0;url=/admin"><title>Signing in</title><a href="/admin">Continue</a>', {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
  response.cookies.set(FLOW_COOKIE, "", { path: "/admin/auth", maxAge: 0 });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
