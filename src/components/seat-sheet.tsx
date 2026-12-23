"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, ExternalLink, LoaderCircle, X } from "lucide-react";
import { busLabel, track } from "@/lib/analytics/track";
import { formatDate } from "@/lib/dates";
import { rupees } from "@/lib/filters";
import { readHold, saveHold, seatsFree } from "@/lib/hold";
import {
  ALTERNATE_STOP_MAX, buildHandoff, concessionDiscount, cleanAlternateStop, focusHandoff, startHandoff, validateBooking,
  type BookingErrors, type Contact, type Gender, type Handoff, type Passenger,
} from "@/lib/hrtc/handoff";
import type { BusService, Place, Seat, SeatQuery, SeatResponse, StopOption } from "@/lib/hrtc/types";
import { HRTC_HOME } from "@/lib/hrtc/urls";
import { useApi } from "@/lib/use-api";
import { BookingSummary } from "./booking-summary";
import { Field } from "./field";
import { HoldPanel } from "./hold-panel";
import { SeatMap } from "./seat-map";
import { useLang } from "./language";

import { useAlerts } from "./alerts-context";
import { CalendarLinks } from "./calendar-links";
import { forgetPassengers, readSaved, savePassengers, type SavedPerson } from "@/lib/saved-passengers";

type Step = "seats" | "passengers" | "summary" | "handoff";

const TITLES: Record<Step, string> = { seats: "Choose seats", passengers: "Passenger details", summary: "Check your booking", handoff: "Pay on HRTC" };
type Status = "opening" | "sent" | "blocked" | "closed" | "timeout";
import { useViewingBus } from "./viewing";
import { InAppNotice } from "./in-app-notice";

interface Props {
  service: BusService;
  from: Place;
  to: Place;
  date: string;
  onClose: () => void;
}

