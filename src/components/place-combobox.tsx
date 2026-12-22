"use client";

import { useId, useMemo, useRef, useState } from "react";
import { LoaderCircle, MapPin } from "lucide-react";
import { toHindi } from "@/lib/i18n/translate";
import type { Place } from "@/lib/hrtc/types";
import { useLang } from "./language";

const MAX_OPTIONS = 40;

function match(places: Place[], text: string): Place[] {
  const q = text.trim().toUpperCase();
  if (!q) return places.slice(0, MAX_OPTIONS);
  // Stops can be typed in Hindi too.
  const hindi = /[\u0900-\u097f]/.test(q);
  const starts: Place[] = [], words: Place[] = [], contains: Place[] = [];
  for (const p of places) {
    if (p.name.startsWith(q)) starts.push(p);
    else if (p.name.includes(` ${q}`)) words.push(p);
    else if (p.name.includes(q) || (hindi && toHindi(p.name).includes(q))) contains.push(p);
  }
  return [...starts, ...words, ...contains].slice(0, MAX_OPTIONS);
}

interface Props {
  label: string;
  placeholder: string;
  value: Place | null;
  onChange: (place: Place | null) => void;
  places: Place[] | undefined;
  loading: boolean;
  loadError?: string;
  onRetry: () => void;
  disabledHint?: string;
  error?: string;
}

export function PlaceCombobox(props: Props) {
  const { t } = useLang();
  const { label, placeholder, value, onChange, places, loading, loadError, onRetry, disabledHint, error } = props;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const options = useMemo(() => match(places ?? [], text), [places, text]);

  function choose(place: Place) {
    onChange(place);
    setText("");
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      if (!options.length) return;
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
      setActive(next);
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" });
    }
    if (e.key === "Enter" && open && options[active]) {
      e.preventDefault();
      choose(options[active]);
    }
  }

  return (
    <div className="relative min-w-0" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">{t(label)}</label>
      <div className={`pressed flex h-13 items-center gap-2.5 rounded-xl px-3.5 focus-within:outline-3 focus-within:outline-primary ${error ? "border-accent!" : ""}`}>
        {loading
          ? <LoaderCircle className="size-5 shrink-0 animate-spin text-muted" aria-hidden="true" />
          : <MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />}
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? `${id}-${active}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          autoComplete="off"
          spellCheck={false}
          disabled={Boolean(disabledHint)}
          placeholder={t(disabledHint ?? placeholder)}
          value={open ? text : value ? t(value.name) : ""}
          onFocus={() => { setText(""); setActive(0); setOpen(true); }}
          onChange={(e) => { setText(e.target.value); setActive(0); setOpen(true); }}
          onKeyDown={onKeyDown}
          className="h-full w-full min-w-0 bg-transparent text-base font-semibold text-ellipsis outline-none placeholder:font-medium placeholder:text-muted"
        />
      </div>
      {error && <p id={`${id}-error`} className="mt-1.5 text-sm font-semibold text-accent">{t(error)}</p>}
      {open && !disabledHint && (
        <div className="raised absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-xl sm:min-w-72">
          {loadError ? (
            <div className="p-4 text-sm">
              <p>{t(loadError)}</p>
              <button type="button" onClick={onRetry} className="mt-1 min-h-11 font-bold text-primary underline">{t("Try again")}</button>
            </div>
          ) : (
            <ul id={`${id}-list`} role="listbox" aria-label={t(label)} className="max-h-64 overflow-y-auto overscroll-contain p-1.5">
              {options.map((p, i) => (
                <li
                  key={p.id}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => setActive(i)}
                  onClick={() => { choose(p); input.current?.blur(); }}
                  className={`flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm font-semibold ${i === active ? "bg-primary text-on-primary" : ""}`}
                >
                  {t(p.name)}{t(p.name) !== p.name && <span lang="en" className="ml-auto pl-3 text-right text-xs font-medium opacity-75">{p.name}</span>}
                </li>
              ))}
              {!options.length && <li className="p-3 text-sm text-muted">{loading ? t("Loading places") : t("No matching stop. Check the spelling.")}</li>}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
