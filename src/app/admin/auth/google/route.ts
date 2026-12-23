import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { googleConfig } from "@/lib/admin/auth";
import { authUrl, CALLBACK_PATH } from "@/lib/admin/google";
import { FLOW_COOKIE, siteOrigin } from "./flow";

export async function GET(request: NextRequest) {
  const origin = siteOrigin(request);
  const config = googleConfig();
  if (!config) return NextResponse.redirect(new URL("/admin/login?error=not-configured", origin));
  const [state, nonce, verifier] = [0, 1, 2].map(() => randomBytes(32).toString("base64url")) as [string, string, string];
  const response = NextResponse.redirect(authUrl({ clientId: config.clientId, redirectUri: origin + CALLBACK_PATH, state, nonce, verifier }));
  // Lax, because Google's redirect back is a cross-site navigation.
  response.cookies.set(FLOW_COOKIE, [state, nonce, verifier].join("."), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/admin/auth", maxAge: 600,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
