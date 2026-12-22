"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { track } from "@/lib/analytics/track";
import { postForm } from "@/lib/hrtc/post-form";
import { cancelForm } from "@/lib/hrtc/ticket-forms";
import { checkTicket, focusFirstError, TicketFields } from "./ticket-fields";
import { useLang } from "./language";

export function CancelForm() {
  const { t } = useLang();
  const [input, setInput] = useState({ ticket: "", mobile: "" });
  const [errors, setErrors] = useState<ReturnType<typeof checkTicket>>({});
  const [sent, setSent] = useState(false);
  return (
    <form noValidate className="glass grid gap-5 rounded-3xl p-4 sm:p-6" onSubmit={(e) => {
      e.preventDefault();
      const found = checkTicket(input);
      setErrors(found);
      if (focusFirstError(e.currentTarget, found)) return;
      postForm(cancelForm(input.ticket, input.mobile));
      setSent(true);
      track("cancel");
    }}>
      <TicketFields value={input} errors={errors} onChange={(v) => { setInput(v); setSent(false); }} />
      <button type="submit" className="btn btn-primary h-12 sm:justify-self-start">{t("Continue on HRTC ")}<ExternalLink className="size-4" aria-hidden="true" /></button>
      <p aria-live="polite" className="text-sm text-muted">
        {sent ? t("Finish in the HRTC tab. If it did not open, allow pop-ups and try again.") : t("Nothing is cancelled until you confirm on HRTC.")}
      </p>
    </form>
  );
}
