import type { Metadata } from "next";
import { Suspense } from "react";
import { endSessionsAction, resetAnalyticsAction } from "@/app/admin/actions";
import { ActionButton, TypedConfirm } from "@/components/admin/forms";
import { bytes, duration, num, PageHead, Panel } from "@/components/admin/ui";
import { Moment } from "@/components/times";
import { DetailList } from "@/components/ticket-card";
import { countSessions, requireAdmin } from "@/lib/admin/auth";
import { checkHrtc, redisInfo } from "@/lib/admin/health";
import { getAudit, getErrors, getToday } from "@/lib/analytics/read";

export const metadata: Metadata = { title: "System" };

export default async function SystemPage() {
  await requireAdmin();
  const [redis, errors, log, today, sessions] = await Promise.all([redisInfo(), getErrors(), getAudit(), getToday(), countSessions()]);
  const failures = Object.entries(today).filter(([k]) => k.startsWith("error:"));
  const requests = Object.entries(today).filter(([k]) => k.startsWith("api:"));
  const full = redis.maxMemory ? redis.usedMemory / redis.maxMemory : 0;
  return (
    <>
      <PageHead title="System" />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Redis" note="Holds the cache, analytics, alerts, sessions and logs">
          {full > 0.8 && <p className="pressed mb-3 rounded-xl p-3 text-sm font-bold text-accent">Redis is {Math.round(full * 100)}% full. When it fills up it may drop analytics.</p>}
          <DetailList details={[
            ["Response time", `${redis.latencyMs} ms`], ["Version", redis.version], ["Memory", `${bytes(redis.usedMemory)}${redis.maxMemory ? ` of ${bytes(redis.maxMemory)}` : ""}`],
            ["Keys", num(redis.keys)], ["Running for", duration(redis.uptimeS * 1000)], ["Saved to disk", redis.persistent ? "Yes" : "No"], ["When full", redis.policy], ["Encrypted connection", redis.tls ? "Yes" : "No"],
          ]} />
        </Panel>
        <div className="grid gap-5">
          <Panel title="HRTC website"><Suspense fallback={<p className="text-sm text-muted" role="status">Checking HRTC</p>}><HrtcStatus /></Suspense></Panel>
          <Panel title="App">
            <DetailList details={[
              ["Runs on", process.env.VERCEL ? `Vercel (${process.env.VERCEL_ENV ?? "unknown"})` : "Own server"], ["Commit", process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "Not known"], ["Node.js", process.version], ["Admin sessions", num(sessions)],
            ]} />
            <div className="mt-3"><ActionButton action={endSessionsAction} confirm="Sign out everywhere?" danger>Sign out every session</ActionButton></div>
          </Panel>
        </div>
        <Panel title="Requests today" note="Requests that reached the server. Vercel answers some by itself."><Counts items={requests} /></Panel>
        <Panel title="Errors today"><Counts items={failures} /></Panel>
        <Panel title="Latest errors">
          {!errors.length ? <p className="text-sm text-muted">No errors recorded.</p> : <ul className="max-h-96 overflow-y-auto text-sm">{errors.map((e, i) => <li key={i} className="border-t border-line py-2 first:border-0"><span className="text-muted"><Moment t={e.t} /></span> <b>{e.area}</b> {e.message}</li>)}</ul>}
        </Panel>
        <Panel title="Admin log" note="Sign-ins and changes made in this panel">
          {!log.length ? <p className="text-sm text-muted">Nothing yet.</p> : <ul className="max-h-96 overflow-y-auto text-sm">{log.map((e, i) => <li key={i} className="border-t border-line py-2 wrap-anywhere first:border-0"><span className="text-muted"><Moment t={e.t} /></span> <b>{e.action}</b> {e.detail}</li>)}</ul>}
        </Panel>
        <Panel title="Reset analytics" note="Deletes every visitor, total and activity record for good. Alerts, the cache and this log stay."><TypedConfirm action={resetAnalyticsAction} word="RESET" label="Delete all analytics" /></Panel>
      </div>
    </>
  );
}

const NAMES: Record<string, string> = {
  search: "Stops, buses and seats", weather: "Weather", lookup: "Tickets and bus status", alerts: "Alerts", vote: "Votes on reports", report: "Reports and replies", feedback: "Feedback", push: "Notification sign-ups",
  timeout: "HRTC timed out", unavailable: "HRTC unavailable", changed: "HRTC page not recognised", unsupported: "Bus not supported", rate_limited: "Rate limited", blocked: "Blocked address", stats: "Visitor counts and status", viewing: "People viewing a bus", map: "Route maps and other days", internal: "App error",
};

function Counts({ items }: { items: [string, number][] }) {
  if (!items.length) return <p className="text-sm text-muted">None.</p>;
  return <ul className="text-sm">{items.sort((a, b) => b[1] - a[1]).map(([k, n]) => <li key={k} className="flex justify-between border-t border-line py-2 first:border-0"><span>{NAMES[k.split(":")[1]!] ?? k}</span><b className="tabular-nums">{num(n)}</b></li>)}</ul>;
}

async function HrtcStatus() {
  const { ok, ms } = await checkHrtc();
  return <p className="font-bold"><span aria-hidden="true">{ok ? "✅" : "⛔"}</span> {ok ? `Working, replied in ${num(ms)} ms` : "Not responding"}</p>;
}
