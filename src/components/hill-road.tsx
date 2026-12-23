"use client";

import { useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { useLang } from "./language";

/** Decorative. The bus stays in view while the hills pass. With reduced motion it is parked. */
export function HillRoad({ scene }: { scene: ReactNode }) {
  const { t } = useLang();
  const [paused, setPaused] = useState(false);
  return (
    <>
      <div className={`hs absolute inset-0 -z-10 overflow-hidden ${paused ? "hs-paused" : ""}`} aria-hidden="true">{scene}</div>
      <div className="relative h-32 sm:h-44">
        <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? t("Play bus animation") : t("Pause bus animation")}
          className="raised-sm absolute top-1 right-4 grid size-11 place-items-center rounded-full motion-reduce:hidden sm:right-6">
          {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
        </button>
      </div>
    </>
  );
}
