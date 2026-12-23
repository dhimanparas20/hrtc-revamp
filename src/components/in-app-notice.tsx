"use client";

import { useState } from "react";
import { useLang } from "./language";

/** Instagram and Facebook open links in their own browser, which may not open HRTC's tab. */
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB/;

/** Only rendered after a click, so the browser is always there to ask. */
export function InAppNotice() {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);
  if (!IN_APP.test(navigator.userAgent)) return null;
  return (
    <div role="note" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-booked p-4">
      <p className="max-w-prose text-sm font-bold">{t("Paying may not work inside this app. Open this page in Chrome or Safari before you fill in details.")}</p>
      <button type="button" className="btn raised-sm text-sm" onClick={() => void navigator.clipboard?.writeText(location.href).then(() => setCopied(true)).catch(() => {})}>
        {copied ? t("Link copied") : t("Copy link")}
      </button>
    </div>
  );
}
