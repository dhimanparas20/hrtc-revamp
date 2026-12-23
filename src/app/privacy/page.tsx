import { pageMeta } from "@/lib/seo";
import { T } from "@/components/language";

export const metadata = pageMeta("Privacy", "What Pahadi Bus records, and what it never receives.", "/privacy");

const SECTIONS = [
  ["What we never receive", [
    "Passenger names, ages, genders, mobile numbers and emails you enter for a booking. They go straight from your browser to HRTC.",
    "Payment details. You pay on HRTC's website.",
  ]],
  ["What we pass on but do not keep", ["Ticket and mobile numbers you use to find a ticket. We send them to HRTC and show you the reply."]],
  ["What we record", [
    "Pages opened, routes searched, buses viewed and how far a booking got.",
    "Your IP address, and the approximate place it points to.",
    "Your device model, browser, operating system, screen size, language, time zone, connection type and the website that sent you here.",
    "A random ID stored in your browser, which links your visits. It is not linked to your name, ticket or mobile number.",
    "Only the site's admin can see this. It is deleted 90 days after your last visit. Daily totals, which contain no ID or IP address, are kept for 190 days.",
    "The home page shows how many people are online and how many visited today. These are numbers only.",
    "While you have a bus open to choose seats, you are counted on it. Others see only the number, and it is forgotten within a minute.",
    "Sharing a bus on WhatsApp opens WhatsApp with the route, time and fare. We count the click, not who you send it to.",
    "If an address misuses the site, we may limit it for up to a week. The limit is deleted when it ends.",
  ]],
  ["Reports you send", [
    "The type, route, time and description are public. They are deleted within 90 days.",
    "Contact details for lost and found are seen only by the site's admin and are deleted within 90 days.",
    "To limit spam we keep a shortened hash of your IP address, for up to a week.",
  ]],
  ["Feedback you send", ["Your name, message and optional email are seen only by the site's admin and are deleted within 90 days."]],
  ["Notifications", ["If you turn them on, we keep the delivery address your browser gives us and your language, and nothing else about you with it. Turning them off deletes it."]],
  ["Route maps", ["If you open a route map, your browser loads the map pictures from OpenStreetMap or EOX, so they receive your IP address. We send them nothing else about you."]],
  ["What stays in your browser", ["Your last three searches, theme, clock and language choice, and the bus and seat numbers you last sent to HRTC. The home page uses the searches as shortcuts, and you can clear them there."]],
  ["Your choices", [
    "If your browser sends the Global Privacy Control signal, we do not record your activity.",
    "Clearing this site's data in your browser removes the random ID.",
  ]],
] as const;

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl"><T>Privacy</T></h1>
      {SECTIONS.map(([title, points]) => (
        <section key={title} className="raised mt-6 rounded-2xl p-5">
          <h2 className="text-lg font-bold"><T>{title}</T></h2>
          <ul className="mt-3 grid list-disc gap-2 pl-5">{points.map((p) => <li key={p}><T>{p}</T></li>)}</ul>
        </section>
      ))}
    </div>
  );
}
