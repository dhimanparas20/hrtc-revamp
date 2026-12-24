"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ExternalLink, LoaderCircle, Printer } from "lucide-react";
import { track } from "@/lib/analytics/track";
import { isIsoDate } from "@/lib/dates";
import { SERVICE_PATTERN, TICKET_PATTERN, type ServiceStatusQuery } from "@/lib/hrtc/ticket-forms";
import { HRTC_CANCEL, HRTC_ENQUIRY, HRTC_PAYMENT_STATUS } from "@/lib/hrtc/urls";
import type { ServiceStatusLookup, TicketLookup } from "@/lib/hrtc/types";
import { Field } from "./field";
import { DetailList, TicketCard } from "./ticket-card";
import { checkTicket, focusFirstError, TicketFields } from "./ticket-fields";
import { useLang } from "./language";

const TABS = [["ticket", "Ticket"], ["payment", "Payment"], ["bus", "Bus status"]] as const;
type Tab = (typeof TABS)[number][0];

export function TicketTools({ today }: { today: string }) {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>("ticket");
  return (
    <>
      <div role="group" aria-label={t("What to look up")} className="pressed grid grid-cols-3 gap-1 rounded-2xl p-1.5 print:hidden">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`btn px-2 text-sm sm:text-base ${tab === id ? "btn-primary" : ""}`}>{t(label)}</button>
        ))}
      </div>
      <div className="mt-6">
        {tab === "ticket" && <FindTicket />}
        {tab === "payment" && <PaymentStatus />}
        {tab === "bus" && <BusStatus today={today} />}
      </div>
    </>
  );
}

/** Posts JSON to our API. Only the latest request may set the result. */
function useLookup<T extends { status: "found" | "rejected" | "unreadable" }>(url: string, event: "ticket" | "bus_status") {
  const latest = useRef(0);
  const [state, setState] = useState<{ loading: boolean; data?: T; error?: string }>({ loading: false });
  async function run(body: unknown) {
    const id = ++latest.current;
    setState({ loading: true });
    let next: typeof state;
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => null);
      next = res.ok && json ? { loading: false, data: json } : { loading: false, error: json?.error?.message ?? "Something went wrong. Try again." };
    } catch {
      next = { loading: false, error: "You appear to be offline. Check your connection and try again." };
    }
    // The result only. Ticket and mobile numbers are never tracked.
    track(event, { outcome: next.data?.status ?? "error" });
    if (id === latest.current) setState(next);
  }
  const clear = () => { latest.current++; setState({ loading: false }); };
  return { ...state, run, clear };
}

function SubmitButton({ loading, children }: { loading: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={loading} className="btn btn-primary h-12 w-full sm:w-auto sm:justify-self-start">
      {loading && <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />}{children}
    </button>
  );
}

function Problem({ children }: { children: React.ReactNode }) {
  return <div role="alert" className="raised mt-6 rounded-2xl p-5 font-semibold">{children}</div>;
}

function FindTicket() {
  const { t } = useLang();
  const [input, setInput] = useState({ ticket: "", mobile: "" });
  const [errors, setErrors] = useState<ReturnType<typeof checkTicket>>({});
  const { loading, data, error, run, clear } = useLookup<TicketLookup>("/api/tickets", "ticket");
  const openOnHrtc = (
    <a href={HRTC_ENQUIRY} target="_blank" rel="noreferrer" className="btn raised-sm">
      {t("Open on HRTC ")}<ExternalLink className="size-4" aria-hidden="true" />
    </a>
  );
  return (
    <>
      <form noValidate className="glass grid gap-5 rounded-3xl p-4 sm:p-6 print:hidden" onSubmit={(e) => {
        e.preventDefault();
        const found = checkTicket(input);
        setErrors(found);
        if (!focusFirstError(e.currentTarget, found)) void run(input);
      }}>
        <TicketFields value={input} errors={errors} onChange={(v) => { setInput(v); clear(); }} />
        <SubmitButton loading={loading}>{t("Find ticket")}</SubmitButton>
      </form>
      <div aria-live="polite">
        {error && <Problem>{t(error)}<div className="mt-4">{openOnHrtc}</div></Problem>}
        {data?.status === "rejected" && <Problem>{t(`HRTC says: ${data.message}`)}</Problem>}
        {data?.status === "unreadable" && (
          <Problem>{t("We could not read HRTC's reply, so we are not showing part of a ticket.")}<div className="mt-4">{openOnHrtc}</div></Problem>
        )}
        {data?.status === "found" && (
          <div className="mt-6 grid gap-5">
            {data.legs.map((leg, i) => <TicketCard key={i} leg={leg} />)}
            <div className="flex flex-wrap gap-3 print:hidden">
              <button type="button" onClick={() => window.print()} className="btn btn-primary"><Printer className="size-4" aria-hidden="true" /> {t("Print or save as PDF")}</button>
              {openOnHrtc}
              <a href={HRTC_CANCEL} target="_blank" rel="noreferrer" onClick={() => track("cancel")} className="btn raised-sm text-accent">
                {t("Cancel on HRTC ")}<ExternalLink className="size-4" aria-hidden="true" />
              </a>
            </div>
            <p className="text-sm text-muted">{t("This is a copy of the details HRTC returned. HRTC's own ticket is the original.")}</p>
          </div>
        )}
      </div>
      <p className="mt-6 text-sm text-muted print:hidden">
        {t("Your ticket and mobile numbers are sent to HRTC to find the ticket. We do not store them. Need to cancel? ")}<Link href="/cancel" className="font-bold underline underline-offset-4">{t("Cancel a ticket")}</Link>
      </p>
    </>
  );
}

