import type { Metadata } from "next";
import Link from "next/link";
import { countryName, num, PageHead, Pager, plural, shortId, toPage } from "@/components/admin/ui";
import { Moment } from "@/components/times";
import { requireAdmin } from "@/lib/admin/auth";
import { getVisitors } from "@/lib/analytics/read";

export const metadata: Metadata = { title: "Visitors" };
const SIZE = 50;

export default async function VisitorsPage({ searchParams }: PageProps<"/admin/visitors">) {
  await requireAdmin();
  const page = toPage((await searchParams).page);
  const { visitors, total } = await getVisitors(page, SIZE);
  return (
    <>
      <PageHead title="Visitors"><a href="/admin/export?type=visitors" className="btn raised-sm text-sm">Export CSV</a></PageHead>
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
