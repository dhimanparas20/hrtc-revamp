"use client";

import { ExternalLink } from "lucide-react";
import { track } from "@/lib/analytics/track";
import { HRTC_CANCEL } from "@/lib/hrtc/urls";
import { useLang } from "./language";

/** HRTC cancels tickets only on its own website, so this links there. */
export function CancelForm() {
  const { t } = useLang();
  return (
    <div className="glass grid gap-5 rounded-3xl p-4 sm:p-6">
      <p>{t("HRTC cancels tickets only on its own website, and it may send you a one-time code there.")}</p>
      <a href={HRTC_CANCEL} target="_blank" rel="noreferrer" onClick={() => track("cancel")} className="btn btn-primary h-12 sm:justify-self-start">
        {t("Continue on HRTC ")}<ExternalLink className="size-4" aria-hidden="true" />
      </a>
      <p className="text-sm text-muted">{t("Nothing is cancelled until you confirm on HRTC.")}</p>
    </div>
  );
}