function PaymentStatus() {
  const { t } = useLang();
  return (
    <div className="glass grid gap-5 rounded-3xl p-4 sm:p-6">
      <p>{t("Paid but no ticket? HRTC checks the payment on its own website, and it may send you a one-time code there.")}</p>
      <a href={HRTC_PAYMENT_STATUS} target="_blank" rel="noreferrer" onClick={() => track("payment")} className="btn btn-primary h-12 sm:justify-self-start">
        {t("Check on HRTC ")}<ExternalLink className="size-4" aria-hidden="true" />
      </a>
      <p className="text-sm text-muted">{t("Checking does not charge anything again. HRTC support can also help: hrtchq@gmail.com.")}</p>
    </div>
  );
}

function BusStatus({ today }: { today: string }) {
  const { t } = useLang();
  const [by, setBy] = useState<ServiceStatusQuery["by"]>("service");
  const [value, setValue] = useState("");
  const [date, setDate] = useState(today);
  const [errors, setErrors] = useState<{ value?: string; date?: string }>({});
  const { loading, data, error, run, clear } = useLookup<ServiceStatusLookup>("/api/bus-status", "bus_status");
  const query: ServiceStatusQuery = by === "ticket" ? { by, ticket: value } : { by, service: value, date };
  return (
    <>
      <form noValidate className="glass grid gap-5 rounded-3xl p-4 sm:p-6" onSubmit={(e) => {
        e.preventDefault();
        const found: typeof errors = {};
        if (!(by === "ticket" ? TICKET_PATTERN : SERVICE_PATTERN).test(value)) found.value = by === "ticket" ? t("Enter a valid ticket number") : t("Enter the service number shown on the bus listing");
        if (by === "service" && !isIsoDate(date)) found.date = "Choose a departure date";
        setErrors(found);
        if (!focusFirstError(e.currentTarget, found)) void run(query);
      }}>
        <Choice label="Look up by" value={by} options={[["service", "Service number"], ["ticket", "Ticket number"]]} onChange={(v) => { setBy(v); setValue(""); setErrors({}); clear(); }} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={by === "ticket" ? t("Ticket number") : t("Service number")} name="value" value={value} error={errors.value} autoComplete="off" spellCheck={false} maxLength={25}
            onChange={(v) => { setValue(v.trim().toUpperCase()); clear(); }} />
          {by === "service" && <Field label="Departure date" name="date" type="date" value={date} error={errors.date} onChange={(v) => { setDate(v); clear(); }} />}
        </div>
        <SubmitButton loading={loading}>{t("Check bus")}</SubmitButton>
      </form>
      <div aria-live="polite">
        {error && (
          <Problem>{t(error)}<div className="mt-4"><a href={HRTC_ENQUIRY} target="_blank" rel="noreferrer" className="btn raised-sm">{t("Open on HRTC ")}<ExternalLink className="size-4" aria-hidden="true" /></a></div></Problem>
        )}
        {data?.status === "rejected" && <Problem>{t(`HRTC says: ${data.message}`)}</Problem>}
        {data?.status === "found" && (
          <div className="raised mt-6 rounded-2xl p-5">
            <h2 className="text-lg font-bold">{t("HRTC status")}</h2>
            <DetailList details={data.details} />
            <p className="mt-3 text-sm text-muted">{t("This is HRTC's wording. It is not live tracking.")}</p>
          </div>
        )}
      </div>
    </>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const { t } = useLang();
  return (
    <div role="group" aria-label={t(label)} className="flex flex-wrap gap-2.5">
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={`min-h-11 rounded-full px-4 text-sm font-bold ${value === id ? "pressed text-primary" : "raised-sm"}`}>{t(text)}</button>
      ))}
    </div>
  );
}
