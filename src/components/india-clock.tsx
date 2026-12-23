"use client";

import { useSyncExternalStore } from "react";
import { indiaLocal } from "@/lib/dates";
import { useLang } from "./language";

const second = () => Math.floor(Date.now() / 1000);
function subscribe(tick: () => void) {
  const timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
}

/** India's date and time to the minute, as "2026-12-23T10:30". Empty on the server. */
export const useIndiaMinute = () => useSyncExternalStore(subscribe, () => indiaLocal(Date.now()), () => "");

/** The time in India now, whatever the device's own time zone. Empty on the server, which cannot know when the page is read. */
export function IndiaClock() {
  const { t, time } = useLang();
  const now = useSyncExternalStore(subscribe, second, () => 0);
  const [clock = "", half] = now ? time(indiaLocal(now * 1000).slice(11)).split(" ") : [];
  return (
    <div role="group" aria-label={t("Time in India now")} className="min-w-12 text-center leading-none tabular-nums sm:min-w-24">
      <time className="block text-sm font-extrabold whitespace-nowrap sm:text-base">
        {clock || "--:--"}
        {now > 0 && <span className="max-sm:hidden">:{String(now % 60).padStart(2, "0")}</span>}
      </time>
      <span className="mt-1 block text-[0.6875rem] font-bold whitespace-nowrap text-muted">{half} IST</span>
    </div>
  );
}
