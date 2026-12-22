import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/forms";
import { isAdmin, isConfigured, MIN_PASSWORD } from "@/lib/admin/auth";
import { loginAction } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <div className="mx-auto grid min-h-dvh max-w-md content-center px-4 py-10">
      <div className="glass rounded-3xl p-5 sm:p-7">
        <h1 className="mb-5 text-2xl font-extrabold">Pahadi Bus admin</h1>
        {isConfigured() ? <LoginForm action={loginAction} /> : (
          <p>Sign-in is off. Set <code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code> (at least {MIN_PASSWORD} characters), then restart or redeploy the app.</p>
        )}
      </div>
    </div>
  );
}
