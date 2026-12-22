import { connection } from "next/server";
import { HillRoad } from "@/components/hill-road";
import { SearchForm } from "@/components/search-form";
import { todayInIndia } from "@/lib/dates";

const STEPS = [
  ["Pick a bus", "Compare every HRTC departure by time, fare and seats left."],
  ["Pick a seat", "See the live seat map and add passenger details."],
  ["Pay on HRTC", "Your booking opens on HRTC, which takes payment and issues the ticket."],
] as const;

export default async function Home() {
  await connection();
  return (
    <>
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
              Find your bus through the hills
            </h1>
            <p className="mt-4 max-w-xl text-lg font-medium">
              HRTC timings, fares and live seat maps. Choose your seat here, then pay on HRTC.
            </p>
          </div>
          <HillRoad />
        </div>
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="glass relative z-10 mt-5 rounded-3xl p-4 sm:p-6">
            <SearchForm today={todayInIndia()} popular />
          </div>
        </div>
      </section>
      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6" aria-labelledby="how">
        <h2 id="how" className="text-2xl font-bold sm:text-3xl">How booking works</h2>
        <ol className="mt-6 grid gap-5 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="raised flex gap-4 rounded-2xl p-5">
              <span className="pressed grid size-11 shrink-0 place-items-center rounded-full font-display text-lg font-bold text-primary" aria-hidden="true">{i + 1}</span>
              <div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-1 text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
