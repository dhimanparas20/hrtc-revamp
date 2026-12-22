import type { Metadata } from "next";
import Link from "next/link";
import { ActivityList, Bars, Columns, num, PageHead, Pager, Panel, percent, Stat, Tabs, toPage } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { RANGES, toRange } from "@/lib/analytics/read";
import { getSearchLog, getSearchReport, type RouteStats } from "@/lib/analytics/searches";
import { formatDate, isIsoDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Searches" };
const SIZE = 25;

const ORDERS = {
  searches: ["Searches", (r: RouteStats) => r.searches], people: ["People", (r: RouteStats) => r.people], rising: ["Rising", (r: RouteStats) => r.searches - r.before],
  empty: ["No buses", (r: RouteStats) => r.empty], pay: ["Pay clicks", (r: RouteStats) => r.pay],
} as const;
type Order = keyof typeof ORDERS;

export default async function SearchesPage({ searchParams }: PageProps<"/admin/searches">) {
  await requireAdmin();
  const params = await searchParams;
  const range = toRange(params.days);
  const log = params.view === "log";
  const sort: Order = typeof params.sort === "string" && Object.hasOwn(ORDERS, params.sort) ? (params.sort as Order) : "searches";
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 80);
  const page = toPage(params.page);
  const link = (changes: Record<string, string>) => `/admin/searches?${new URLSearchParams(Object.entries({ view: log ? "log" : "", days: String(range), sort, q, ...changes }).filter(([, v]) => v))}`;
  const find = (
    <form action="/admin/searches" className="flex flex-wrap gap-2.5">
      {log ? <input type="hidden" name="view" value="log" /> : <><input type="hidden" name="days" value={range} /><input type="hidden" name="sort" value={sort} /></>}
      <input type="search" name="q" defaultValue={q} aria-label="Filter by stop" placeholder="Stop name" className="pressed h-11 min-w-0 flex-1 rounded-xl px-3.5 text-base" />
      <button type="submit" className="btn raised-sm text-sm">Filter</button>
    </form>
  );
  const matches = (route: string | undefined) => !q || Boolean(route?.toLowerCase().includes(q.toLowerCase()));
  const views = <Tabs label="View" items={[{ href: link({ view: "", page: "" }), text: "Analysis", on: !log }, { href: link({ view: "log", page: "" }), text: "Every search", on: log }]} />;

  if (log) {
    const items = (await getSearchLog()).filter((a) => matches(a.route));
    return (
      <>
        <PageHead title="Searches">{views}</PageHead>
        <Panel title="Every search" note={`${num(items.length)} from the last 10,000, newest first`}>{find}<div className="mt-3"><ActivityList items={items.slice((page - 1) * SIZE, page * SIZE)} /></div></Panel>
        <Pager page={page} size={SIZE} total={items.length} href={(p) => link({ page: String(p) })} />
      </>
    );
  }

  const r = await getSearchReport(range);
  const value = ORDERS[sort][1];
  const routes = r.routes.filter((x) => matches(x.route)).sort((a, b) => value(b) - value(a) || b.searches - a.searches);
  return (
    <>
      <PageHead title="Searches">
        {views}
        <Tabs label="Period" items={RANGES.map((d) => ({ href: link({ days: String(d), page: "" }), text: d === 1 ? "Today" : `${d} days`, on: d === range }))} />
        <a href={`/admin/export?type=routes&days=${range}`} className="btn raised-sm text-sm">Export CSV</a>
      </PageHead>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Stat label="Searches" value={num(r.searches)} note={`Before: ${num(r.before)}`} />
        <Stat label="People searching" value={num(r.people)} note={r.people ? `${(r.searches / r.people).toFixed(1)} searches each` : undefined} />
        <Stat label="Different routes" value={num(r.routes.length)} />
        <Stat label="No buses found" value={percent(r.empty, r.searches)} note={`${num(r.empty)} searches`} />
        <Stat label="Failed" value={percent(r.failed, r.searches)} note={`${num(r.failed)} searches`} />
      </div>

      <Panel title="Routes" note="People counts each visitor once a day. Before is the previous period." className="mt-5">
        <div className="flex flex-wrap items-center gap-2.5"><div className="min-w-0 flex-1 basis-60">{find}</div><Tabs label="Order by" items={(Object.keys(ORDERS) as Order[]).map((o) => ({ href: link({ sort: o, page: "" }), text: ORDERS[o][0], on: o === sort }))} /></div>
        {!routes.length ? <p className="mt-4 text-sm text-muted">No searches recorded.</p> : (
          <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Routes table">
            <table className="w-full min-w-[46rem] text-sm">
              <thead><tr className="text-right text-muted">{["Route", "Searches", "Before", "People", "No buses", "Seats opened", "Pay clicks"].map((h, i) => <th key={h} scope="col" className={`py-2 font-semibold ${i ? "pl-3" : "text-left"}`}>{h}</th>)}</tr></thead>
              <tbody>
                {routes.slice((page - 1) * SIZE, page * SIZE).map((x) => (
                  <tr key={x.route} className="border-t border-line text-right tabular-nums">
                    <th scope="row" className="py-2.5 text-left font-semibold"><Link href={`/admin/searches?view=log&q=${encodeURIComponent(x.route)}`} className="underline-offset-4 hover:underline">{x.route}</Link></th>
                    <td className="pl-3 font-bold">{num(x.searches)}</td><td className="pl-3 text-muted">{num(x.before)}</td><td className="pl-3">{num(x.people)}</td>
                    <td className="pl-3">{num(x.empty)}</td><td className="pl-3">{num(x.seats)}</td><td className="pl-3">{num(x.pay)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} size={SIZE} total={routes.length} href={(p) => link({ page: String(p) })} />
      </Panel>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {range > 1 && <Panel title="Searches by day"><Columns data={r.days.map((d) => ({ label: formatDate(d.date), value: d.searches }))} unit="searches" /></Panel>}
        <Panel title="Searches by hour" note="India time"><Columns data={r.hours.map((n, h) => ({ label: `${String(h).padStart(2, "0")}:00`, value: n }))} unit="searches" /></Panel>
        <Panel title="Top starting stops"><Bars items={r.top.from} /></Panel>
        <Panel title="Top destinations"><Bars items={r.top.to} /></Panel>
        <Panel title="Travel dates people want"><Bars items={r.top.travel.map((d) => ({ ...d, label: isIsoDate(d.label) ? formatDate(d.label, "long") : d.label }))} /></Panel>
        <Panel title="Travel days of the week"><Bars items={r.weekdays} /></Panel>
        <Panel title="How far ahead people search"><Bars items={r.top.lead} /></Panel>
      </div>
    </>
  );
}
