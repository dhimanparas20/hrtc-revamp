import { CancelForm } from "@/components/cancel-form";
import { pageMeta } from "@/lib/seo";
import { T } from "@/components/language";

export const metadata = pageMeta("Cancel an HRTC ticket", "Start an HRTC bus ticket cancellation. Enter your ticket and mobile numbers, then confirm the seats and refund on HRTC.", "/cancel");

const STEPS = ["Enter your ticket and mobile numbers here.", "HRTC opens in a new tab and may send you a code.", "Choose the seats, check the refund and confirm on HRTC."];

export default function CancelPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl"><T>Cancel a ticket</T></h1>
      <ol className="my-6 list-decimal space-y-1.5 pl-5 font-medium">{STEPS.map((s) => <li key={s}><T>{s}</T></li>)}</ol>
      <CancelForm />
    </div>
  );
}
