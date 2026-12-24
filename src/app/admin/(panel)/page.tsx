import type { Metadata } from "next";
import Link from "next/link";
import { Bars, Columns, countryName, num, PageHead, Panel, percent, Stat, Tabs } from "@/components/admin/ui";
import { ActionButton, AutoRefresh } from "@/components/admin/forms";
import { pauseAction } from "@/app/admin/actions";
import { getPause } from "@/lib/alerts/store";
import { Moment } from "@/components/times";
import { requireAdmin } from "@/lib/admin/auth";
import { getVisitorStats } from "@/lib/analytics/stats";
import { getOverview, RANGES, toRange } from "@/lib/analytics/read";
import { formatDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const range = toRange((await searchParams).days);
  const [o, stats, pause] = await Promise.all([getOverview(range), getVisitorStats(), getPause()]);
  const n = (field: string) => o.now[field] ?? 0;
  const before = (value: number) => `${range === 1 ? "Yesterday" : `Previous ${range} days`}: ${num(value)}`;
  const was = (field: string) => before(o.before[field] ?? 0);
  const days = (pick: "visitors" | "searches") => o.days.map((d) => ({ label: formatDate(d.date), value: d[pick] }));
  return (
    <>
      <PageHead title="Overview">
        <Tabs label="Period" items={RANGES.map((r) => ({ href: `/admin?days=${r}`, text: r === 1 ? "Today" : `${r} days`, on: r === range }))} />
        <AutoRefresh seconds={30} />
        <a href={`/admin/export?type=daily&days=${range}`} className="btn raised-sm text-sm">Export CSV</a>
      </PageHead>
      <section aria-label="Booking" className={`mb-5 flex flex-wrap items-center justify-between gap-3 raised rounded-2xl p-4 ${pause ? "outline-2 outline-accent" : ""}`}>
        <p className="font-semibold">{pause ? <><b className="text-accent">Booking is paused</b> since <Moment t={pause.since} />. Every page shows a banner.</> : <><b>Booking is open.</b> <span className="text-muted">Pause it when HRTC is down. Visitors see a banner and cannot search, choose seats or book.</span></>}</p>
        <ActionButton action={pauseAction} values={{ on: pause ? "0" : "1" }} confirm={pause ? undefined : "Pause booking for everyone?"} danger={!pause}>{pause ? "Resume booking" : "Pause booking"}</ActionButton>
      </section>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Online now" value={num(o.online)} note="Active in 5 minutes" />
        {stats && <Stat label="Visitors today" value={num(stats.today)} note="India time" />}
        <Stat label="Visitors" value={num(o.visitors)} note={before(o.visitorsBefore)} />
        <Stat label="New visitors" value={num(n("new"))} note={was("new")} />
        <Stat label="Visits" value={num(n("visits"))} note={was("visits")} />
        <Stat label="Page views" value={num(n("event:view"))} note={was("event:view")} />
        <Stat label="Bus searches" value={num(n("event:search"))} note={was("event:search")} />
        <Stat label="Searches with no buses" value={percent(n("outcome:search:empty"), n("event:search"))} note={`${num(n("outcome:search:empty"))} searches`} />
        <Stat label="Pay on HRTC clicks" value={num(n("event:pay"))} note={was("event:pay")} />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {range > 1 && <><Panel title="Visitors by day"><Columns data={days("visitors")} unit="visitors" /></Panel><Panel title="Searches by day"><Columns data={days("searches")} unit="searches" /></Panel></>}
        <Panel title="Booking steps" note="Visits that reached each step. HRTC does not tell us who paid.">
          <Bars items={o.funnel} against={Math.max(1, ...o.funnel.map((f) => f.count))} note={(item, i) => (i ? `(${percent(item.count, o.funnel[i - 1]!.count)} of the step before)` : "")} />
        </Panel>
        <Panel title="Page views by hour" note="India time"><Columns data={o.hours.map((value, h) => ({ label: `${String(h).padStart(2, "0")}:00`, value }))} unit="views" /></Panel>
        <Panel title="Top routes"><Bars items={o.top.route} /><Link href={`/admin/searches?days=${range}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-primary underline underline-offset-4">All searches</Link></Panel>
        <Panel title="Routes with no buses" note="Demand HRTC did not serve online"><Bars items={o.top.empty} /></Panel>
        <Panel title="How far ahead people search"><Bars items={o.top.lead} /></Panel>
        <Panel title="Bus types opened"><Bars items={o.top.bus} /></Panel>
        <Panel title="Pages"><Bars items={o.top.path} /></Panel>
        <Panel title="Where visits came from"><Bars items={o.top.ref} /></Panel>
        <Panel title="Campaigns" note="From utm_source in the link"><Bars items={o.top.utm} /></Panel>
        <Panel title="Devices"><Bars items={o.top.device.map((d) => ({ ...d, label: d.label[0]!.toUpperCase() + d.label.slice(1) }))} /></Panel>
        <Panel title="Browsers"><Bars items={o.top.browser} /></Panel>
        <Panel title="Operating systems"><Bars items={o.top.os} /></Panel>
        <Panel title="Cities" note="Approximate. Available on Vercel only."><Bars items={o.top.city} /></Panel>
        <Panel title="Countries"><Bars items={o.top.country.map((c) => ({ ...c, label: countryName(c.label) }))} /></Panel>
        <Panel title="Other tools">
          <Bars items={([["ticket", "Ticket lookups"], ["bus_status", "Bus status checks"], ["payment", "Payment checks"], ["cancel", "Cancellations opened"], ["alerts", "Alerts opened"], ["report", "Issues reported"], ["feedback", "Feedback sent"]] as const).map(([e, label]) => ({ label, count: n(`event:${e}`) }))} />
        </Panel>
      </div>
    </>
  );
}
