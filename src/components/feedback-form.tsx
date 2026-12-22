"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { track } from "@/lib/analytics/track";
import { checkFeedback, countWords, FEEDBACK_LIMITS, KIND_IDS, KINDS, MAX_WORDS, type FeedbackInput } from "@/lib/feedback/types";
import { TextArea } from "./alert-cards";
import { Field } from "./field";
import { focusFirstError } from "./ticket-fields";
import { useLang } from "./language";

const EMPTY: FeedbackInput = { kind: "bug", name: "", email: "", text: "" };

export function FeedbackForm() {
  const { t } = useLang();
  const [input, setInput] = useState(EMPTY);
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<ReturnType<typeof checkFeedback>>({});
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (patch: Partial<FeedbackInput>) => {
    setInput((old) => ({ ...old, ...patch }));
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([k]) => !(k in patch))));
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = checkFeedback(input);
    setErrors(found);
    setProblem("");
    if (focusFirstError(e.currentTarget, found)) return;
    setBusy(true);
    try {
      const res = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...input, website }) });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: { message: string } } | null;
        return setProblem(json?.error?.message ?? t("Something went wrong. Try again."));
      }
      track("feedback", { outcome: "sent" });
      setSent(true);
    } catch {
      setProblem("You appear to be offline. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="raised rounded-2xl p-6 text-center" role="status">
        <p className="text-4xl" aria-hidden="true">✅</p>
        <h2 className="mt-3 text-xl font-bold">{t("Feedback sent")}</h2>
        <p className="mt-1 text-muted">{t("Thank you, {0}.").replace("{0}", input.name.trim())}</p>
        <button type="button" onClick={() => { setInput({ ...EMPTY, name: input.name, email: input.email }); setSent(false); }} className="btn raised-sm mt-5">{t("Send another")}</button>
      </div>
    );
  }
  return (
    <form noValidate onSubmit={submit} className="glass grid gap-5 rounded-3xl p-4 sm:p-6">
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-bold">{t("What is it about?")}</legend>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {KIND_IDS.map((id) => (
            <label key={id} className={`flex min-h-12 items-center gap-2.5 rounded-xl px-3 text-sm font-bold has-focus-visible:outline-3 has-focus-visible:outline-primary ${input.kind === id ? "pressed text-primary" : "raised-sm"}`}>
              <input type="radio" name="kind" value={id} checked={input.kind === id} onChange={() => set({ kind: id })} className="sr-only" />
              <span className="text-xl leading-none" aria-hidden="true">{KINDS[id].emoji}</span>{t(KINDS[id].label)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" value={input.name} error={errors.name} onChange={(name) => set({ name })} maxLength={FEEDBACK_LIMITS.name} autoComplete="name" />
        <Field label="Email (optional)" name="email" type="email" value={input.email} error={errors.email} onChange={(email) => set({ email })} maxLength={FEEDBACK_LIMITS.email} autoComplete="email" hint="Only if you would like a reply" />
      </div>
      <TextArea label="Description" name="text" rows={7} maxLength={FEEDBACK_LIMITS.text} value={input.text} error={errors.text} onChange={(text) => set({ text })}
        hint={`${countWords(input.text)} of ${MAX_WORDS} words${input.kind === "bug" ? ". Say what you did, what happened, and which device you use." : ""}`} />
      <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {problem && <p role="alert" className="font-bold text-accent">{t(problem)}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary h-12">{busy && <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />} {t("Send feedback")}</button>
      <p className="text-sm text-muted">{t("Only the Pahadi Bus admin sees this. It is deleted within 90 days. Leave out ticket numbers and payment details.")}</p>
    </form>
  );
}
