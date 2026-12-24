"use client";

import { useState } from "react";
import { ExternalLink, Pause, Play } from "lucide-react";
import { HRTC_HOME } from "@/lib/hrtc/urls";
import { useLang } from "./language";

/**
 * Takes the place of search while HRTC blocks this site. `inPage` is for a page with its own heading and
 * timetable: a smaller card, without the line that says buses cannot be shown.
 */
export function SorryNotice({ inPage = false }: { inPage?: boolean }) {
  const { t } = useLang();
  const [paused, setPaused] = useState(false);
  const Title = inPage ? "h2" : "h1";
  return (
    <section className={inPage ? "mx-auto mt-6 max-w-2xl [@media(max-height:500px)]:max-w-sm" : "mx-auto max-w-3xl px-4 pt-8 sm:px-6 sm:pt-10 [@media(max-height:500px)]:max-w-md [@media(max-height:500px)]:pt-3"}>
      <div className="raised overflow-hidden rounded-3xl text-center">
        <div className="relative">
          <SadBus paused={paused} />
          <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? t("Play bus animation") : t("Pause bus animation")}
            className="raised-sm absolute top-3 right-3 grid size-11 place-items-center rounded-full motion-reduce:hidden">
            {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
          </button>
        </div>
        <div className="weave" aria-hidden="true" />
        <div className="p-6 sm:p-10">
          <Title className={`leading-tight font-extrabold ${inPage ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"}`}>{t("Sorry, bus search is closed for now")}</Title>
          {!inPage && <p className="mx-auto mt-4 max-w-xl text-lg font-semibold">{t("HRTC is blocking requests from our site, so we cannot show you its buses, fares or seats.")}</p>}
          <p className="mx-auto mt-3 max-w-xl text-muted">{t("We built Pahadi Bus to make your journey easier. It seems HRTC did not like our innovation. We are truly sorry for the trouble.")}</p>
          <a href={HRTC_HOME} target="_blank" rel="noreferrer" className="btn btn-primary mt-6">{t("Open HRTC's website")}<ExternalLink className="size-4" aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}

const RAIN = Array.from({ length: 26 }, (_, i) => ({ x: 8 + i * 24, y: (i * 67) % 90, delay: ((i * 37) % 100) / 100 }));

/** Decorative. A bus crying in the rain. With reduced motion it stays still. */
function SadBus({ paused }: { paused: boolean }) {
  return (
    <svg viewBox="0 0 640 320" className={`sad block h-auto w-full ${paused ? "sad-paused" : ""}`} aria-hidden="true">
      <path d="M0 0h640v320H0z" fill="var(--sad-sky)" />
      <path d="M0 210 90 120l60 55 85-95 95 105 80-70 90 80 60-50 80 65v110H0z" fill="var(--sad-far)" />
      <path d="M0 240q110-60 230-22t210-8 200 20v90H0z" fill="var(--sad-near)" />
      <path d="M0 268h640v52H0z" fill="var(--sad-road)" />
      <path d="M20 296h70M150 296h70M420 296h70M550 296h70" stroke="#fff" strokeWidth="4" opacity=".5" />

      <g stroke="var(--sad-rain)" strokeWidth="2.500" strokeLinecap="round">
        {RAIN.map(({ x, y, delay }) => <path key={x} className="sad-rain" style={{ animationDelay: `-${delay}s` }} d={`M${x} ${y + 40}l-5 18`} />)}
      </g>

      <ellipse cx="320" cy="290" rx="112" ry="9" fill="#000" opacity=".3" />
      <g className="sad-bus">
        <rect x="238" y="262" width="34" height="28" rx="8" fill="#20282a" /><rect x="368" y="262" width="34" height="28" rx="8" fill="#20282a" />
        {/* Mirrors droop like ears */}
        <path d="M226 128q-20 6-20 34M414 128q20 6 20 34" fill="none" stroke="#2b3335" strokeWidth="6" strokeLinecap="round" />
        <rect x="196" y="158" width="20" height="34" rx="7" fill="#2b3335" /><rect x="424" y="158" width="20" height="34" rx="7" fill="#2b3335" />
        <rect x="222" y="82" width="196" height="190" rx="28" fill="#f7f3e4" />
        <path d="M222 204h196v40q0 28-28 28H250q-28 0-28-28z" fill="#0d6650" />
        <path d="M222 196h196v9H222z" fill="#f0a92b" />
        <rect x="262" y="90" width="116" height="16" rx="6" fill="#20282a" />
        <path d="M276 98h88" stroke="#f0a92b" strokeWidth="4" strokeDasharray="10 5" />
        <rect x="236" y="112" width="168" height="76" rx="16" fill="#2f4a55" />
        {/* Eyes look down, under worried brows */}
        <g className="sad-eyes">
          <ellipse cx="282" cy="153" rx="22" ry="24" fill="#fff" /><ellipse cx="358" cy="153" rx="22" ry="24" fill="#fff" />
          <circle cx="284" cy="162" r="11" fill="#14211e" /><circle cx="356" cy="162" r="11" fill="#14211e" />
          <circle cx="288" cy="158" r="3.500" fill="#fff" /><circle cx="360" cy="158" r="3.500" fill="#fff" />
        </g>
        <path d="M256 134 300 120M384 134 340 120" stroke="#14211e" strokeWidth="7" strokeLinecap="round" />
        <path className="sad-lip" d="M292 240q28-24 56 0" fill="none" stroke="#f7f3e4" strokeWidth="7" strokeLinecap="round" />
        <circle cx="250" cy="228" r="13" fill="#ffe9a8" /><circle cx="390" cy="228" r="13" fill="#ffe9a8" />
        {[270, 370].map((x, i) => [0, 1].map((k) => (
          <path key={`${x}-${k}`} className="sad-tear" style={{ animationDelay: `-${i * 0.5 + k * 1.1}s` }} d={`M${x} 172q-9 13 0 17 9-4 0-17z`} fill="#6cc3f0" stroke="#fff" strokeWidth="1.500" />
        )))}
      </g>

      <g className="sad-cloud">
        <path d="M196 74q-34-2-32-30 4-22 32-20 8-30 44-28 26 2 36 22 18-16 42-6 14 6 18 18 22-20 48-8 20 8 20 26 34-4 36 20 0 22-28 22H200z" fill="var(--sad-cloud)" transform="translate(12 6)" />
      </g>
    </svg>
  );
}
