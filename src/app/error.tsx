"use client";

import { useLang } from "@/components/language";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useLang();
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-3xl font-bold">{t("This page could not load")}</h1>
      <p className="mt-2 text-muted">{t("Nothing was booked. Try loading it again.")}</p>
      <button type="button" onClick={reset} className="btn btn-primary mt-6">{t("Try again")}</button>
    </div>
  );
}
