"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LEVELS, LIMITS, type Level } from "@/lib/alerts/types";
import type { Place } from "@/lib/hrtc/types";
import { useApi } from "@/lib/use-api";
import { TextArea } from "../alert-cards";
import { Field } from "../field";
import { PlaceCombobox } from "../place-combobox";

export interface Result { ok: boolean; message: string }
export type Action = (previous: Result | null, data: FormData) => Promise<Result | null>;

const Notice = ({ result }: { result: Result | null }) =>
  <p aria-live="polite" className={`text-sm font-semibold empty:hidden ${result?.ok ? "text-primary" : "text-accent"}`}>{result?.message}</p>;

interface ButtonProps {
  action: Action;
  values?: Record<string, string>;
  children: React.ReactNode;
  /** Asks for a second click with this text. */
  confirm?: string;
  danger?: boolean;
  primary?: boolean;
}

export function ActionButton({ action, values = {}, children, confirm, danger, primary }: ButtonProps) {
  const [result, submit, busy] = useActionState(action, null);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => setAsking(false), 5_000);
    return () => clearTimeout(timer);
  }, [asking]);
  return (
    <form action={(data) => { setAsking(false); submit(data); }} className="inline-flex flex-wrap items-center gap-2">
      {Object.entries(values).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <button type={confirm && !asking ? "button" : "submit"} disabled={busy} onClick={confirm && !asking ? (e) => { e.preventDefault(); setAsking(true); } : undefined}
        className={`btn px-3.5 text-sm ${asking ? "bg-accent text-bg" : primary ? "btn-primary" : `raised-sm ${danger ? "text-accent" : ""}`}`}>
        {asking ? confirm : children}
      </button>
      <Notice result={result} />
    </form>
  );
}

/** Limits a visitor's address for a chosen time. */
export function GuardForm({ action, id }: { action: Action; id: string }) {
  const [result, submit, busy] = useActionState(action, null);
  return (
    <form action={submit} className="grid gap-3">
      <input type="hidden" name="id" value={id} />
      <label className="text-sm font-bold"><span className="mb-1.5 block">For how long</span>
        <select name="hours" defaultValue="1" className="pressed h-12 w-full rounded-xl px-3 text-base font-semibold">
          <option value="1" className="bg-surface">1 hour</option><option value="24" className="bg-surface">1 day</option><option value="168" className="bg-surface">1 week</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2.5">
        <button type="submit" name="mode" value="slow" disabled={busy} className="btn raised-sm text-sm">Slow down</button>
        <button type="submit" name="mode" value="block" disabled={busy} className="btn raised-sm text-sm text-accent">Block</button>
      </div>
      <Notice result={result} />
    </form>
  );
}

/** For what cannot be undone. The word has to be typed. */
export function TypedConfirm({ action, word, label }: { action: Action; word: string; label: string }) {
  const [result, submit, busy] = useActionState(action, null);
  const [text, setText] = useState("");
  return (
    <form action={submit} className="grid gap-3 sm:max-w-sm">
      <Field label={`Type ${word} to confirm`} name="confirm" value={text} onChange={setText} autoComplete="off" />
      <button type="submit" disabled={busy || text !== word} className="btn raised-sm justify-self-start text-accent">{label}</button>
      <Notice result={result} />
    </form>
  );
}

export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => { if (!document.hidden) router.refresh(); }, seconds * 1000);
    return () => clearInterval(timer);
  }, [on, seconds, router]);
  return <button type="button" aria-pressed={on} onClick={() => setOn((v) => !v)} className={`btn px-3.5 text-sm ${on ? "pressed text-primary" : "raised-sm"}`}>{on ? "Live, on" : "Live, off"}</button>;
}

const DURATIONS = [[1, "1 hour"], [6, "6 hours"], [24, "1 day"], [72, "3 days"], [168, "1 week"], [0, "Until I end it"]] as const;

export function UpdateForm({ action, subscribers }: { action: Action; subscribers: number }) {
  const [level, setLevel] = useState<Level>("info");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [titleHi, setTitleHi] = useState("");
  const [textHi, setTextHi] = useState("");
  const [from, setFrom] = useState<Place | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const places = useApi<Place[]>("/api/places");
  const [result, submit, busy] = useActionState<Result | null, FormData>(async (previous, data) => {
    const next = await action(previous, data);
    if (next?.ok) { setTitle(""); setText(""); setTitleHi(""); setTextHi(""); setFrom(null); setTo(null); setLevel("info"); }
    return next;
  }, null);
  const picker = (label: string, value: Place | null, onChange: (p: Place | null) => void) => (
    <PlaceCombobox label={label} placeholder="Search a stop" value={value} onChange={onChange} places={places.data} loading={places.loading} loadError={places.error} onRetry={places.reload} />
  );
  return (
    <form action={submit} className="grid gap-4">
      <input type="hidden" name="from" value={from?.id ?? ""} /><input type="hidden" name="to" value={to?.id ?? ""} />
      <fieldset className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-3">
        <legend className="mb-2 text-sm font-bold">Level</legend>
        {(Object.keys(LEVELS) as Level[]).map((id) => (
          <label key={id} className={`flex min-h-12 items-center gap-2 rounded-xl px-3 text-sm font-bold has-focus-visible:outline-3 has-focus-visible:outline-primary ${level === id ? "pressed text-primary" : "raised-sm"}`}>
            <input type="radio" name="level" value={id} checked={level === id} onChange={() => setLevel(id)} className="sr-only" />
            <span className="text-xl leading-none" aria-hidden="true">{LEVELS[id].emoji}</span>{LEVELS[id].label}
          </label>
        ))}
      </fieldset>
      <Field label="Title" name="title" value={title} onChange={setTitle} maxLength={80} required />
      <TextArea label="Message" name="text" value={text} onChange={setText} hint={`Up to ${LIMITS.text} characters`} />
      <Field label="Title in Hindi (optional)" name="titleHi" value={titleHi} onChange={setTitleHi} maxLength={80} lang="hi" hint="People using the site in Hindi see the English text when this is empty" />
      <TextArea label="Message in Hindi (optional)" name="textHi" value={textHi} onChange={setTextHi} />
      <div className="grid gap-4 sm:grid-cols-2">{picker("Route from (optional)", from, setFrom)}{picker("Route to (optional)", to, setTo)}</div>
      <label className="text-sm font-bold"><span className="mb-1.5 block">Show for</span>
        <select name="hours" defaultValue="24" className="pressed h-12 w-full rounded-xl px-3 text-base font-semibold">{DURATIONS.map(([h, l]) => <option key={h} value={h} className="bg-surface">{l}</option>)}</select>
      </label>
      <label className="flex min-h-11 items-center gap-3 text-sm font-bold"><input type="checkbox" name="notify" defaultChecked className="size-5 shrink-0 accent-primary" /> Send a notification ({subscribers} {subscribers === 1 ? "browser" : "browsers"} signed up)</label>
      <p className="text-sm text-muted">Urgent alerts also appear on the home page and above every search. Alerts with a route appear above that route&apos;s buses.</p>
      <Notice result={result} />
      <button type="submit" disabled={busy} className="btn btn-primary h-12 justify-self-start">Post alert</button>
    </form>
  );
}
