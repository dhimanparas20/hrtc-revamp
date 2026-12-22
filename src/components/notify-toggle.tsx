"use client";

import { useEffect, useState } from "react";
import { BellRing, Share, SquarePlus } from "lucide-react";
import { currentSubscription, pushSupport, turnOff, turnOn, wantsReports, type PushSupport } from "@/lib/push/client";
import { useLang } from "./language";

const BLOCKED = "Notifications are blocked. Allow them for this site in your browser or phone settings, then try again.";

export function NotifyToggle() {
  const { lang, t } = useLang();
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [on, setOn] = useState(false);
  const [reports, setReports] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const found = pushSupport();
      const subscribed = found === "yes" && Notification.permission === "granted" && Boolean(await currentSubscription().catch(() => null));
      if (!active) return;
      setSupport(found);
      setOn(subscribed);
      setReports(wantsReports());
      // Repairs a subscription the server has lost.
      if (subscribed) turnOn(wantsReports(), lang).catch(() => {});
    })();
    return () => { active = false; };
  }, [lang]);

  async function change(next: boolean, withReports: boolean) {
    setProblem("");
    if (support === "install-first") return setSteps((v) => !v);
    setBusy(true);
    try {
      if (next) {
        // Asked first: Safari shows the question only straight after a tap.
        if ((await Notification.requestPermission()) !== "granted") return setProblem(Notification.permission === "denied" ? BLOCKED : t("Notifications were not allowed."));
        await turnOn(withReports, lang);
      } else await turnOff();
      setOn(next);
      setReports(withReports);
    } catch (error) {
      setProblem(error instanceof Error && error.name === "Error" ? error.message : t("Your browser could not turn on notifications. Try again, or use another browser."));
    } finally {
      setBusy(false);
    }
  }

  if (!support || support === "no") return null;
  return (
    <section className="raised mb-4 rounded-2xl p-4" aria-label={t("Notifications")}>
      <button type="button" role="switch" aria-checked={on} aria-expanded={support === "install-first" ? steps : undefined} disabled={busy} onClick={() => change(!on, reports)} className="flex min-h-11 w-full items-center gap-3 text-left">
        <BellRing className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1"><span className="block font-bold">{t("Notify me about new alerts")}</span><span className="block text-sm text-muted">{t("Even when this site is closed")}</span></span>
        <span aria-hidden="true" className={`pressed flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${on ? "bg-primary!" : ""} ${busy ? "opacity-50" : ""}`}>
          <span className={`size-5 rounded-full transition-transform motion-reduce:transition-none ${on ? "translate-x-5 bg-on-primary" : "bg-muted"}`} />
        </span>
      </button>
      {on && (
        <label className="mt-2 flex min-h-11 items-center gap-3 border-t border-line pt-2 text-sm font-semibold">
          <input type="checkbox" checked={reports} disabled={busy} onChange={(e) => change(true, e.target.checked)} className="size-5 shrink-0 accent-primary" />
          {t("Also send traveller reports, which may not be verified")}
        </label>
      )}
      {steps && (
        <div className="mt-3 border-t border-line pt-3 text-sm">
          <p className="font-bold">{t("On iPhone and iPad, add Pahadi Bus to your Home Screen first")}</p>
          <ol className="mt-2 grid list-decimal gap-1.5 pl-5">
            <li>{t("Tap Share ")}<Share className="inline size-4 align-text-bottom" aria-hidden="true" /> {t("in your browser.")}</li>
            <li>{t("Choose ")}<b>{t("Add to Home Screen")}</b> <SquarePlus className="inline size-4 align-text-bottom" aria-hidden="true" />.</li>
            <li>{t("Open Pahadi Bus from the Home Screen, come back to Alerts and turn this on.")}</li>
          </ol>
          <p className="mt-2 text-muted">{t("This needs iOS 16.4 or later.")}</p>
        </div>
      )}
      {problem && <p role="alert" className="mt-2 text-sm font-semibold text-accent">{t(problem)}</p>}
    </section>
  );
}
