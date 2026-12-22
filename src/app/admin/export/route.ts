import { isAdmin } from "@/lib/admin/auth";
import { getOverview, getVisitors, toRange } from "@/lib/analytics/read";
import { todayInIndia } from "@/lib/dates";

/** Quotes every cell. A leading apostrophe stops spreadsheets from running a cell as a formula. */
function csv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => `"${String(v).replace(/^([=+\-@\t\r])/, "'$1").replaceAll('"', '""')}"`;
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("Sign in first.", { status: 401 });
  const params = new URL(req.url).searchParams;
  const type = params.get("type") === "visitors" ? "visitors" : "daily";
  let rows: (string | number)[][];
  if (type === "visitors") {
    const { visitors } = await getVisitors(1, 5_000);
    rows = [["Visitor", "First seen", "Last seen", "Device", "Browser", "OS", "City", "Country", "Source", "Campaign", "Visits", "Pages", "Searches", "Pay clicks"],
      ...visitors.map((v) => [v.id, new Date(v.first).toISOString(), new Date(v.last).toISOString(), v.device, v.browser, v.os, v.city, v.country, v.ref, v.utm, v.visits, v.counts.view ?? 0, v.counts.search ?? 0, v.counts.pay ?? 0])];
  } else {
    const { days } = await getOverview(toRange(params.get("days")));
    rows = [["Date", "Visitors", "Visits", "Page views", "Searches", "Pay clicks"], ...days.map((d) => [d.date, d.visitors, d.visits, d.views, d.searches, d.pay])];
  }
  return new Response(csv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="pahadi-${type}-${todayInIndia()}.csv"`, "Cache-Control": "no-store" },
  });
}
