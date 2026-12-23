import type { Metadata } from "next";
import Link from "next/link";
import { Columns, num, PageHead, Panel, percent, Stat, Tabs } from "@/components/admin/ui";
import { Moment } from "@/components/times";
import { requireAdmin } from "@/lib/admin/auth";
import { getHrtcReport } from "@/lib/admin/hrtc-report";
import { RANGES, toRange } from "@/lib/analytics/read";
import { formatDate } from "@/lib/dates";
import { PAGES } from "@/lib/hrtc/health-log";

export const metadata: Metadata = { title: "HRTC health" };

export default async function HrtcPage({ searchParams }: PageProps<"/admin/hrtc">) {
  await requireAdmin();
  const range = toRange((await searchParams).days);
  const { days, pages, failures } = await getHrtcReport(range);
  const add = (pick: "requests" | "ok" | "changed") => days.reduce((n, d) => n + d[pick], 0);
  const timed = days.filter((d) => d.averageMs !== null);
  const average = timed.length ? Math.round(timed.reduce((n, d) => n + d.averageMs! * d.requests, 0) / Math.max(1, timed.reduce((n, d) => n + d.requests, 0))) : null;
  return (
    <>
      <PageHead title="HRTC health">
        <Tabs label="Period" items={RANGES.map((r) => ({ href: `/admin/hrtc?days=${r}`, text: r === 1 ? "Today" : `${r} days`, on: r === range }))} />
        <Link href="/uptime" className="btn raised-sm text-sm">Status page</Link>
      </PageHead>
      {add("changed") > 0 && <p role="alert" className="mb-5 rounded-2xl bg-accent p-4 font-semibold text-bg"><b>HRTC sent {num(add("changed"))} {add("changed") === 1 ? "page" : "pages"} this site could not read.</b> HRTC may have changed a page. The list below shows which one.</p>}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Requests to HRTC" value={num(add("requests"))} note="Cached answers are not counted" />
        <Stat label="Success rate" value={add("requests") ? percent(add("ok"), add("requests")) : "None yet"} />
        <Stat label="Average reply" value={average === null ? "None yet" : `${num(average)} ms`} />
        <Stat label="Pages not recognised" value={num(add("changed"))} />
      </div>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        {range > 1 && <>
          <Panel title="Success rate by day" note="Percent. Days without requests show 0."><Columns data={days.map((d) => ({ label: formatDate(d.date), value: d.requests ? Math.round((d.ok / d.requests) * 100) : 0 }))} unit="%" /></Panel>
          <Panel title="Average reply by day" note="Milliseconds"><Columns data={days.map((d) => ({ label: formatDate(d.date), value: d.averageMs ?? 0 }))} unit="ms" /></Panel>
        </>}
        <Panel title="By page">
          {!pages.length ? <p className="text-sm text-muted">Nothing recorded yet.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="text-right text-muted"><th className="py-2 text-left font-semibold">Page</th><th className="px-2 font-semibold">Worked</th><th className="px-2 font-semibold">Timed out</th><th className="px-2 font-semibold">Refused</th><th className="pl-2 font-semibold">Not recognised</th></tr></thead>
              <tbody>{pages.map((p) => <tr key={p.page} className="border-t border-line text-right tabular-nums"><th scope="row" className="py-2.5 text-left font-semibold">{p.page}</th><td className="px-2">{num(p.ok)}</td><td className="px-2">{num(p.timeout)}</td><td className="px-2">{num(p.unavailable)}</td><td className={`pl-2 ${p.changed ? "font-bold text-accent" : ""}`}>{num(p.changed)}</td></tr>)}</tbody>
            </table></div>
          )}
        </Panel>
        <Panel title="Pages not recognised" note="Latest first. Each one needs a parser fix if it keeps happening.">
          {!failures.length ? <p className="text-sm text-muted">None recorded.</p> : <ul className="max-h-96 overflow-y-auto text-sm">{failures.map((f, i) => <li key={i} className="border-t border-line py-2 first:border-0"><span className="text-muted"><Moment t={f.t} /></span> <b>{PAGES[f.page]}</b> {f.message}</li>)}</ul>}
        </Panel>
      </div>
    </>
  );
}
