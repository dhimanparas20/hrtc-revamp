import Link from "next/link";
import { LogOut } from "lucide-react";
import { AdminNav } from "@/components/admin/nav";
import { ClockToggle } from "@/components/times";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireAdmin } from "@/lib/admin/auth";
import { countPending } from "@/lib/alerts/store";
import { countNewFeedback } from "@/lib/feedback/store";
import { logoutAction } from "../actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const [pending, feedback] = await Promise.all([countPending().catch(() => 0), countNewFeedback().catch(() => 0)]);
  return (
    <div className="mx-auto max-w-7xl px-3 pb-12 sm:px-6">
      <header className="glass sticky top-3 z-30 mt-3 rounded-2xl p-1.5 pl-3">
        <div className="flex items-center justify-between gap-2">
          <Link href="/admin" className="flex min-h-11 items-center font-display text-lg font-bold">Admin</Link>
          <div className="hidden min-w-0 lg:block"><AdminNav pending={pending} feedback={feedback} /></div>
          <div className="flex items-center gap-1.5">
            <Link href="/" className="btn px-3 text-sm hover:underline">View site</Link>
            <ClockToggle /><ThemeToggle />
            <form action={logoutAction}><button type="submit" aria-label="Sign out" title="Sign out" className="raised-sm grid size-11 place-items-center rounded-xl"><LogOut className="size-5" aria-hidden="true" /></button></form>
          </div>
        </div>
      </header>
      <div className="mt-3 lg:hidden"><AdminNav pending={pending} feedback={feedback} /></div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
