import { ROUTES, routeTitle } from "@/lib/routes";
import { absolute, FAQS } from "@/lib/seo";

export const dynamic = "force-static";

/** A plain summary for AI assistants, in the llms.txt format. */
export function GET() {
  const link = (name: string, path: string, about: string) => `- [${name}](${absolute(path)}): ${about}`;
  const text = [
    "# Pahadi Bus", "",
    "> Independent website for searching HRTC (Himachal Road Transport Corporation) buses in India: timings, fares, live seat maps, arrival weather and traveller alerts. Not affiliated with HRTC. HRTC takes payment and issues tickets.", "",
    "## Pages", "",
    link("Search", "/", "Search buses by stop and date"),
    link("Bus routes", "/buses", "Timetables for popular routes"),
    link("Find my ticket", "/ticket", "Find a ticket, check a payment or see whether a bus is running"),
    link("Cancel a ticket", "/cancel", "Start a cancellation, which is confirmed on HRTC"),
    link("Paid but no ticket", "/payment-help", "What to do when HRTC took the money but gave no ticket"),
    link("Alerts", "/alerts", "Delays, breakdowns, road blocks and lost items. Traveller reports are not verified unless marked"),
    link("Feedback", "/feedback", "Report a bug or suggest an improvement to this website"),
    link("Privacy", "/privacy", "What the site records"), "",
    "## Routes", "", ...ROUTES.map((r) => link(routeTitle(r), `/buses/${r.slug}`, "timings and fares for the next day")), "",
    "## Questions", "", ...FAQS.flatMap(([q, a]) => [`### ${q}`, "", a, ""]),
  ].join("\n");
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
