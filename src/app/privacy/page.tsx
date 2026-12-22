import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("Privacy", "What Pahadi Bus records, and what it never receives.", "/privacy");

const SECTIONS = [
  ["What we never receive", [
    "Passenger names, ages, genders, mobile numbers and emails you enter for a booking. They go straight from your browser to HRTC.",
    "Payment details. You pay on HRTC's website.",
  ]],
  ["What we pass on but do not keep", ["Ticket and mobile numbers you use to find a ticket. We send them to HRTC and show you the reply."]],
  ["What we record", [
    "Pages opened, routes searched, buses viewed and how far a booking got.",
    "Your type of device, browser, operating system, approximate city and the website that sent you here.",
    "A random ID stored in your browser, which links your visits. It does not contain your name or IP address.",
    "We keep activity linked to that ID for 90 days. Daily totals, which contain no ID, are kept for 190 days.",
  ]],
  ["Reports you send", [
    "The type, route, time and description are public. They are deleted within 90 days.",
    "Contact details for lost and found are seen only by the site's admin and are deleted within 90 days.",
    "To limit spam we keep a shortened hash of your IP address, for up to a week.",
  ]],
  ["Feedback you send", ["Your name, message and optional email are seen only by the site's admin and are deleted within 90 days."]],
  ["Your choices", [
    "If your browser sends the Global Privacy Control signal, we do not record your activity.",
    "Clearing this site's data in your browser removes the random ID.",
  ]],
] as const;

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Privacy</h1>
      {SECTIONS.map(([title, points]) => (
        <section key={title} className="raised mt-6 rounded-2xl p-5">
          <h2 className="text-lg font-bold">{title}</h2>
          <ul className="mt-3 grid list-disc gap-2 pl-5">{points.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
