"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { CATEGORIES, CATEGORY_IDS, checkReport, emptyReport, LIMITS, type Report, type ReportInput } from "@/lib/alerts/types";
import { track } from "@/lib/analytics/track";
import type { Place } from "@/lib/hrtc/types";
import { useApi } from "@/lib/use-api";
import { TextArea } from "./alert-cards";
import { useAlerts } from "./alerts-context";
import { Field } from "./field";
import { PlaceCombobox } from "./place-combobox";
import { focusFirstError } from "./ticket-fields";
import { useLang } from "./language";

const TIPS: Partial<Record<string, string>> = {
  accident: "If anyone is hurt or in danger, call 112 first.",
  behaviour: "Do not name anyone. We review these before they appear. This is not an official complaint to HRTC.",
  other: "We review these before they appear.",
};

export function ReportForm({ onDone }: { onDone: () => void }) {
  const { t } = useLang();
  const { add } = useAlerts();
  const [input, setInput] = useState<ReportInput>(() => emptyReport());
  const [from, setFrom] = useState<Place | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<ReturnType<typeof checkReport>>({});
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<"live" | "review" | null>(null);
  const places = useApi<Place[]>("/api/places");
  const lostFound = input.category === "lost_found";

  const set = (patch: Partial<ReportInput>) => {
    setInput((old) => ({ ...old, ...patch }));
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([k]) => !(k in patch) && !(k === "bus" && ("from" in patch || "to" in patch || "place" in patch)))));
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = checkReport(input);
    setErrors(found);
    setProblem("");
    if (focusFirstError(e.currentTarget, found)) return;
    setBusy(true);
    try {
      const res = await fetch("/api/alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, website }) });
      const json = (await res.json().catch(() => null)) as { report: Report; live: boolean; error?: { message: string } } | null;
      if (!res.ok || !json) return setProblem(json?.error?.message ?? t("Something went wrong. Try again."));
      if (json.live) add(json.report);
      track("report", { outcome: "sent" });
      setSent(json.live ? "live" : "review");
    } catch {
      setProblem("You appear to be offline. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="raised rounded-2xl p-6 text-center" role="status">
        <p className="text-4xl" aria-hidden="true">{sent === "live" ? "✅" : "🕒"}</p>
        <h3 className="mt-3 text-xl font-bold">{sent === "live" ? t("Your report is live") : t("Sent for review")}</h3>
        <p className="mt-1 text-muted">{sent === "live" ? t("Other travellers can see it now. Thank you.") : t("It will appear once we have checked it.")}</p>
        <button type="button" onClick={onDone} className="btn btn-primary mt-5">{t("See all reports")}</button>
      </div>
    );
  }

  const picker = (label: string, value: Place | null, onChange: (p: Place | null) => void, error?: string) => (
    <PlaceCombobox label={label} placeholder="Search a stop" value={value} onChange={onChange}
      places={places.data} loading={places.loading} loadError={places.error} onRetry={places.reload} error={error} />
  );

  return (
    <form noValidate onSubmit={submit} className="grid gap-5">
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-bold">{t("What happened?")}</legend>
        <div className="grid grid-cols-1 gap-2.5 min-[340px]:grid-cols-2">
          {CATEGORY_IDS.map((id) => (
            <label key={id} className={`flex min-h-12 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-bold has-focus-visible:outline-3 has-focus-visible:outline-primary ${input.category === id ? "pressed text-primary" : "raised-sm"}`}>
              <input type="radio" name="category" value={id} checked={input.category === id} onChange={() => set({ category: id })} className="sr-only" />
              <span className="text-xl leading-none" aria-hidden="true">{CATEGORIES[id].emoji}</span>{t(CATEGORIES[id].label)}
            </label>
          ))}
        </div>
        {errors.category && <p className="mt-1.5 text-sm font-semibold text-accent">{t(errors.category)}</p>}
        {TIPS[input.category] && <p className="pressed mt-3 rounded-xl p-3 text-sm font-semibold">{t(TIPS[input.category]!)}</p>}
      </fieldset>

      {lostFound && (
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-bold">{t("Did you lose it or find it?")}</legend>
          <div className="grid grid-cols-2 gap-2.5">
            {([["lost", "🔍", "I lost it"], ["found", "🎒", "I found it"]] as const).map(([kind, emoji, label]) => (
              <label key={kind} className={`flex min-h-12 items-center gap-2.5 rounded-xl px-3 text-sm font-bold has-focus-visible:outline-3 has-focus-visible:outline-primary ${input.kind === kind ? "pressed text-primary" : "raised-sm"}`}>
                <input type="radio" name="kind" value={kind} checked={input.kind === kind} onChange={() => set({ kind })} className="sr-only" />
                <span className="text-xl leading-none" aria-hidden="true">{emoji}</span>{t(label)}
              </label>
            ))}
          </div>
          {errors.kind && <p className="mt-1.5 text-sm font-semibold text-accent">{t(errors.kind)}</p>}
        </fieldset>
      )}

      <fieldset className="grid min-w-0 gap-4">
        <legend className="mb-2 text-sm text-muted"><b className="text-ink">{t("Where?")}</b> {t("Fill in at least one.")}</legend>
        <Field label="Bus or service number" name="bus" value={input.bus} error={errors.bus} onChange={(bus) => set({ bus })} maxLength={LIMITS.bus} autoComplete="off" placeholder="HP 63 1234 or 1268" />
        {picker("Route from", from, (p) => { setFrom(p); set({ from: p?.id ?? "" }); })}
        {picker("Route to", to, (p) => { setTo(p); set({ to: p?.id ?? "" }); }, errors.to)}
        <Field label="Place" name="place" value={input.place} error={errors.place} onChange={(place) => set({ place })} maxLength={LIMITS.place} autoComplete="off" placeholder="Near Swarghat" />
      </fieldset>

      <Field label={lostFound ? t("When, roughly?") : t("When did it happen?")} name="when" type="datetime-local" value={input.when} error={errors.when} onChange={(when) => set({ when })} hint="India time" />
      <TextArea label="Description" name="text" value={input.text} error={errors.text} onChange={(text) => set({ text })} hint="Everyone can read this. Leave out names, phone numbers and emails." />
      {lostFound && (
        <Field label="Your mobile number or email" name="contact" value={input.contact} error={errors.contact} onChange={(contact) => set({ contact })} maxLength={LIMITS.contact} autoComplete="tel"
          hint="Only the Pahadi Bus admin sees this, to connect you. It is deleted within 90 days." />
      )}
      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {problem && <p role="alert" className="font-bold text-accent">{t(problem)}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary h-12">
        {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />} {t("Send report")}
      </button>
      <p className="text-sm text-muted">{t("Reports are shared with travellers on Pahadi Bus. They are not sent to HRTC.")}</p>
    </form>
  );
}
