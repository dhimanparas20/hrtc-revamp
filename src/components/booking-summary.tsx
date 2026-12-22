import { ArrowRight } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { formatDuration, rupees } from "@/lib/filters";
import { cleanAlternateStop, fareSummary, type Contact, type Passenger } from "@/lib/hrtc/handoff";
import type { BusService, Place, SeatResponse } from "@/lib/hrtc/types";
import { useClock } from "./clock";
import { DetailList } from "./ticket-card";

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
  const { time } = useClock();
  const board = seats.boarding.find((stop) => stop.id === seats.boardId);
  const drop = seats.dropping.find((stop) => stop.id === seats.dropId);
  const fare = fareSummary(passengers, Number(seats.layout.formFields.forwardAdultFare));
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
    ["Seats", `${passengers.length} (${people})`],
  ];

  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <section className="raised overflow-hidden rounded-2xl" aria-label="Journey">
        <div className="weave" aria-hidden="true" />
        <div className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="flex min-w-0 flex-wrap items-center gap-x-2.5 text-lg leading-tight font-bold">
              {from.name} <ArrowRight className="size-4 shrink-0 text-accent" aria-label="to" /> {to.name}
            </h3>
            <EditButton label="Change seats or stops" onClick={onEditSeats} />
          </div>
          <p className="mt-1 font-semibold">
            {formatDate(date, "long")}, {time(`${s.departure} to ${s.arrival}`)}
            {s.booking && s.booking.arrivalDay > 0 && ` (+${s.booking.arrivalDay} day)`}
          </p>
          <DetailList details={journey.filter(([, value]) => value)} />
        </div>
      </section>

      <section className="raised rounded-2xl p-4 sm:p-5" aria-label="Passengers">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold">Passengers</h3>
          <EditButton label="Change passenger details" onClick={onEditPassengers} />
        </div>
        <ul className="mt-2 grid gap-2.5">
          {passengers.map((p) => (
            <li key={p.seat} className="pressed flex items-center gap-4 rounded-xl px-4 py-3">
              <span className="font-display text-xl font-bold tabular-nums"><span className="sr-only">Seat </span>{p.seat}</span>
              <span className="min-w-0 flex-1 font-bold wrap-anywhere">{p.name.trim().toUpperCase()}</span>
              <span className="text-sm text-muted capitalize">{p.gender}, {p.age}</span>
            </li>
          ))}
        </ul>
        <DetailList details={[["Mobile number", contact.mobile], ["Email", contact.email]]} />
      </section>

      <section className="raised rounded-2xl p-4 sm:p-5" aria-label="Fare">
        <h3 className="font-bold">Fare</h3>
        <dl className="mt-3 grid gap-2">
          {fare.basic !== null && (
            <>
              <Amount label="Basic fare" value={rupees(fare.basic)} />
              <Amount label="Tolls and levies" value={rupees(fare.total - fare.basic)} />
            </>
          )}
          <Amount label="HRTC service charge" value="Added on the next page" />
          <div className="mt-1 flex justify-between gap-4 border-t border-line pt-3 text-lg font-extrabold">
            <dt>Before service charge</dt><dd className="tabular-nums">{rupees(fare.total)}</dd>
          </div>
        </dl>
        {fare.children > 0 && <p className="mt-3 text-sm text-muted">This counts children at the adult fare. HRTC may charge less for them and shows the final amount.</p>}
      </section>

      {seats.layout.cancellationNote && <p className="pressed rounded-xl p-4 text-sm font-semibold">{time(seats.layout.cancellationNote)}</p>}
      <p className="text-sm text-muted">Paying on HRTC opens a new tab and holds your seats there. The ticket is confirmed only after payment.</p>
    </div>
  );
}

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-label={label} className="raised-sm min-h-11 shrink-0 rounded-xl px-4 text-sm font-bold">Change</button>;
}

function Amount({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4"><dt className="text-muted">{label}</dt><dd className="text-right font-bold tabular-nums">{value}</dd></div>;
}
