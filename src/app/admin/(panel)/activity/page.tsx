import type { Metadata } from "next";
import { AutoRefresh } from "@/components/admin/forms";
import { ActivityList, PageHead, Pager, Panel, Tabs, toPage } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import type { EventName } from "@/lib/analytics/events";
import { getActivity } from "@/lib/analytics/read";

export const metadata: Metadata = { title: "Activity" };
const SIZE = 50;
const FILTERS: Record<string, [string, EventName[] | null]> = {
  all: ["Everything", null], searches: ["Searches", ["search"]], bookings: ["Bookings", ["seats", "passengers", "summary", "pay", "handoff"]],
  tickets: ["Tickets", ["ticket", "payment", "bus_status", "cancel"]], alerts: ["Alerts and feedback", ["alerts", "report", "feedback"]],
};

export default async function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  await requireAdmin();
  const { show, page: rawPage } = await searchParams;
  const current = typeof show === "string" && Object.hasOwn(FILTERS, show) ? show : "all";
  const page = toPage(rawPage);
  const wanted = FILTERS[current]![1];
  const items = (await getActivity()).filter((a) => !wanted || wanted.includes(a.e));
  return (
    <>
      <PageHead title="Activity"><Tabs label="Show" items={Object.entries(FILTERS).map(([id, [text]]) => ({ href: `/admin/activity?show=${id}`, text, on: id === current }))} /><AutoRefresh seconds={10} /></PageHead>
      <Panel title="Latest" note="From the last 1,000 actions on the site"><ActivityList items={items.slice((page - 1) * SIZE, page * SIZE)} /></Panel>
      <Pager page={page} size={SIZE} total={items.length} href={(p) => `/admin/activity?show=${current}&page=${p}`} />
    </>
  );
}
