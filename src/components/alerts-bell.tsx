"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import { track } from "@/lib/analytics/track";
import { useAlerts } from "./alerts-context";
import { AlertsView } from "./alerts-view";
import { useLang } from "./language";

export function AlertsBell() {
  const { t } = useLang();
  const { unread, markSeen } = useAlerts();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={unread ? t(`Alerts, ${unread} new`) : t("Alerts")} aria-haspopup="dialog" onClick={() => { setOpen(true); markSeen(); track("alerts"); }}
        className="raised-sm relative grid size-11 shrink-0 place-items-center rounded-xl">
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 && <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-bold text-bg tabular-nums" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && <AlertsPanel onClose={() => setOpen(false)} />}
    </>
  );
}

function AlertsPanel({ onClose }: { onClose: () => void }) {
  const { t } = useLang();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      el?.close();
      document.documentElement.style.overflow = "";
    };
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby="alerts-title" className="drawer" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === dialog.current) onClose(); }}>
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-5">
          <h2 id="alerts-title" className="text-xl font-bold">{t("Alerts")}</h2>
          <button type="button" onClick={onClose} aria-label={t("Close")} className="raised-sm grid size-11 place-items-center rounded-xl"><X className="size-5" /></button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-5"><AlertsView /></div>
      </div>
    </dialog>
  );
}
