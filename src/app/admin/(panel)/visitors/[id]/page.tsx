import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { deleteVisitorAction } from "@/app/admin/actions";
import { ActionButton } from "@/components/admin/forms";
import { ActivityList, countryName, num, PageHead, Panel, shortId } from "@/components/admin/ui";
import { formatMoment } from "@/lib/dates";
import { DetailList } from "@/components/ticket-card";
import { requireAdmin } from "@/lib/admin/auth";
import { EVENTS, type EventName } from "@/lib/analytics/events";
import { getVisitor } from "@/lib/analytics/read";

export const metadata: Metadata = { title: "Visitor" };

export default async function VisitorPage({ params }: PageProps<"/admin/visitors/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const found = z.uuid().safeParse(id).success ? await getVisitor(id) : null;
  if (!found) notFound();
  const { visitor: v, timeline } = found;
  const details: [string, string][] = [
    ["First seen", formatMoment(v.first)], ["Last seen", formatMoment(v.last)],
    ["IP address", v.ip || "Not known"], ["Place, from the IP", [v.city, v.region, countryName(v.country)].filter(Boolean).join(", ") || "Not known"], ["Approximate coordinates", v.coords],
    ["Device", [v.model, v.device].filter(Boolean).join(", ")], ["Browser", `${v.browser} ${v.browserVersion}`.trim()], ["Operating system", `${v.os} ${v.osVersion}`.trim()],
    ["Screen", v.screen], ["Language", v.lang], ["Time zone", v.tz], ["Connection", v.net],
    ["Came from", v.ref], ["Campaign", v.utm], ["Visits", num(v.visits)],
    ...Object.entries(v.counts).filter(([e]) => e in EVENTS).map(([e, n]): [string, string] => [EVENTS[e as EventName], num(n)]),
  ];
  return (
    <>
      <Link href="/admin/visitors" className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4">All visitors</Link>
      <PageHead title={`Visitor ${shortId(v.id)}`}><ActionButton action={deleteVisitorAction} values={{ id: v.id }} confirm="Delete for good?" danger>Delete visitor</ActionButton></PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <Panel title="Profile"><DetailList details={details.filter(([, value]) => value)} /></Panel>
        <Panel title="Activity" note="Last 100 actions, newest first"><ActivityList items={timeline} showVisitor={false} /></Panel>
      </div>
    </>
  );
}
