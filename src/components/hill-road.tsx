"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { useLang } from "./language";

/** Decorative. With reduced motion the bus is simply parked on the road. */
export function HillRoad() {
  const { t } = useLang();
  const [paused, setPaused] = useState(false);
  return (
    <div className={`road relative h-32 overflow-hidden sm:h-40 ${paused ? "road-paused" : ""}`}>
      <div className="parapet absolute inset-x-0 bottom-11 h-3" aria-hidden="true" />
      <div className="tarmac absolute inset-x-0 bottom-0 h-11" aria-hidden="true" />
      <div className="bus-lane pointer-events-none absolute inset-x-0 bottom-5" aria-hidden="true"><Bus /></div>
      <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? t("Play bus animation") : t("Pause bus animation")}
        className="raised-sm absolute top-1 right-4 grid size-11 place-items-center rounded-full motion-reduce:hidden sm:right-6">
        {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

function Wheel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 92)`}>
      <g className="bus-wheel">
        <circle r="13" fill="#1b2422" />
        <circle r="6.5" fill="#c9d3cf" />
        <path d="M0-6.5v13M-6.5 0h13" stroke="#5d6b66" strokeWidth="2" />
      </g>
    </g>
  );
}

function Bus() {
  return (
    <svg viewBox="0 0 250 106" className="w-44 sm:w-60">
      <path className="bus-beam" d="m241 74 9-7v25l-9-8z" fill="#ffd67a" />
      <g className="bus-body">
        {/* Roof rack and luggage */}
        <g>
          <rect x="52" y="5" width="30" height="12" rx="3" fill="#b4361f" />
          <rect x="86" y="2" width="22" height="15" rx="3" fill="#7a5a3a" />
          <rect x="112" y="7" width="34" height="10" rx="4" fill="#f0a92b" />
          <path d="M40 17h122M44 17v-6M160 17v-6M44 11h116" stroke="#53635e" strokeWidth="2" fill="none" />
        </g>
        <path d="M14 19h206c10 0 15 6 17 15l5 30v22c0 4-2 6-6 6H14c-4 0-6-2-6-6V25c0-4 2-6 6-6z" fill="#f6f3e8" />
        <path d="M8 60h233l1 4v22c0 4-2 6-6 6H14c-4 0-6-2-6-6z" fill="#0d6650" />
        <path d="M8 56h232.3l.7 4H8z" fill="#f0a92b" />
        <g fill="#27413d">
          {[18, 48, 78, 108, 138].map((x) => <rect key={x} x={x} y="27" width="25" height="23" rx="3" />)}
          <rect x="169" y="27" width="20" height="58" rx="3" />
          <path d="M196 27h22c6 0 9 3 10 8l4 18h-36z" />
        </g>
        <g fill="#fff" opacity=".22">
          {[18, 48, 78, 108, 138].map((x) => <path key={x} d={`M${x + 13} 27h7L${x + 8} 50h-7z`} />)}
          <path d="M210 27h8l-10 26h-8z" />
        </g>
        <path d="M179 29v54" stroke="#f6f3e8" strokeWidth="1.5" />
        <text x="94" y="80" textAnchor="middle" fill="#fff" fontSize="17" fontWeight="800" letterSpacing="3" style={{ fontFamily: "var(--font-display)" }}>HRTC</text>
        <rect x="234" y="70" width="8" height="8" rx="2" fill="#ffd67a" />
        <rect x="8" y="66" width="4" height="9" fill="#e4553a" />
        <path d="M30 92a16 16 0 0 1 32 0zM194 92a16 16 0 0 1 32 0z" fill="#0a3f33" />
      </g>
      <Wheel x={46} /><Wheel x={210} />
    </svg>
  );
}
