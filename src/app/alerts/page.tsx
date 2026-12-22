import { AlertsView } from "@/components/alerts-view";
import { pageMeta } from "@/lib/seo";
import { T } from "@/components/language";

export const metadata = pageMeta("HRTC bus alerts, delays and lost items", "Bus delays, breakdowns, road blocks, landslides and lost items reported by HRTC travellers in Himachal.", "/alerts");

export default function AlertsPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 sm:px-6">
      <h1 className="mb-6 text-3xl font-extrabold sm:text-4xl"><T>Alerts</T></h1>
      <AlertsView />
    </div>
  );
}
