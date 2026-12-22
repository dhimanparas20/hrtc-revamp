import type { Metadata } from "next";
import { CancelForm } from "@/components/cancel-form";

export const metadata: Metadata = { title: "Cancel a ticket", description: "Start an HRTC ticket cancellation." };

const STEPS = ["Enter your ticket and mobile numbers here.", "HRTC opens in a new tab and may send you a code.", "Choose the seats, check the refund and confirm on HRTC."];

export default function CancelPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Cancel a ticket</h1>
      <ol className="my-6 list-decimal space-y-1.5 pl-5 font-medium">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
      <CancelForm />
    </div>
  );
}
