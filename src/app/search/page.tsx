import type { Metadata } from "next";
import { SearchForm } from "@/components/search-form";
import { ResultsView } from "@/components/results-view";
import { SorryNotice } from "@/components/sorry-notice";
import { SEARCH_OPEN } from "@/lib/search-open";
import { todayInIndia } from "@/lib/dates";
import { parseTrip, searchHref } from "@/lib/trip";
import { T } from "@/components/language";

export const metadata: Metadata = { title: "Buses", robots: { index: false } };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  if (!SEARCH_OPEN) return <SorryNotice />;
  const today = todayInIndia();
  const trip = parseTrip(await searchParams, today);
  if (!trip) {
    return (
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <h1 className="text-3xl font-bold"><T>Start a new search</T></h1>
        <p className="mt-2 text-muted"><T>This link has a missing stop or a date that can no longer be booked.</T></p>
        <div className="raised mt-6 rounded-3xl p-4 sm:p-6"><SearchForm today={today} /></div>
      </div>
    );
  }
  return <ResultsView key={searchHref(trip)} trip={trip} today={today} />;
}
