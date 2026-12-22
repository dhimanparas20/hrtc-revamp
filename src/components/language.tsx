"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { toHour12 } from "@/lib/dates";
import { translate, type Lang } from "@/lib/i18n/translate";
import { LANG_KEY as KEY } from "@/lib/i18n/script";
import { useClock } from "./clock";

const listeners = new Set<() => void>();
let chosen: Lang | undefined;

function read(): Lang {
  if (chosen === undefined) {
    try {
      chosen = localStorage.getItem(KEY) === "hi" ? "hi" : "en";
    } catch {
      chosen = "en";
    }
  }
  return chosen;
}
function subscribe(onChange: () => void) {
  const other = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    chosen = e.newValue === "hi" ? "hi" : "en";
    onChange();
  };
  listeners.add(onChange);
  addEventListener("storage", other);
  return () => {
    listeners.delete(onChange);
    removeEventListener("storage", other);
  };
}

/** `t` takes the English text, with any values already in it, and gives it in the visitor's language. The admin panel stays in English. */
export function useLang() {
  const saved = useSyncExternalStore(subscribe, read, () => "en" as const);
  const lang: Lang = usePathname().startsWith("/admin") ? "en" : saved;
  const { hour12 } = useClock();
  const t = useCallback((text: string) => translate(text, lang), [lang]);
  /** Text that may hold times: in the visitor's language and clock. */
  const time = useCallback((text: string) => {
    const out = translate(text, lang);
    return hour12 ? toHour12(out, lang === "hi") : out;
  }, [lang, hour12]);
  return { lang, t, time };
}

/** Text in a server component. */
export function T({ children }: { children: string }) {
  return <>{useLang().time(children)}</>;
}

export function LanguageToggle() {
  const { lang } = useLang();
  const next = lang === "hi" ? "en" : "hi";
  return (
    // Named in its own language, so people can find it without reading the current one.
    <button type="button" lang={next} aria-label={next === "hi" ? "हिन्दी में देखें" : "Use English"} title={next === "hi" ? "हिन्दी में देखें" : "Use English"}
      onClick={() => {
        chosen = next;
        try {
          localStorage.setItem(KEY, next);
        } catch {
          // Kept until the page closes.
        }
        listeners.forEach((l) => l());
      }}
      className="raised-sm grid h-11 min-w-11 shrink-0 place-items-center rounded-xl px-2.5 text-sm font-extrabold text-primary">
      {next === "hi" ? "हिन्दी" : "English"}
    </button>
  );
}

export function LanguageSync() {
  const { lang } = useLang();
  useEffect(() => {
    document.documentElement.lang = lang === "hi" ? "hi" : "en-IN";
    delete document.documentElement.dataset.wait;
  }, [lang]);
  return null;
}
