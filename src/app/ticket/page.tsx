import Link from "next/link";
import { connection } from "next/server";
import { TicketTools } from "@/components/ticket-tools";
import { todayInIndia } from "@/lib/dates";
import { pageMeta } from "@/lib/seo";
import { T } from "@/components/language";

export const metadata = pageMeta("Find an HRTC ticket or check bus status", "Find an HRTC ticket with your ticket and mobile numbers, print it, check a payment or see whether a bus is running.", "/ticket");

export default async function TicketPage() {
  await connection();
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <h1 className="mb-6 text-3xl font-extrabold sm:text-4xl print:hidden"><T>Find my ticket</T></h1>
      <TicketTools today={todayInIndia()} />
      <p className="mt-6 text-center print:hidden"><Link href="/payment-help" className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4"><T>Paid but no ticket?</T></Link></p>
    </div>
  );
}
