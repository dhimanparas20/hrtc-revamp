import { ArrowRight } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { formatDuration, rupees } from "@/lib/filters";
import { cleanAlternateStop, concessionDiscount, fareSummary, type Contact, type Passenger } from "@/lib/hrtc/handoff";
import type { BusService, Place, SeatResponse } from "@/lib/hrtc/types";
import { DetailList } from "./ticket-card";
import { useLang } from "./language";

interface Props {
  service: BusService;
  from: Place;
  to: Place;
  date: string;
  seats: SeatResponse;
  passengers: Passenger[];
  contact: Contact;
  alternateStop: string;
  onEditSeats: () => void;
  onEditPassengers: () => void;
}

export function BookingSummary({ service: s, from, to, date, seats, passengers, contact, alternateStop, onEditSeats, onEditPassengers }: Props) {
  const { t, time } = useLang();
  const board = seats.boarding.find((stop) => stop.id === seats.boardId);
  const drop = seats.dropping.find((stop) => stop.id === seats.dropId);
  const fare = fareSummary(passengers, Number(seats.layout.formFields.forwardAdultFare));
  const discount = concessionDiscount(passengers, seats.layout);
  const concession = seats.layout.concessionPercent ? seats.concessions.find((c) => c.id === seats.concessionId) : undefined;
  const people = [
    fare.adults && `${fare.adults} ${fare.adults === 1 ? "adult" : "adults"}`,
    fare.children && `${fare.children} ${fare.children === 1 ? "child" : "children"}`,
  ].filter(Boolean).join(", ");
  const journey: [string, string][] = [
    ["Service number", s.number],
    ["Bus type", s.busType],
    ["Board at", [board?.time, board?.name].filter(Boolean).join(" ")],
    ["Alternate boarding point", cleanAlternateStop(alternateStop).trim()],
    ["Get off at", [drop?.time, drop?.name].filter(Boolean).join(" ")],
    ["Journey time", formatDuration(s.durationMinutes)],
    ["Depot", s.depot],
    ["Seats", `${passengers.length} (${t(people)})`],
  ];

  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <section className="raised overflow-hidden rounded-2xl" aria-label={t("Journey")}>
        <div className="weave" aria-hidden="true" />
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="flex min-w-0 flex-wrap items-center gap-x-2.5 text-lg leading-tight font-bold">
              {t(from.name)} <ArrowRight className="size-4 shrink-0 text-accent" aria-label={t("to")} /> {t(to.name)}
            </h3>
            <EditButton label="Change seats or stops" onClick={onEditSeats} />
          </div>
          <p className="mt-1 font-semibold">
            {t(formatDate(date, "long"))}, {time(`${s.departure} to ${s.arrival}`)}
            {s.booking && s.booking.arrivalDay > 0 && ` ${t(`(+${s.booking.arrivalDay} day)`)}`}
          </p>
          <DetailList details={journey.filter(([, value]) => value)} />
        </div>
      </section>

      <section className="raised rounded-2xl p-4 sm:p-5" aria-label={t("Passengers")}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold">{t("Passengers")}</h3>
          <EditButton label="Change passenger details" onClick={onEditPassengers} />
        </div>
        <ul className="mt-2 grid gap-2.5">
          {passengers.map((p) => (
            <li key={p.seat} className="pressed flex items-center gap-4 rounded-xl px-4 py-3">
              <span className="font-display text-xl font-bold tabular-nums"><span className="sr-only">{t("Seat ")}</span>{p.seat}</span>
              <span className="min-w-0 flex-1 font-bold wrap-anywhere">{p.name.trim().toUpperCase()}</span>
              <span className="text-sm text-muted capitalize">{t(p.gender)}, {p.age}</span>
            </li>
          ))}
        </ul>
        <DetailList details={[["Mobile number", contact.mobile], ["Email", contact.email]]} />
      </section>

      <section className="raised rounded-2xl p-4 sm:p-5" aria-label={t("Fare")}>
        <h3 className="font-bold">{t("Fare")}</h3>
        <dl className="mt-3 grid gap-2">
          {fare.basic !== null && (
            <>
              <Amount label="Basic fare" value={rupees(fare.basic)} />
              <Amount label="Tolls and levies" value={rupees(fare.total - fare.basic)} />
            </>
          )}
          {concession && <Amount label={`${concession.name} (${seats.layout.concessionPercent}%)`} value={discount === null ? "Shown on HRTC" : `-${rupees(discount)}`} />}
          <Amount label="HRTC service charge" value="Added on the next page" />
          <div className="mt-1 flex justify-between gap-4 border-t border-line pt-3 text-lg font-extrabold">
            <dt>{t("Before service charge")}</dt><dd className="tabular-nums">{rupees(fare.total - (discount ?? 0))}</dd>
          </div>
        </dl>
        {concession && <p className="mt-3 text-sm text-muted">{t("HRTC checks the concession and shows the final amount before you pay.")}</p>}
        {fare.children > 0 && <p className="mt-3 text-sm text-muted">{t("This counts children at the adult fare. HRTC may charge less for them and shows the final amount.")}</p>}
      </section>

      {seats.layout.cancellationNote && <p className="pressed rounded-xl p-4 text-sm font-semibold">{time(seats.layout.cancellationNote)}</p>}
      <p className="text-sm text-muted">{t("Paying on HRTC opens a new tab and holds your seats there. The ticket is confirmed only after payment.")}</p>
    </div>
  );
}

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  const { t } = useLang();
  return <button type="button" onClick={onClick} aria-label={t(label)} className="raised-sm min-h-11 shrink-0 rounded-xl px-4 text-sm font-bold">{t("Change")}</button>;
}

function Amount({ label, value }: { label: string; value: string }) {
  const { t } = useLang();
  return <div className="flex justify-between gap-4"><dt className="text-muted">{t(label)}</dt><dd className="text-right font-bold tabular-nums">{t(value)}</dd></div>;
}
