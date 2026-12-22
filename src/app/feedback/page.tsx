import { FeedbackForm } from "@/components/feedback-form";
import { pageMeta } from "@/lib/seo";
import { T } from "@/components/language";

export const metadata = pageMeta("Feedback and bug reports", "Report a bug or suggest an improvement to Pahadi Bus.", "/feedback");

export default function FeedbackPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 sm:px-6">
      <h1 className="text-3xl font-extrabold sm:text-4xl"><T>Send feedback</T></h1>
      <p className="mt-3 mb-6 text-lg"><T>Found a bug or have an idea for this website? Tell us here. We cannot help with payments, tickets or refunds, so contact HRTC for those.</T></p>
      <FeedbackForm />
    </div>
  );
}
