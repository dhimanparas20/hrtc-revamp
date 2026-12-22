"use client";

import { ArrowRight } from "lucide-react";
import type { TicketLeg } from "@/lib/hrtc/types";
import { useLang } from "./language";

const SUMMARY = /^(source|destination|journey date|dep\.? ?time|status$)/i;

export function TicketCard({ leg }: { leg: TicketLeg }) {
  const { t, time } = useLang();
  const find = (pattern: RegExp) => leg.details.find(([name]) => pattern.test(name))?.[1];
  const status = find(/^status$/i);
  return (
    <article className="ticket raised overflow-hidden rounded-3xl">
      <div className="weave" aria-hidden="true" />
      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="text-sm font-bold text-muted">{t(leg.title)}</p>
          {status && <p className="pressed rounded-full px-3 py-1 text-sm font-bold">{t(status)}</p>}
        </div>
        <h2 className="mt-3 flex flex-wrap items-center gap-x-3 text-xl font-bold sm:text-2xl">
          {t(find(/^source/i) ?? "")} <ArrowRight className="size-5 text-accent" aria-label={t("to")} /> {t(find(/^destination/i) ?? "")}
        </h2>
        <p className="mt-1 text-lg font-semibold">
          {time([find(/^journey date/i), find(/^dep\.? ?time/i)].filter(Boolean).join(", "))}
        </p>
        <ul className="mt-5 grid gap-2.5">
          {leg.passengers.map((p) => (
            <li key={`${p.seat}-${p.name}`} className="pressed flex items-center gap-4 rounded-xl px-4 py-3">
              <span className="font-display text-xl font-bold tabular-nums"><span className="sr-only">{t("Seat ")}</span>{p.seat}</span>
              <span className="min-w-0 flex-1 font-bold wrap-anywhere">{p.name}</span>
              <span className="text-sm text-muted">{[p.gender && t(p.gender), p.age].filter(Boolean).join(", ")}</span>
            </li>
          ))}
        </ul>
        <DetailList details={leg.details.filter(([name]) => !SUMMARY.test(name))} />
      </div>
    </article>
  );
}

export function DetailList({ details }: { details: [string, string][] }) {
  const { t, time } = useLang();
  return (
    <dl className="mt-5 grid grid-cols-1 gap-x-8 min-[420px]:grid-cols-2">
      {details.map(([name, value], i) => (
        <div key={`${name}-${i}`} className="min-w-0 border-t border-line py-2.5">
          <dt className="text-sm text-muted">{t(name)}</dt>
          <dd className="font-bold wrap-anywhere">{time(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
