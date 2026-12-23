import Link from "next/link";
import { ExternalLink, Mail, Phone } from "lucide-react";
import { T } from "@/components/language";
import { HRTC_BASE } from "@/lib/hrtc/urls";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("Paid but no HRTC ticket? What to do", "Money taken but no HRTC bus ticket: check the ticket and payment first, then what to email HRTC, how long a refund takes and which numbers to call.", "/payment-help");

const STEPS = [
  ["Do not pay again yet", "A second booking takes a second seat and a second payment."],
  ["Look for your ticket", "Check your SMS and email. Then use Find my ticket with the ticket number and your mobile number."],
  ["Check the payment with HRTC", "The Payment tab on the ticket page opens HRTC's own payment check."],
  ["Email HRTC if there is no ticket", "HRTC handles every refund. Pahadi Bus never receives your money, so we cannot return it."],
] as const;

const DETAILS = ["Card or account holder's name", "Amount and date of the payment", "Transaction or reference number", "Your mobile number, route and travel date"] as const;

const MAIL = `mailto:hrtchq@gmail.com?${new URLSearchParams({
  subject: "Amount debited but e-Ticket not received",
  body: "Dear HRTC team,\n\nMoney was taken for an online booking but I did not get the e-Ticket. Please refund it or send the ticket.\n\nCard or account holder's name: \nAmount: \nDate of payment: \nTransaction or reference number: \nRoute and travel date: \nMobile number used for booking: \n\nThank you",
}).toString().replaceAll("+", "%20")}`;

export default function PaymentHelpPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl"><T>Paid but no ticket?</T></h1>
      <ol className="mt-6 grid gap-4">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="raised flex gap-4 rounded-2xl p-5">
            <span className="pressed grid size-11 shrink-0 place-items-center rounded-full font-display text-lg font-bold text-primary" aria-hidden="true">{i + 1}</span>
            <div className="min-w-0">
              <h2 className="text-lg font-bold"><T>{title}</T></h2>
              <p className="mt-1 text-muted"><T>{text}</T></p>
              {i === 1 && <Link href="/ticket" className="btn raised-sm mt-3"><T>Find my ticket</T></Link>}
            </div>
          </li>
        ))}
      </ol>
      <section className="raised mt-5 rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Mail className="size-5 text-primary" aria-hidden="true" /><T>What to send HRTC</T></h2>
        <ul className="mt-3 grid list-disc gap-1.5 pl-5">{DETAILS.map((d) => <li key={d}><T>{d}</T></li>)}</ul>
        <p className="mt-3 text-sm font-bold text-accent"><T>Never send a card number, PIN, CVV or one-time code to anyone.</T></p>
        <a href={MAIL} className="btn btn-primary mt-4"><T>Write to hrtchq@gmail.com</T></a>
      </section>
      <section className="raised mt-5 rounded-2xl p-5">
        <h2 className="text-lg font-bold"><T>How long it takes</T></h2>
        <p className="mt-2"><T>{"HRTC's terms say refunds are handled within 7 to 10 days of your email, and the bank then takes at least 3 to 4 days."}</T></p>
        <a href={`${HRTC_BASE}/home/terms.do`} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-primary underline underline-offset-4"><T>{"Read HRTC's terms"}</T><ExternalLink className="size-4" aria-hidden="true" /></a>
      </section>
      <section className="raised mt-5 rounded-2xl p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Phone className="size-5 text-primary" aria-hidden="true" /><T>HRTC helpline</T></h2>
        <ul className="mt-2">
          <li><a href="tel:1100" className="inline-flex min-h-11 items-center gap-2 font-bold text-primary underline underline-offset-4">1100</a> <T>from inside Himachal</T></li>
          <li><a href="tel:18001808185" className="inline-flex min-h-11 items-center gap-2 font-bold text-primary underline underline-offset-4">1800 180 8185</a> <T>from outside Himachal</T></li>
        </ul>
      </section>
    </div>
  );
}
