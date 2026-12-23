import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { googleConfig, isAdmin, LOGIN_ERRORS } from "@/lib/admin/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  if (await isAdmin()) redirect("/admin");
  const { error } = await searchParams;
  // Only known codes are shown, never text from the address.
  const message = Object.entries(LOGIN_ERRORS).find(([code]) => code === error)?.[1];
  return (
    <div className="mx-auto grid min-h-dvh max-w-md content-center px-4 py-10">
      <div className="glass rounded-3xl p-5 sm:p-7">
        <h1 className="mb-5 text-2xl font-extrabold">Pahadi Bus admin</h1>
        {message && <p role="alert" className="mb-4 text-sm font-semibold text-accent">{message}</p>}
        {googleConfig() ? (
          /* A full page load: this leaves the site. */
          <a href="/admin/auth/google" className="btn btn-primary h-12 w-full">Sign in with Google</a>
        ) : (
          <p>Sign-in is off. Set <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code> and <code>ADMIN_EMAIL</code>, then restart or redeploy the app.</p>
        )}
      </div>
    </div>
  );
}