export function SeatSheet({ service, from, to, date, onClose }: Props) {
  const { t, time } = useLang();
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useViewingBus(date, service.serviceId);
  const [step, setStep] = useState<Step>("seats");
  const [stops, setStops] = useState<{ boardId?: string; dropId?: string; concessionId?: string }>({});
  const [passengers, setPassengers] = useState<Passenger[]>([]);
  const [contact, setContact] = useState<Contact>({ mobile: "", email: "" });
  const [saved, setSaved] = useState(readSaved);
  const [remember, setRemember] = useState(saved !== null);
  const paused = useAlerts().feed?.paused;
  const [alternateStop, setAlternateStop] = useState("");
  const [errors, setErrors] = useState<BookingErrors>({});
  const [limit, setLimit] = useState("");
  const [handoff, setHandoff] = useState<Handoff | null>(null);
  const [status, setStatus] = useState<Status>("opening");
  const bus = `${service.serviceId}|${date}`;
  const [hold, setHold] = useState(() => readHold(bus));
  const [tabClosed, setTabClosed] = useState(false);

  const query: SeatQuery = {
    from: from.id, to: to.id, date, serviceId: service.serviceId,
    routeId: service.booking!.routeId, categoryId: service.booking!.categoryId,
    departure: service.departure, arrival: service.arrival, arrivalDay: service.booking!.arrivalDay,
  };
  const params = new URLSearchParams({ ...query, arrivalDay: String(query.arrivalDay) });
  if (stops.boardId) params.set("boardId", stops.boardId);
  if (stops.dropId) params.set("dropId", stops.dropId);
  if (stops.concessionId) params.set("concessionId", stops.concessionId);
  const { data, error, loading, reload } = useApi<SeatResponse>(`/api/seats?${params}`);
  const discount = data ? concessionDiscount(passengers, data.layout) ?? 0 : 0;
  const total = passengers.reduce((sum, p) => sum + p.fare, 0) - discount;
  const concession = data?.layout.concessionPercent ? data.concessions.find((c) => c.id === data.concessionId) : undefined;

  /** The journey only. Passenger and contact details are never tracked. */
  const journey = { from: from.id, to: to.id, date, bus: busLabel(service.busType), dep: service.departure };
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    track("seats", { from: from.id, to: to.id, date, bus: busLabel(service.busType), dep: service.departure });
  }, [from.id, to.id, date, service]);

  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      el?.close();
      document.documentElement.style.overflow = "";
    };
  }, []);

  function go(next: Step) {
    setStep(next);
    body.current?.scrollTo({ top: 0 });
  }

  function toggle(seat: Seat) {
    const number = seat.number!;
    if (passengers.some((p) => p.seat === number)) {
      setLimit("");
      return setPassengers(passengers.filter((p) => p.seat !== number));
    }
    if (passengers.length >= data!.layout.maxPassengers) {
      return setLimit(concession ? "HRTC allows one passenger per booking with a concession." : `HRTC allows up to ${data!.layout.maxPassengers} seats in one booking.`);
    }
    setPassengers([...passengers, { seat: number, fare: seat.fare ?? service.fare, name: "", age: "", gender: "" }]);
  }

  function changeStop(next: typeof stops) {
    setStops({ boardId: data?.boardId, dropId: data?.dropId, concessionId: data?.concessionId, ...next });
    setPassengers([]);
    setLimit("");
  }

  function open(booking: Handoff) {
    setStatus("opening");
    setTabClosed(false);
    void startHandoff(booking).then((result) => {
      setStatus(result);
      if (result === "sent") setHold(saveHold(bus, passengers.map((p) => p.seat)));
      track("handoff", { ...journey, outcome: result });
    });
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validateBooking(passengers, contact);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    if (remember) savePassengers(passengers, contact);
    else if (saved) forgetPassengers();
    setSaved(readSaved());
    go("summary");
    track("summary", { ...journey, n: passengers.length });
  }

  /** Fills the first empty passenger, or takes the person out again. */
  function fill(person: SavedPerson) {
    const same = (p: Passenger) => p.name.trim().toLowerCase() === person.name.toLowerCase();
    const at = passengers.findIndex(same);
    if (at >= 0) return update(at, { name: "", age: "", gender: "" });
    const empty = passengers.findIndex((p) => !p.name.trim());
    if (empty >= 0) update(empty, person);
    if (saved && !contact.mobile && !contact.email) updateContact(saved.contact);
  }

  function forget() {
    forgetPassengers();
    setSaved(null);
    setRemember(false);
  }

  /** Runs straight from the click, or the browser blocks the new tab. */
  function pay() {
    const booking = buildHandoff({ query, fromName: from.name, toName: to.name, seats: data!, passengers, contact, alternateStop });
    setHandoff(booking);
    open(booking);
    go("handoff");
    track("pay", { ...journey, n: passengers.length });
  }

  /** Back to a fresh seat map. The seat just sent shows there as booked. */
  function chooseAgain() {
    setPassengers([]);
    setLimit("");
    reload();
    go("seats");
  }

  /** Clears a field's message as soon as it is edited. */
  const clear = (...names: string[]) =>
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([name]) => name !== "form" && !names.includes(name))));
  const update = (i: number, patch: Partial<Passenger>) => {
    setPassengers((list) => list.map((p, n) => (n === i ? { ...p, ...patch } : p)));
    clear(...Object.keys(patch).map((key) => `${key}-${i}`), ...("age" in patch ? [`gender-${i}`] : []));
  };
  const updateContact = (patch: Partial<Contact>) => {
    setContact((c) => ({ ...c, ...patch }));
    clear(...Object.keys(patch));
  };

  return (
    <dialog ref={dialog} aria-labelledby={titleId} className="sheet" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="flex h-full flex-col">
        <header className="flex items-center gap-3 border-b border-line px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-6">
          {(step === "passengers" || step === "summary") && (
            <button type="button" onClick={() => go(step === "summary" ? "passengers" : "seats")} aria-label={step === "summary" ? t("Back to passenger details") : t("Back to seats")} className="raised-sm grid size-11 shrink-0 place-items-center rounded-xl"><ArrowLeft className="size-5" /></button>
          )}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg leading-tight font-bold sm:text-xl">
              {t(TITLES[step])}
            </h2>
            <p className="truncate text-sm text-muted">{t(formatDate(date))}, {time(service.departure)}, {t(service.busType)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("Close")} className="raised-sm grid size-11 shrink-0 place-items-center rounded-xl"><X className="size-5" /></button>
        </header>

        <div ref={body} className="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          {step === "seats" && <InAppNotice />}
          {step === "seats" && loading && (
            <div role="status" className="mx-auto max-w-xs"><span className="sr-only">{t("Loading live seats")}</span><div className="skeleton h-14 rounded-xl" /><div className="skeleton mt-5 h-[28rem] rounded-3xl" /></div>
          )}
          {step === "seats" && !loading && (error || !data?.layout.supported) && (
            <div className="mx-auto max-w-md py-12 text-center" role="alert">
              <h3 className="text-xl font-bold">{t("Seats are not available here")}</h3>
              <p className="mt-2 text-muted">{t(error ?? "HRTC books this vehicle as a whole, not seat by seat.")}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={reload} className="btn btn-primary">{t("Try again")}</button>
                <a href={HRTC_HOME} target="_blank" rel="noreferrer" className="btn raised-sm">{t("Book on HRTC")}</a>
              </div>
            </div>
          )}
          {step === "seats" && data?.layout.supported && (
            <div className="grid items-start gap-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <div className="grid gap-4 md:order-2">
                {hold && !seatsFree(data.layout, hold.seats) && (
                  <div className="pressed rounded-xl p-4 text-sm">
                    <p className="font-semibold">{t(`Seat ${hold.seats.join(", ")} may still be held from your last try. Unpaid seats are usually freed after 15 to 20 minutes.`)}</p>
                    <button type="button" onClick={reload} className="btn raised-sm mt-3">{t("Refresh seats")}</button>
                  </div>
                )}
                <StopSelect label="Board at" stops={data.boarding} value={data.boardId} onChange={(boardId) => changeStop({ boardId })} />
                <Field label="Alternate boarding point (optional)" name="alternate-stop" value={alternateStop} onChange={(v) => setAlternateStop(cleanAlternateStop(v))}
                  maxLength={ALTERNATE_STOP_MAX} autoComplete="off" hint="Confirm it with the enquiry desk at the starting bus station. HRTC does not guarantee it." />
                <StopSelect label="Get off at" stops={data.dropping} value={data.dropId} onChange={(dropId) => changeStop({ dropId })} />
                {data.concessions.length > 1 && (
                  <div>
                    <label className="block min-w-0 text-sm font-bold">
                      <span className="mb-1.5 block">{t("Concession")}</span>
                      <select name="concession" value={data.concessionId} onChange={(e) => changeStop({ concessionId: e.target.value })} className="pressed h-12 w-full rounded-xl px-3 text-base font-semibold">
                        {data.concessions.map((c) => <option key={c.id} value={c.id} className="bg-surface">{t(c.name)}</option>)}
                      </select>
                    </label>
                    {concession && (
                      <p className="mt-2 text-sm text-muted">
                        <b className="text-primary">{t(`${data.layout.concessionPercent}% off the basic fare.`)}</b> {t("One passenger per booking. Choose this only if the passenger holds the card, and carry it on the journey.")}
                      </p>
                    )}
                    {data.layout.cardRequired && <p role="alert" className="mt-2 text-sm font-bold text-accent">{t("HRTC needs the card number for this concession.")} <a href={HRTC_HOME} target="_blank" rel="noreferrer" className="underline">{t("Book on HRTC")}</a></p>}
                  </div>
                )}
                {data.layout.cancellationNote && <p className="pressed rounded-xl p-4 text-sm font-semibold">{time(data.layout.cancellationNote)}</p>}
                <p className="text-sm text-muted">{t("Seats show HRTC's standard fares. For other concessions, book on HRTC directly.")}</p>
              </div>
              <SeatMap layout={data.layout} selected={passengers.map((p) => p.seat)} onToggle={toggle} />
            </div>
          )}

          {step === "passengers" && (
            <form id="booking" onSubmit={submit} noValidate className="mx-auto grid max-w-2xl gap-5">
              {saved && (
                <section className="pressed rounded-2xl p-4" aria-label={t("Saved passengers")}>
                  <p className="text-sm font-bold">{t("Saved on this device. Tap a name to fill it in.")}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    {saved.people.map((p) => {
                      const used = passengers.some((x) => x.name.trim().toLowerCase() === p.name.toLowerCase());
                      return <button key={p.name} type="button" aria-pressed={used} disabled={!used && passengers.every((x) => x.name.trim())} onClick={() => fill(p)} className={`btn text-sm disabled:opacity-40 ${used ? "btn-primary" : "raised-sm"}`}>{p.name}, {p.age}</button>;
                    })}
                    <button type="button" onClick={forget} className="btn px-3 text-sm text-accent underline underline-offset-4">{t("Forget saved details")}</button>
                  </div>
                </section>
              )}
              {passengers.map((p, i) => (
                <fieldset key={p.seat} className="raised min-w-0 rounded-2xl p-4 sm:p-5">
                  <legend className="float-left mb-3 w-full font-bold">{t(`Seat ${p.seat}`)}</legend>
                  <div className="clear-both grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,0.7fr)_minmax(0,1.2fr)]">
                    <Field className="col-span-2 sm:col-span-1" label="Full name" name={`name-${i}`} error={errors[`name-${i}`]} value={p.name} onChange={(name) => update(i, { name })} autoComplete={i === 0 ? "name" : "off"} maxLength={50} />
                    <Field label="Age" name={`age-${i}`} error={errors[`age-${i}`]} value={p.age} onChange={(age) => update(i, { age: age.replace(/\D/g, "") })} inputMode="numeric" maxLength={3} autoComplete="off" />
                    <label className="min-w-0 text-sm font-bold">
                      <span className="mb-1.5 block">{t("Gender")}</span>
                      <select name={`gender-${i}`} value={p.gender} aria-invalid={Boolean(errors[`gender-${i}`])} onChange={(e) => update(i, { gender: e.target.value as Gender })} className="pressed h-12 w-full rounded-xl px-3 text-base font-semibold">
                        <option value="" className="bg-surface">{t("Select")}</option>
                        <option value="female" className="bg-surface">{t("Female")}</option>
                        <option value="male" className="bg-surface">{t("Male")}</option>
                        <option value="transgender" className="bg-surface">{t("Transgender")}</option>
                      </select>
                      {errors[`gender-${i}`] && <span className="mt-1.5 block text-accent">{t(errors[`gender-${i}`]!)}</span>}
                    </label>
                  </div>
                </fieldset>
              ))}
              <fieldset className="raised min-w-0 rounded-2xl p-4 sm:p-5">
                <legend className="float-left mb-3 w-full font-bold">{t("Where HRTC sends the ticket")}</legend>
                <div className="clear-both grid gap-4 sm:grid-cols-2">
                  <Field label="Mobile number" name="mobile" error={errors.mobile} value={contact.mobile} onChange={(v) => updateContact({ mobile: v.replace(/\D/g, "") })} inputMode="numeric" autoComplete="tel-national" maxLength={10} />
                  <Field label="Email" name="email" type="email" error={errors.email} value={contact.email} onChange={(email) => updateContact({ email: email.trim() })} autoComplete="email" maxLength={150} />
                </div>
              </fieldset>
              <label className="flex min-h-11 items-start gap-3 font-semibold">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-primary" />
                <span>{t("Remember these passengers on this device")}<span className="block text-sm font-normal text-muted">{t("Kept only in this browser. Leave this off on a shared phone.")}</span></span>
              </label>
              {errors.form && <p role="alert" className="font-bold text-accent">{t(errors.form)}</p>}
              <p className="text-sm text-muted">{t("These details go straight from your browser to HRTC. Pahadi Bus does not receive or store them.")}</p>
            </form>
          )}

          {step === "summary" && data && (
            <BookingSummary service={service} from={from} to={to} date={date} seats={data} passengers={passengers} contact={contact} alternateStop={alternateStop}
              onEditSeats={() => go("seats")} onEditPassengers={() => go("passengers")} />
          )}

          {step === "handoff" && handoff && (
            <div className="mx-auto max-w-lg py-8 text-center" aria-live="polite">
              {status === "opening" && <LoaderCircle className="mx-auto size-12 animate-spin text-primary" aria-hidden="true" />}
              {status === "sent" && <CheckCircle2 className="mx-auto size-12 text-primary" aria-hidden="true" />}
              <h3 className="mt-4 text-2xl font-bold">
                {t({ opening: "Opening HRTC", sent: "Finish in the HRTC tab", blocked: "Your browser blocked the HRTC tab", closed: "The HRTC tab was closed", timeout: "HRTC is taking too long" }[status])}
              </h3>
              <p className="mt-2 text-muted">
                {status === "sent"
                  ? t("Check the details there, then pay. Your seat is confirmed only when HRTC issues the ticket.")
                  : status === "opening" ? t("Your seats and passenger details will load in a new tab.") : t("Nothing has been paid. You can open it again.")}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {status !== "opening" && status !== "sent" && <button type="button" onClick={() => open(handoff)} className="btn btn-primary">{t("Open HRTC")}</button>}
                {status === "sent" && <button type="button" onClick={() => setTabClosed(!focusHandoff())} className="btn btn-primary">{t("Go to the HRTC tab")}</button>}
                {status === "sent" && <Link href="/ticket" className="btn raised-sm">{t("Find my ticket")}</Link>}
              </div>
              {status === "sent" && tabClosed && <p role="alert" className="mt-4 text-sm font-bold text-accent">{t("The HRTC tab was closed. If you did not pay, use the steps below.")}</p>}
              {status === "sent" && hold && <HoldPanel key={hold.at} hold={hold} seatsUrl={`/api/seats?${params}`} onResend={() => open(handoff)} onOtherSeat={chooseAgain} />}
              {status === "sent" && (
                <ul className="raised mt-5 grid gap-3 rounded-2xl p-5 text-left text-sm">
                  <li><b>{t("Session timed out?")}</b> {t("Check if your seat is free above, then send your details again.")}</li>
                  <li><b>{t("Seat already booked?")}</b> {t("It is held from an earlier try, or someone took it first. Wait, or choose another seat.")}</li>
                  <li><b>{t("Paid already?")}</b> {t("Do not book again. Find your ticket with its number and your mobile.")} <Link href="/payment-help" className="font-bold text-primary underline underline-offset-4">{t("Paid but no ticket?")}</Link></li>
                </ul>
              )}
              {status === "sent" && data && (
                <CalendarLinks trip={{
                  from: from.name, to: to.name, date, departure: service.departure, durationMinutes: service.durationMinutes, busType: service.busType, number: service.number,
                  board: alternateStop.trim() || (data.boarding.find((s) => s.id === data.boardId)?.name ?? from.name), seats: passengers.map((p) => p.seat),
                }} />
              )}
            </div>
          )}
        </div>

        {step !== "handoff" && (
          <footer className="glass flex items-center justify-between gap-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
            <div className="min-w-0" aria-live="polite">
              {limit && step === "seats" ? <p className="text-sm font-bold text-accent">{t(limit)}</p> : (
                <p className="truncate text-sm font-semibold">{paused ? t("Booking is paused") : passengers.length ? t(`Seat ${passengers.map((p) => p.seat).join(", ")}`) : t("No seat selected")}</p>
              )}
              <p className="text-xl font-extrabold tabular-nums">{rupees(total)} <span className="text-xs font-semibold text-muted">{t("+ HRTC charges")}</span></p>
            </div>
            {step === "seats" && <button type="button" disabled={!passengers.length || loading || data?.layout.cardRequired} onClick={() => { go("passengers"); track("passengers", { ...journey, n: passengers.length }); }} className="btn btn-primary shrink-0">{t("Continue")}</button>}
            {step === "passengers" && <button type="submit" form="booking" className="btn btn-primary shrink-0">{t("Review booking")}</button>}
            {step === "summary" && <button type="button" onClick={pay} disabled={Boolean(paused)} className="btn btn-primary shrink-0">{t("Pay on HRTC ")}<ExternalLink className="size-4" aria-hidden="true" /></button>}
          </footer>
        )}
      </div>
    </dialog>
  );
}

function StopSelect({ label, stops, value, onChange }: { label: string; stops: StopOption[]; value: string; onChange: (id: string) => void }) {
  const { t, time } = useLang();
  return (
    <label className="block min-w-0 text-sm font-bold">
      <span className="mb-1.5 block">{t(label)}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="pressed h-12 w-full rounded-xl px-3 text-base font-semibold text-ellipsis">
        {stops.map((s) => <option key={s.id} value={s.id} className="bg-surface">{s.time ? `${time(s.time)}  ${t(s.name)}` : t(s.name)}</option>)}
      </select>
    </label>
  );
}
