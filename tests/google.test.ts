import { describe, expect, it } from "vitest";
import { adminEmails, authUrl, emailFromIdToken } from "@/lib/admin/google";

const now = Date.UTC(2026, 11, 23);
const claims = {
  iss: "https://accounts.google.com", aud: "client-1", nonce: "n-1",
  exp: now / 1000 + 60, email: "Admin@Example.com", email_verified: true,
};
const token = (change: object = {}) => `x.${Buffer.from(JSON.stringify({ ...claims, ...change })).toString("base64url")}.y`;
const check = (value: string) => emailFromIdToken(value, { clientId: "client-1", nonce: "n-1", now });

describe("Google sign-in", () => {
  it("reads a verified email", () => expect(check(token())).toBe("admin@example.com"));

  it.each([
    ["another issuer", { iss: "https://evil.example" }],
    ["another app's token", { aud: "client-2" }],
    ["another sign-in attempt", { nonce: "n-2" }],
    ["an expired token", { exp: now / 1000 - 1 }],
    ["an unverified email", { email_verified: false }],
    ["no email", { email: undefined }],
  ])("refuses %s", (_, change) => expect(check(token(change))).toBeNull());

  it("refuses text that is not a token", () => expect(check("nonsense")).toBeNull());

  it("asks Google for only the email, with PKCE, state and nonce", () => {
    const url = new URL(authUrl({ clientId: "client-1", redirectUri: "https://x.test/cb", state: "s", nonce: "n", verifier: "v" }));
    expect(url.origin).toBe("https://accounts.google.com");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      scope: "openid email", state: "s", nonce: "n", redirect_uri: "https://x.test/cb", code_challenge_method: "S256",
    });
  });

  it("reads a comma-separated admin list", () =>
    expect(adminEmails(" A@b.com, c@d.com ,")).toEqual(["a@b.com", "c@d.com"]));
});
