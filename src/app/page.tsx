import Link from "next/link";
import { connection } from "next/server";
import { UrgentNotices } from "@/components/alert-notices";
import { VisitorCount } from "@/components/visitor-count";
import { HillRoad } from "@/components/hill-road";
import { HillScene } from "@/components/hill-scene";
import { SearchForm } from "@/components/search-form";
import { SorryNotice } from "@/components/sorry-notice";
import { RouteLinks } from "@/components/route-links";
import { FaqList, JsonLd } from "@/components/seo";
import { getPopular } from "@/lib/analytics/popular";
import { todayInIndia } from "@/lib/dates";
import { ROUTES } from "@/lib/routes";
import { SEARCH_OPEN } from "@/lib/search-open";
import { absolute, faqLd, FAQS, pageMeta, SITE_NAME } from "@/lib/seo";
import { T } from "@/components/language";

export const metadata = pageMeta("HRTC bus booking, timings and seat maps | Pahadi Bus", "Search HRTC buses across Himachal, compare timings and fares, see live seat maps and arrival weather, then pay on HRTC. Independent site, not HRTC.", "/", true);

/** Answers about booking here make no sense while search is closed. */
const PAGE_FAQS = SEARCH_OPEN ? FAQS : FAQS.filter(([question]) => !/book|choose my seat/i.test(question));

const GRAPH = [
  { "@type": "WebSite", name: SITE_NAME, url: absolute("/"), inLanguage: "en-IN", description: "Independent search for HRTC buses, fares and seats." },
  { "@type": "WebApplication", name: SITE_NAME, url: absolute("/"), applicationCategory: "TravelApplication", operatingSystem: "Any", browserRequirements: "Requires JavaScript", creator: { "@type": "Person", name: "dhimanparas20", url: "https://github.com/dhimanparas20" } },
  faqLd(PAGE_FAQS),
];

const STEPS = [
  ["Pick a bus", "Compare every HRTC departure by time, fare and seats left."],
  ["Pick a seat", "See the live seat map and plan your journey here first."],
  ["Pay on HRTC", "HRTC now books only on its own site. We open it at your route; pick your seat and pay there."],
] as const;

export default async function Home() {
  await connection();
  return (
    <>
      <JsonLd graph={GRAPH} />
      {SEARCH_OPEN ? <section className="relative -mt-20 [body:has(.paused-notice)_&]:mt-3">
        <div className="relative isolate pt-32 sm:pt-36">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h1 className="max-w-3xl text-[clamp(2.3rem,7vw,4.5rem)] leading-[1.02] font-extrabold tracking-tight">
              <T>Find your bus through the hills</T>
            </h1>
            <p className="glass mt-4 w-fit max-w-xl rounded-2xl px-3 py-1.5 text-lg sm:px-4 sm:py-2 font-medium">
              <T>HRTC timings, fares and live seat maps. Choose your seat here, then pay on HRTC.</T>
            </p>
          </div>
          <HillRoad scene={<HillScene />} />
        </div>
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="glass relative z-10 -mt-3 rounded-3xl p-4 sm:p-6">
            <SearchForm today={todayInIndia()} popular={await getPopular()} />
          </div>
        </div>
      </section> : <SorryNotice />}
      <VisitorCount />
      <UrgentNotices />
      {SEARCH_OPEN && <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6" aria-labelledby="how">
        <h2 id="how" className="text-2xl font-bold sm:text-3xl"><T>How booking works</T></h2>
        <ol className="mt-6 grid gap-5 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="raised flex gap-4 rounded-2xl p-5">
              <span className="pressed grid size-11 shrink-0 place-items-center rounded-full font-display text-lg font-bold text-primary" aria-hidden="true">{i + 1}</span>
              <div>
                <h3 className="text-lg font-bold"><T>{title}</T></h3>
                <p className="mt-1 text-muted"><T>{text}</T></p>
              </div>
            </li>
          ))}
        </ol>
      </section>}
      {SEARCH_OPEN && <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6" aria-labelledby="routes">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 id="routes" className="text-2xl font-bold sm:text-3xl"><T>Popular routes</T></h2>
          <Link href="/buses" className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4"><T>All bus routes</T></Link>
        </div>
        <RouteLinks routes={ROUTES.slice(0, 8)} />
      </section>}
      <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6" aria-labelledby="faq">
        <h2 id="faq" className="text-2xl font-bold sm:text-3xl"><T>Common questions</T></h2>
        <FaqList faqs={PAGE_FAQS} />
      </section>
    </>
  );
}
