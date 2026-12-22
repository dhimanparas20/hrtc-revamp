import type { Metadata } from "next";
import { connection } from "next/server";
import { TicketTools } from "@/components/ticket-tools";
import { todayInIndia } from "@/lib/dates";

export const metadata: Metadata = { title: "Find my ticket", description: "Find an HRTC ticket, check a payment or see whether a bus is running." };

export default async function TicketPage() {
  await connection();
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <h1 className="mb-6 text-3xl font-extrabold sm:text-4xl print:hidden">Find my ticket</h1>
      <TicketTools today={todayInIndia()} />
    </div>
  );
}
