"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowRight, Check, Flag, MessageSquare, ShieldCheck } from "lucide-react";
import { CATEGORIES, LEVELS, LIMITS, reportEmoji, timeAgo, type Report, type Update } from "@/lib/alerts/types";
import { Moment } from "./times";
import { Field } from "./field";
import { useLang } from "./language";

/** The current minute. Relative times refresh together. */
function useNow(): number {
  return useSyncExternalStore(
    (onChange) => { const t = setInterval(onChange, 60_000); return () => clearInterval(t); },
    () => Math.floor(Date.now() / 60_000) * 60_000 + 59_999,
    () => 0,
  );
}

export function EmojiBadge({ children }: { children: string }) {
  return <span className="pressed grid size-11 shrink-0 place-items-center rounded-xl text-xl leading-none" aria-hidden="true">{children}</span>;
}

function Where({ from, to, bus, place }: Pick<Report, "from" | "to" | "bus" | "place">) {
  const { t } = useLang();
  if (!from && !to && !bus && !place) return null;
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm font-semibold">
      {(from || to) && <span className="inline-flex flex-wrap items-center gap-x-1.5">{from && t(from.name)}{from && to && <ArrowRight className="size-3.5 text-accent" aria-label={t("to")} />}{to && t(to.name)}</span>}
      {bus && <span className="rounded-md border border-line px-1.5">{t(`Bus ${bus}`)}</span>}
      {place && <span>{place}</span>}
    </p>
  );
}

const EDGE = { info: "border-l-primary", warning: "border-l-marigold", urgent: "border-l-accent" } as const;

export function UpdateCard({ update: u }: { update: Update }) {
  const { lang, t } = useLang();
  const now = useNow();
  return (
    <article className={`raised rounded-2xl border-l-4! p-4 ${EDGE[u.level]}`}>
      <div className="flex gap-3">
        <EmojiBadge>{LEVELS[u.level].emoji}</EmojiBadge>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-muted">{t(LEVELS[u.level].label)}, <time dateTime={new Date(u.t).toISOString()}>{t(timeAgo(u.t, now))}</time></p>
          <h3 className="leading-snug font-bold wrap-anywhere">{(lang === "hi" && u.titleHi) || u.title}</h3>
          <Where from={u.from} to={u.to} />
          <p className="mt-1.5 text-sm whitespace-pre-line wrap-anywhere">{(lang === "hi" && u.textHi) || u.text}</p>
        </div>
      </div>
    </article>
  );
}

async function send(id: string, method: "POST" | "PUT", body: unknown): Promise<string | null> {
  try {
    const res = await fetch(`/api/alerts/${id}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return null;
    return (await res.json().catch(() => null))?.error?.message ?? "Something went wrong. Try again.";
  } catch {
    return "You appear to be offline. Try again.";
  }
}

export function ReportCard({ report: r, compact = false }: { report: Report; compact?: boolean }) {
  const { t } = useLang();
  const now = useNow();
  const [voted, setVoted] = useState<"confirm" | "flag" | null>(null);
  const [replying, setReplying] = useState(false);
  const [notice, setNotice] = useState("");
  const lostFound = r.category === "lost_found";
  const title = lostFound ? (r.kind === "found" ? t("Found item") : t("Lost item")) : t(CATEGORIES[r.category].label);

  async function cast(action: "confirm" | "flag") {
    setVoted(action);
    const problem = await send(r.id, "POST", { action });
    if (problem) setVoted(null);
    setNotice(problem ?? (action === "flag" ? t("Thanks. We will check this report.") : ""));
  }
  const small = "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold disabled:opacity-60";

  return (
    <article className="raised rounded-2xl p-4">
      <div className="flex gap-3">
        <EmojiBadge>{reportEmoji(r)}</EmojiBadge>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="leading-snug font-bold">{title}</h3>
            <p className="text-xs font-semibold text-muted"><time dateTime={new Date(r.t).toISOString()}>{t(timeAgo(r.t, now))}</time></p>
          </div>
          <Where {...r} />
          <p className="mt-1.5 text-sm whitespace-pre-line wrap-anywhere">{r.text}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-muted">
            <span>{lostFound ? t("Around") : t("Happened")} <Moment t={r.when} />.</span>
            {r.verified ? <span className="inline-flex items-center gap-1 text-primary"><ShieldCheck className="size-3.5" aria-hidden="true" /> {t("Checked by Pahadi Bus")}</span> : <span>{t("Not verified.")}</span>}
          </p>
        </div>
      </div>
      {!compact && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {lostFound ? (
            <button type="button" aria-expanded={replying} onClick={() => setReplying((v) => !v)} className={`${small} raised-sm`}>
              <MessageSquare className="size-4" aria-hidden="true" /> {r.kind === "found" ? t("This is mine") : t("I found this")}
            </button>
          ) : (
            <button type="button" disabled={voted !== null} onClick={() => cast("confirm")} className={`${small} raised-sm`}>
              <Check className="size-4" aria-hidden="true" /> {t("I saw this too")}{r.confirms + (voted === "confirm" ? 1 : 0) > 0 && ` (${r.confirms + (voted === "confirm" ? 1 : 0)})`}
            </button>
          )}
          <button type="button" disabled={voted !== null} onClick={() => cast("flag")} className={`${small} text-muted hover:underline`}>
            <Flag className="size-4" aria-hidden="true" /> {t("Report as wrong")}
          </button>
        </div>
      )}
      {replying && <ReplyForm report={r} onDone={() => { setReplying(false); setNotice("Sent. We will use your contact details to connect you."); }} />}
      <p aria-live="polite" className="text-sm font-semibold empty:hidden">{t(notice)}</p>
    </article>
  );
}

function ReplyForm({ report, onDone }: { report: Report; onDone: () => void }) {
  const { t } = useLang();
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form noValidate className="mt-3 grid gap-3 border-t border-line pt-3" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      const problem = await send(report.id, "PUT", { contact, message });
      setBusy(false);
      if (problem) setError(problem);
      else onDone();
    }}>
      <Field label="Your mobile number or email" value={contact} onChange={setContact} maxLength={LIMITS.contact} autoComplete="tel" hint="Only the Pahadi Bus admin sees this." />
      <TextArea label={report.kind === "found" ? t("Describe the item so we know it is yours") : t("Where is the item now?")} value={message} onChange={setMessage} />
      {error && <p role="alert" className="text-sm font-bold text-accent">{t(error)}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary justify-self-start">{t("Send privately")}</button>
    </form>
  );
}

export function TextArea({ label, value, onChange, error, name, hint, rows = 4, maxLength = LIMITS.text }: { label: string; value: string; onChange: (v: string) => void; error?: string; name?: string; hint?: string; rows?: number; maxLength?: number }) {
  const { t } = useLang();
  return (
    <label className="block min-w-0 text-sm">
      <span className="mb-1.5 block font-bold">{t(label)}</span>
      <textarea name={name} value={value} onChange={(e) => onChange(e.target.value)} rows={rows} maxLength={maxLength} aria-invalid={Boolean(error)}
        className={`pressed w-full rounded-xl px-3.5 py-3 text-base font-semibold ${error ? "border-accent!" : ""}`} />
      <span className={`mt-1 block ${error ? "font-semibold text-accent" : "text-muted"}`}>{t(error ?? hint ?? "")}</span>
    </label>
  );
}
