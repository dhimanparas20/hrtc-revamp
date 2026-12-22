"use client";

import { useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { TriangleAlert, X } from "lucide-react";
import { track } from "@/lib/analytics/track";
import type { BusService, Place } from "@/lib/hrtc/types";
import type { RouteMapData } from "@/lib/route-map/plan";
import { useApi } from "@/lib/use-api";
import { useLang } from "./language";

// Leaflet is loaded only when someone opens a map.
const RouteMap = dynamic(() => import("./route-map"), { ssr: false, loading: () => <div className="skeleton size-full" /> });

export function RouteSheet({ service: s, from, to, onClose }: { service: BusService; from: Place; to: Place; onClose: () => void }) {
  const { t, time } = useLang();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [satellite, setSatellite] = useState(false);
  const { data, error, loading, reload } = useApi<RouteMapData>(
    `/api/route-map?${new URLSearchParams({ origin: s.origin, destination: s.destination, via: s.via, from: from.name, to: to.name })}`,
  );

  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      el?.close();
      document.documentElement.style.overflow = "";
    };
  }, []);
  useEffect(() => track("map", { from: from.id, to: to.id }), [from.id, to.id]);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} className="sheet" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === dialog.current) onClose(); }}>
      <div className="flex h-full flex-col">
        <header className="flex items-center gap-3 border-b border-line px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg leading-tight font-bold sm:text-xl">{t(`${s.origin} to ${s.destination}`)} <span className="ml-1 inline-block align-middle"><span className="rounded-md bg-accent px-1.5 py-0.5 text-xs font-bold text-bg">{t("BETA")}</span></span></h2>
            <p className="mt-0.5 text-sm text-muted">{time(s.departure)}, {t(s.busType)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("Close")} className="raised-sm grid size-11 shrink-0 place-items-center rounded-xl"><X className="size-5" /></button>
        </header>

        <div className="relative min-h-0 flex-1">
          {data ? <RouteMap data={data} satellite={satellite} /> : (
            <div className="grid size-full place-items-center p-6 text-center" role="status">
              {loading ? <p className="font-bold text-muted">{t("Loading the route")}</p> : (
                <div>
                  <p className="font-bold">{t(error ?? "")}</p>
                  <button type="button" onClick={reload} className="btn btn-primary mt-4">{t("Try again")}</button>
                </div>
              )}
            </div>
          )}
          {data && (
            <div role="group" aria-label={t("Map view")} className="absolute top-3 right-3 flex gap-1 rounded-2xl border border-line bg-bg p-1 shadow-lg">
              {([["Map", false], ["Satellite", true]] as const).map(([label, value]) => (
                <button key={label} type="button" aria-pressed={satellite === value} onClick={() => setSatellite(value)}
                  className={`min-h-11 rounded-xl px-4 text-sm font-bold ${satellite === value ? "bg-primary text-on-primary" : ""}`}>{t(label)}</button>
              ))}
            </div>
          )}
        </div>

        {data && (
          <div className="max-h-[45%] overflow-y-auto overscroll-contain border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
            <p role="note" className="mb-3 flex gap-2 rounded-xl border border-accent p-2.5 text-sm font-semibold">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              {t("This map is a BETA feature. Routes can be wrong, so do not rely on them. The developer is not responsible for wrong information or any loss.")}
            </p>
            <h3 className="font-bold">{t("Approximate route")}{data.km !== null && <span className="font-semibold text-muted"> {t(`About ${data.km} km by road`)}</span>}</h3>
            <ol className="mt-1.5 flex flex-wrap gap-x-1.5 gap-y-1 text-sm">
              {data.stops.map((stop, i) => (
                <li key={stop.name} className={stop.yours ? "font-extrabold text-primary" : "font-semibold"}>
                  {i > 0 && <span className="mr-1.5 font-normal text-muted" aria-hidden="true">→</span>}
                  {t(stop.name)}{stop.yours && <span className="font-semibold"> ({stop.yours === "from" ? t("you get on") : t("you get off")})</span>}
                </li>
              ))}
            </ol>
            {data.missing.length > 0 && <p className="mt-2 text-sm font-semibold text-accent">{t("Not placed on the map:")} {data.missing.map((name) => t(name)).join(", ")}</p>}
            <p className="mt-2 text-sm text-muted">
              {data.line
                ? t("Drawn from the towns HRTC lists for this bus. The real road and stops may differ.")
                : t("Road details are not available right now, so straight lines join the towns HRTC lists.")}
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}
