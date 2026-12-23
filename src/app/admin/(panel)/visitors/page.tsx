import type { Metadata } from "next";
import Link from "next/link";
import { ignoreBrowserAction, ignoreVisitorAction, liftGuardAction } from "@/app/admin/actions";
import { CountThisDevice } from "@/components/admin/devices";
import { ActionButton } from "@/components/admin/forms";
import { listGuards } from "@/lib/admin/guard";
import { listIgnored } from "@/lib/analytics/ignored";
import { countryName, num, PageHead, Pager, Panel, plural, shortId, toPage } from "@/components/admin/ui";
import { Moment } from "@/components/times";
import { requireAdmin } from "@/lib/admin/auth";
import { getVisitors } from "@/lib/analytics/read";

export const metadata: Metadata = { title: "Visitors" };
const SIZE = 50;

export default async function VisitorsPage({ searchParams }: PageProps<"/admin/visitors">) {
  await requireAdmin();
  const page = toPage((await searchParams).page);
  const [{ visitors, total }, ignored, guards] = await Promise.all([getVisitors(page, SIZE), listIgnored(), listGuards()]);
  return (
    <>
      <PageHead title="Visitors"><a href="/admin/export?type=visitors" className="btn raised-sm text-sm">Export CSV</a></PageHead>
      <div className="mb-5 grid items-start gap-5 lg:grid-cols-2">
        <Panel title="My own visits">
          <CountThisDevice action={ignoreBrowserAction} />
          {ignored.length > 0 && (
            <details className="mt-3 text-sm"><summary className="inline-flex min-h-11 items-center font-bold text-primary">{plural(ignored.length, "browser")} not counted</summary>
              <ul>{ignored.map((id) => <li key={id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2"><span className="font-semibold">{shortId(id)}</span><ActionButton action={ignoreVisitorAction} values={{ id, on: "0" }}>Count again</ActionButton></li>)}</ul>
            </details>
          )}
        </Panel>
        <Panel title="Limited addresses" note="Slowed or blocked. Each limit ends by itself.">
          {!guards.length ? <p className="text-sm text-muted">None. Open a visitor to add one.</p> : (
            <ul className="text-sm">{guards.map((g) => <li key={g.ip} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 first:border-0"><span className="min-w-0"><b>{g.mode === "block" ? "Blocked" : "Slowed"}</b> <span className="wrap-anywhere">{g.ip}</span> <span className="text-muted">until <Moment t={g.until} /></span></span><ActionButton action={liftGuardAction} values={{ ip: g.ip }}>Lift</ActionButton></li>)}</ul>
          )}
        </Panel>
      </div>
      <p className="mb-4 text-muted">{num(total)} in the last 90 days, newest first. The ID is random and kept in their browser. Places come from the IP address and are approximate.</p>
      {!visitors.length ? <p className="raised rounded-2xl p-6">No visitors yet.</p> : (
        <ul className="raised rounded-2xl px-4 sm:px-5">
          {visitors.map((v) => (
            <li key={v.id} className="grid gap-x-5 gap-y-1 border-t border-line py-3 text-sm first:border-0 md:grid-cols-[7rem_8rem_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.6fr)] md:items-center">
              <Link href={`/admin/visitors/${v.id}`} className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4">{shortId(v.id)}</Link>
              <span className="text-muted"><Moment t={v.last} /></span>
              <span>{v.browser} on {v.os}, {v.model || v.device}</span>
              <span>{[v.city, countryName(v.country)].filter(Boolean).join(", ") || "Place not known"}{v.ip && <span className="block text-muted wrap-anywhere">{v.ip}</span>}</span>
              <span className="font-semibold">{plural(v.visits, "visit")}, {plural(v.counts.view ?? 0, "page")}, {plural(v.counts.search ?? 0, "search", "searches")}, {num(v.counts.pay ?? 0)} to HRTC</span>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} size={SIZE} total={total} href={(p) => `/admin/visitors?page=${p}`} />
    </>
  );
}
