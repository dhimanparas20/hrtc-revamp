"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { countdown, HOLD_MS, seatsFree, SETTLE_MS, type Hold } from "@/lib/hold";
import type { SeatResponse } from "@/lib/hrtc/types";
import { useLang } from "./language";

interface Props {
  hold: Hold;
  seatsUrl: string;
  onResend: () => void;
  onOtherSeat: () => void;
}

/**
 * HRTC holds a seat as soon as the booking reaches it, so sending the same booking again is refused.
 * This allows another send only after HRTC's live seat map shows the seat as free.
 */
export function HoldPanel({ hold, seatsUrl, onResend, onOtherSeat }: Props) {
  const { t } = useLang();
  const [now, setNow] = useState(hold.at);
  const [seat, setSeat] = useState<"unknown" | "checking" | "free" | "held" | "failed">("unknown");
  const left = hold.at + HOLD_MS - now;
  const over = left <= 0;
  const settling = now - hold.at < SETTLE_MS;
  const names = hold.seats.join(", ");

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const check = useCallback(async () => {
    setSeat("checking");
    try {
      const res = await fetch(seatsUrl, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const { layout } = (await res.json()) as SeatResponse;
      setSeat(seatsFree(layout, hold.seats) ? "free" : "held");
    } catch {
      setSeat("failed");
    }
  }, [seatsUrl, hold.seats]);

  const checkedAtEnd = useRef(false);
  useEffect(() => {
    if (!over || checkedAtEnd.current) return;
    checkedAtEnd.current = true;
    // Deferred so the state change does not run inside the effect.
    const timer = setTimeout(() => void check(), 0);
    return () => clearTimeout(timer);
  }, [over, check]);

  return (
    <section className="raised mt-8 rounded-2xl p-5 text-left" aria-label={t("Need to start again?")} aria-live="off">
      <h4 className="font-bold">{t("Need to start again?")}</h4>
      {seat === "free" ? (
        <p role="status" className="mt-2 text-sm">{t(`Seat ${names} is free again. You can send your details now.`)}</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">{t(`HRTC is holding seat ${names} for the booking you just sent. Unpaid seats are usually freed after 15 to 20 minutes.`)}</p>
          {!over && <p role="timer" className="mt-3 font-bold tabular-nums">{t(`Try again in about ${countdown(left)}`)}</p>}
          <p role="status" className="mt-2 text-sm font-semibold text-accent empty:hidden">
            {seat === "held" && t(over ? "HRTC still shows it as booked. Check again shortly or choose another seat." : "HRTC still shows it as booked.")}
            {seat === "failed" && t("Could not check the seat. Try again.")}
          </p>
        </>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        {seat === "free"
          ? <button type="button" onClick={onResend} className="btn btn-primary">{t("Send details again")}</button>
          : (
            <button type="button" onClick={check} disabled={settling || seat === "checking"} className="btn raised-sm">
              {seat === "checking" && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}{t("Check if it is free")}
            </button>
          )}
        <button type="button" onClick={onOtherSeat} className="btn raised-sm">{t("Choose another seat")}</button>
      </div>
    </section>
  );
}
