import type { Metadata } from "next";
import { num, PageHead, Panel, percent, Tabs } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { FUNNEL } from "@/lib/analytics/events";
import { getFlows, type FlowRow } from "@/lib/analytics/funnels";
import { RANGES, toRange } from "@/lib/analytics/read";

export const metadata: Metadata = { title: "Funnel" };

const STEPS = FUNNEL.map(([, label]) => label);

export default async function FunnelPage({ searchParams }: PageProps<"/admin/funnel">) {
  await requireAdmin();
  const range = toRange((await searchParams).days);
  const flows = await getFlows(range);
  const capital = (rows: FlowRow[]) => rows.map((r) => ({ ...r, label: r.label[0]!.toUpperCase() + r.label.slice(1) }));
  return (
    <>
      <PageHead title="Funnel"><Tabs label="Period" items={RANGES.map((r) => ({ href: `/admin/funnel?days=${r}`, text: r === 1 ? "Today" : `${r} days`, on: r === range }))} /></PageHead>
      <p className="mb-4 text-muted">Visits that reached each step, and the share of the step before. The biggest drop in each row is marked. Counting started when this page was added. HRTC does not tell us who paid.</p>
      <div className="grid gap-5">
        <Panel title="By device"><Table rows={capital(flows.device)} steps={STEPS} first="Device" /></Panel>
        <Panel title="By browser" note="Instagram and Facebook are the browsers inside those apps"><Table rows={flows.browser} steps={STEPS} first="Browser" /></Panel>
        <Panel title="By route" note="Top 20 routes, starting at the search"><Table rows={flows.route} steps={STEPS.slice(1)} first="Route" /></Panel>
      </div>
    </>
  );
}

function Table({ rows, steps, first }: { rows: FlowRow[]; steps: string[]; first: string }) {
  if (!rows.length) return <p className="text-sm text-muted">Nothing recorded yet.</p>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${first} steps`}>
      <table className="w-full min-w-3xl text-sm">
        <thead><tr className="text-muted"><th scope="col" className="py-2 pr-3 text-left font-semibold">{first}</th>{steps.map((s) => <th key={s} scope="col" className="px-2 py-2 text-right font-semibold">{s}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-line">
              <th scope="row" className="py-2.5 pr-3 text-left font-semibold">{r.label}</th>
              {r.steps.map((n, i) => (
                <td key={i} className="px-2 py-2.5 text-right tabular-nums">
                  <b>{num(n)}</b>
                  {i > 0 && <span className={`block text-xs ${r.worst === i ? "font-bold text-accent" : "text-muted"}`}>{percent(n, r.steps[i - 1]!)}{r.worst === i && ", biggest drop"}</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
