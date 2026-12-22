import Link from "next/link";
import { connection } from "next/server";
import { UrgentNotices } from "@/components/alert-notices";
import { HillRoad } from "@/components/hill-road";
import { SearchForm } from "@/components/search-form";
import { RouteLinks } from "@/components/route-links";
import { FaqList, JsonLd } from "@/components/seo";
import { getPopular } from "@/lib/analytics/popular";
import { todayInIndia } from "@/lib/dates";
import { ROUTES } from "@/lib/routes";
import { absolute, faqLd, FAQS, pageMeta, SITE_NAME } from "@/lib/seo";
import { T } from "@/components/language";

export const metadata = pageMeta("HRTC bus booking, timings and seat maps | Pahadi Bus", "Search HRTC buses across Himachal, compare timings and fares, see live seat maps and arrival weather, then pay on HRTC. Independent site, not HRTC.", "/", true);

const GRAPH = [
  { "@type": "WebSite", name: SITE_NAME, url: absolute("/"), inLanguage: "en-IN", description: "Independent search for HRTC buses, fares and seats." },
  { "@type": "WebApplication", name: SITE_NAME, url: absolute("/"), applicationCategory: "TravelApplication", operatingSystem: "Any", browserRequirements: "Requires JavaScript", creator: { "@type": "Person", name: "dhimanparas20", url: "https://github.com/dhimanparas20" } },
  faqLd(FAQS),
];

const STEPS = [
  ["Pick a bus", "Compare every HRTC departure by time, fare and seats left."],
  ["Pick a seat", "See the live seat map and add passenger details."],
  ["Pay on HRTC", "Your booking opens on HRTC, which takes payment and issues the ticket."],
] as const;

export default async function Home() {
  await connection();
  return (
    <>
      <JsonLd graph={GRAPH} />
      <section className="relative -mt-20">
        <div className="relative isolate pt-32 sm:pt-36">
          <div className="absolute inset-0 -z-10 overflow-hidden bg-[linear-gradient(var(--sky),var(--bg))]" aria-hidden="true">
            <svg viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice" className="absolute bottom-0 h-[78%] w-full">
              <circle cx="1090" cy="96" r="46" fill="var(--marigold)" />
              <path fill="var(--peak-1)" d="m0 260 150-120 90 70L420 60l130 130 90-60 160 130 170-190 150 150 110-70 210 140v170H0z" />
              <path fill="var(--peak-2)" d="m0 330 210-120 150 90 160-130 190 140 150-90 200 120 170-130 210 140v80H0z" />
              <path fill="var(--peak-3)" d="M0 390c180-90 330-60 520-20s330-60 520-40 270 50 400 10v80H0z" />
            </svg>
          </div>
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h1 className="max-w-3xl text-[clamp(2.3rem,7vw,4.5rem)] leading-[1.02] font-extrabold tracking-tight">
              <T>Find your bus through the hills</T>
            </h1>
            <p className="mt-4 max-w-xl text-lg font-medium">
              <T>HRTC timings, fares and live seat maps. Choose your seat here, then pay on HRTC.</T>
            </p>
          </div>
          <HillRoad />
        </div>
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="glass relative z-10 mt-5 rounded-3xl p-4 sm:p-6">
            <SearchForm today={todayInIndia()} popular={await getPopular()} />
          </div>
        </div>
      </section>
      <UrgentNotices />
      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6" aria-labelledby="how">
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
      </section>
      <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6" aria-labelledby="routes">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 id="routes" className="text-2xl font-bold sm:text-3xl"><T>Popular routes</T></h2>
          <Link href="/buses" className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4"><T>All bus routes</T></Link>
        </div>
        <RouteLinks routes={ROUTES.slice(0, 8)} />
      </section>
      <section className="mx-auto mt-14 max-w-6xl px-4 sm:px-6" aria-labelledby="faq">
        <h2 id="faq" className="text-2xl font-bold sm:text-3xl"><T>Common questions</T></h2>
        <FaqList faqs={FAQS} />
      </section>
    </>
  );
}
