import type { Metadata } from "next";

export const SITE_NAME = "Pahadi Bus";

/** SITE_URL wins, then the Vercel production domain. Canonical links and the sitemap use it. */
export const SITE_URL = (
  process.env.SITE_URL?.trim()
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
  || "https://bookhrtc.vercel.app"
).replace(/\/+$/, "");

export const absolute = (path: string) => `${SITE_URL}${path === "/" ? "" : path}`;

const SHARE_IMAGE = { url: absolute("/opengraph-image"), width: 1200, height: 630, alt: "Pahadi Bus: HRTC timings, fares and live seat maps" };

/** Title, description, canonical link and share tags for one public page. */
export function pageMeta(title: string, description: string, path: string, absoluteTitle = false): Metadata {
  const full = absoluteTitle ? title : `${title} | ${SITE_NAME}`;
  return {
    title: { absolute: full },
    description,
    alternates: { canonical: absolute(path) },
    openGraph: { title: full, description, url: absolute(path), siteName: SITE_NAME, locale: "en_IN", type: "website", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title: full, description, images: [SHARE_IMAGE] },
  };
}

export type Faq = readonly [question: string, answer: string];

/** Shown on the page and sent as structured data, so both always match. */
export const FAQS: Faq[] = [
  ["Is Pahadi Bus the official HRTC website?", "No. Pahadi Bus is an independent project and is not affiliated with HRTC. Timings, seats and fares come from HRTC, and HRTC takes the payment and issues the ticket."],
  ["How do I book an HRTC bus ticket online?", "Choose where you start, where you are going and the date. Pick a bus and a seat, add the passengers, check the summary and select Pay on HRTC. HRTC opens in a new tab for payment and gives you the ticket."],
  ["Can I choose my seat on an HRTC bus?", "Yes, on buses HRTC sells online. The seat map is read live from HRTC, so you see which seats are free before you pay."],
  ["How many passengers can one booking have?", "Up to six. A return trip is booked as two separate one-way bookings."],
  ["How do I find my HRTC ticket?", "Open Find my ticket, then enter your ticket number and the mobile number used for the booking. You can print the result or save it as a PDF."],
  ["How do I cancel an HRTC ticket?", "Open Cancel a ticket and enter your ticket and mobile numbers. HRTC opens in a new tab, where you choose the seats, check the refund and confirm."],
];

export const faqLd = (faqs: readonly Faq[]) => ({
  "@type": "FAQPage",
  mainEntity: faqs.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
});

export const breadcrumbLd = (items: [name: string, path: string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: absolute(path) })),
});
