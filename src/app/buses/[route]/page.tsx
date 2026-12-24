import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Moment } from "@/components/times";
import { RouteLinks } from "@/components/route-links";
import { SearchForm } from "@/components/search-form";
import { SorryNotice } from "@/components/sorry-notice";
import { FaqList, JsonLd } from "@/components/seo";
import { addDays, formatDate, todayInIndia } from "@/lib/dates";
import { formatDuration, rupees } from "@/lib/filters";
import { getTimetable } from "@/lib/hrtc/client";
import type { BusService, SearchResult } from "@/lib/hrtc/types";
import { findRoute, relatedRoutes, routeTitle, type Route } from "@/lib/routes";
import { absolute, breadcrumbLd, faqLd, pageMeta, type Faq } from "@/lib/seo";
import { SEARCH_OPEN } from "@/lib/search-open";
import { searchHref } from "@/lib/trip";
import { T } from "@/components/language";

export async function generateMetadata({ params }: PageProps<"/buses/[route]">): Promise<Metadata> {
  const route = findRoute((await params).route);
  if (!route) return {};
  return pageMeta(`${routeTitle(route)} HRTC bus timings and fares`,
    `HRTC buses from ${route.fromTown} to ${route.toTown}: departure and arrival times, fares, bus types and seat booking.`, `/buses/${route.slug}`);
}

/** Only what this day's list shows. Nothing here is a general promise about the route. */
function facts(route: Route, services: BusService[], day: string) {
  const byTime = [...services].sort((a, b) => a.departure.localeCompare(b.departure));
  const fares = services.map((s) => s.fare).filter((n) => n > 0);
  const quickest = services.filter((s) => s.durationMinutes).sort((a, b) => a.durationMinutes! - b.durationMinutes!)[0];
  const name = routeTitle(route);
  const faqs: Faq[] = [
    [`How many HRTC buses run from ${name}?`, `HRTC lists ${services.length} ${services.length === 1 ? "bus" : "buses"} for ${day}. The number can change by day.`],
    [`What time is the first bus from ${name}?`, `On ${day} the first bus leaves at ${byTime[0]!.departure} and the last at ${byTime.at(-1)!.departure}.`],
  ];
  if (fares.length) {
    const low = Math.min(...fares), high = Math.max(...fares);
    faqs.push([`What is the ${name} HRTC bus fare?`, `On ${day} fares ${low === high ? `are ${rupees(low)}` : `run from ${rupees(low)} to ${rupees(high)}`}, depending on the bus. HRTC adds its service charge when you pay.`]);
  }
  if (quickest) faqs.push([`How long does the bus take from ${name}?`, `The quickest bus listed for ${day} takes ${formatDuration(quickest.durationMinutes)}.`]);
  return { byTime, faqs };
}

export default async function RoutePage({ params }: PageProps<"/buses/[route]">) {
  const route = findRoute((await params).route);
  if (!route) notFound();
  await connection();
  const today = todayInIndia();
  const date = addDays(today, 1);
  const day = formatDate(date, "long");
  // The page still helps without the list, so a failure at HRTC must not break it.
  const result: SearchResult | null = await getTimetable(route.from.id, route.to.id, date).catch(() => null);
  const found = result?.services.length ? facts(route, result.services, day) : null;
  const name = routeTitle(route);
  const trip = { from: route.from, to: route.to, date, returnDate: null };
  const at = (time: string, days = 0) => `${addDays(date, days)}T${time.padStart(5, "0")}:00+05:30`;
  const graph: object[] = [breadcrumbLd([["Home", "/"], ["Bus routes", "/buses"], [name, `/buses/${route.slug}`]])];
  if (found) {
    graph.push(faqLd(found.faqs), {
      "@type": "ItemList", name: `HRTC buses from ${name} on ${day}`, numberOfItems: found.byTime.length,
      itemListElement: found.byTime.map((s, i) => ({
        "@type": "ListItem", position: i + 1,
        item: {
          "@type": "BusTrip", busNumber: s.number, busName: s.busType, url: absolute(`/buses/${route.slug}`),
          departureTime: at(s.departure), ...(s.booking && { arrivalTime: at(s.arrival, s.booking.arrivalDay) }),
          departureBusStop: { "@type": "BusStop", name: route.from.name }, arrivalBusStop: { "@type": "BusStop", name: route.to.name },
          provider: { "@type": "Organization", name: "Himachal Road Transport Corporation" },
        },
      })),
    });
  }
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd graph={graph} />
      <p className="text-sm font-semibold text-muted"><Link href="/buses" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink"><T>All bus routes</T></Link></p>
      <h1 className="text-3xl font-extrabold sm:text-4xl"><T>{`${name} HRTC buses`}</T></h1>
      {found && <p className="mt-3 max-w-2xl text-lg"><T>{found.faqs[0]![1]}</T> <T>{found.faqs[1]![1]}</T></p>}
      {SEARCH_OPEN ? <div className="glass relative z-10 mt-6 rounded-3xl p-4 sm:p-6"><SearchForm today={today} initial={trip} /></div> : <SorryNotice inPage />}

      <section className="mt-10" aria-labelledby="times">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="times" className="text-2xl font-bold"><T>{`Timings for ${formatDate(date)}`}</T></h2>
            {result && <p className="mt-1 text-sm text-muted"><T>Read from HRTC on </T><Moment t={Date.parse(result.fetchedAt)} />. <T>Check seats before you travel.</T></p>}
          </div>
          {SEARCH_OPEN && <Link href={searchHref(trip)} prefetch={false} className="btn btn-primary"><T>See live seats</T></Link>}
        </div>
        {found ? (
          <ul className="raised rounded-2xl px-4 sm:px-5">
            {found.byTime.map((s) => (
              <li key={`${s.serviceId}-${s.departure}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 border-t border-line py-3 first:border-0 sm:grid-cols-[15.5rem_1fr_7rem_5rem]">
                <span className="font-bold tabular-nums"><T>{`${s.departure} to ${s.arrival}`}</T>{Boolean(s.booking?.arrivalDay) && <span className="text-sm font-medium text-muted"> <T>{s.booking!.arrivalDay === 1 ? "next day" : `+${s.booking!.arrivalDay} days`}</T></span>}</span>
                <span className="row-start-2 text-sm text-muted sm:row-auto"><T>{`${s.busType}, service ${s.number}`}</T></span>
                <span className="row-start-3 text-sm text-muted sm:row-auto"><T>{formatDuration(s.durationMinutes)}</T></span>
                <span className="col-start-2 row-start-1 text-right font-bold sm:col-auto sm:row-auto">{rupees(s.fare)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="raised rounded-2xl p-6"><T>{!SEARCH_OPEN ? "Timings for this route are not available right now." : result ? `HRTC lists no buses for ${day}. Try another date above.` : "HRTC could not be reached. Use the search above to try again."}</T></p>
        )}
      </section>

      {found && <section className="mt-12" aria-labelledby="questions"><h2 id="questions" className="text-2xl font-bold"><T>Common questions</T></h2><FaqList faqs={found.faqs} /></section>}
      <section className="mt-12" aria-labelledby="related"><h2 id="related" className="mb-5 text-2xl font-bold"><T>Related routes</T></h2><RouteLinks routes={relatedRoutes(route)} /></section>
    </div>
  );
}
