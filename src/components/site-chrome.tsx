"use client";

import Link from "next/link";
import { Ticket } from "lucide-react";
import { HRTC_HOME } from "@/lib/hrtc/urls";
import { AlertsBell } from "./alerts-bell";
import { LanguageToggle } from "./language";
import { ClockToggle } from "./times";
import { ThemeToggle } from "./theme-toggle";
import { useLang } from "./language";

export function SiteHeader() {
  const { t } = useLang();
  return (
    <header className="sticky top-0 z-30 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="glass mx-auto flex max-w-6xl items-center justify-between gap-2 rounded-2xl py-1.5 pr-1.5 pl-3 sm:pl-4">
        <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-lg">
          <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden="true">
            <rect width="64" height="64" rx="16" fill="#0d6650" />
            <path d="M8 46 24 20l9 14 6-9 17 21z" fill="#fff" />
            <circle cx="46" cy="17" r="6" fill="#f0a92b" />
          </svg>
          <span className="font-display text-lg leading-none font-bold max-[439px]:sr-only">{t("Pahadi Bus")}</span>
        </Link>
        <nav aria-label={t("Main")} className="flex items-center gap-1.5">
          <Link href="/ticket" aria-label={t("My ticket")} className="btn min-w-11 px-3 text-sm hover:underline max-[439px]:px-0"><Ticket className="size-5 min-[440px]:hidden" aria-hidden="true" /><span className="max-[439px]:sr-only">{t("My ticket")}</span></Link>
          <Link href="/cancel" className="btn hidden px-3 text-sm hover:underline sm:inline-flex">{t("Cancel")}</Link>
          <LanguageToggle />
          <AlertsBell />
          <ClockToggle />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { lang, t } = useLang();
  const style = "inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink";
  return (
    <footer className="mt-16">
      <div className="weave" aria-hidden="true" />
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 pt-7 pb-2 text-sm text-muted md:flex-row md:items-start md:justify-between">
        <p className="max-w-prose">
          {t("Pahadi Bus is an independent project and is not affiliated with HRTC. Timings, seats and fares come from HRTC. Payment, tickets, cancellations and refunds are handled on the HRTC website.")}
        </p>
        <ul className="flex flex-wrap gap-x-5">
          <li><Link href="/buses" className={style}>{t("Bus routes")}</Link></li>
          <li><Link href="/ticket" className={style}>{t("Find a ticket")}</Link></li>
          <li><Link href="/cancel" className={style}>{t("Cancel a ticket")}</Link></li>
          <li><Link href="/alerts" className={style}>{t("Alerts")}</Link></li>
          <li><Link href="/feedback" className={style}>{t("Send feedback")}</Link></li>
          <li><Link href="/privacy" className={style}>{t("Privacy")}</Link></li>
          <li><a href={HRTC_HOME} target="_blank" rel="noreferrer" className={style}>{t("HRTC website")}</a></li>
        </ul>
      </div>
      <p className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-sm font-semibold text-muted">
        {t("Built with ")}<span role="img" aria-label={t("love")}>❤️</span> {t("by")} <a href="https://github.com/dhimanparas20" target="_blank" rel="noreferrer" className={style}>dhimanparas20</a>{lang === "hi" && " ने बनाया"}
      </p>
    </footer>
  );
}
