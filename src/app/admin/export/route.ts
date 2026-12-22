import { isAdmin } from "@/lib/admin/auth";
import { getOverview, getVisitors, toRange } from "@/lib/analytics/read";
import { getSearchReport } from "@/lib/analytics/searches";
import { todayInIndia } from "@/lib/dates";

/** Quotes every cell. A leading apostrophe stops spreadsheets from running a cell as a formula. */
function csv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => `"${String(v).replace(/^([=+\-@\t\r])/, "'$1").replaceAll('"', '""')}"`;
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("Sign in first.", { status: 401 });
  const params = new URL(req.url).searchParams;
  const type = ["visitors", "routes"].find((t) => t === params.get("type")) ?? "daily";
  let rows: (string | number)[][];
  if (type === "visitors") {
    const { visitors } = await getVisitors(1, 5_000);
    rows = [["Visitor", "First seen", "Last seen", "IP", "Device", "Model", "Browser", "Browser version", "OS", "OS version", "Screen", "Language", "Time zone", "City", "Region", "Country", "Source", "Campaign", "Visits", "Pages", "Searches", "Pay clicks"],
      ...visitors.map((v) => [v.id, new Date(v.first).toISOString(), new Date(v.last).toISOString(), v.ip, v.device, v.model, v.browser, v.browserVersion, v.os, v.osVersion, v.screen, v.lang, v.tz, v.city, v.region, v.country, v.ref, v.utm, v.visits, v.counts.view ?? 0, v.counts.search ?? 0, v.counts.pay ?? 0])];
  } else if (type === "routes") {
    const { routes } = await getSearchReport(toRange(params.get("days")));
    rows = [["Route", "Searches", "Previous period", "People", "No buses", "Seats opened", "Pay clicks"], ...routes.sort((a, b) => b.searches - a.searches).map((r) => [r.route, r.searches, r.before, r.people, r.empty, r.seats, r.pay])];
  } else {
    const { days } = await getOverview(toRange(params.get("days")));
    rows = [["Date", "Visitors", "Visits", "Page views", "Searches", "Pay clicks"], ...days.map((d) => [d.date, d.visitors, d.visits, d.views, d.searches, d.pay])];
  }
  return new Response(csv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="pahadi-${type}-${todayInIndia()}.csv"`, "Cache-Control": "no-store" },
  });
}
