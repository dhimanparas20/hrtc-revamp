import { connection } from "next/server";
import { CircleAlert, CircleCheck, CircleDashed, CircleX } from "lucide-react";
import { T } from "@/components/language";
import { Moment } from "@/components/times";
import { UptimeRefresh } from "@/components/uptime-refresh";
import { formatDate } from "@/lib/dates";
import { redisStatus } from "@/lib/redis";
import { pageMeta } from "@/lib/seo";
import { getUptime } from "@/lib/uptime/checks";
import { getDelivery, type Outcome } from "@/lib/uptime/github";
import { PART_NAMES, PARTS, STATE_NAMES, type DayTotals, type Part, type State } from "@/lib/uptime/types";

export const metadata = { ...pageMeta("Site status", "Whether Pahadi Bus, bus search and seat maps are working, with recent problems and releases.", "/uptime"), robots: { index: false } };

const ICONS = { up: [CircleCheck, "text-primary"], down: [CircleX, "text-accent"], changed: [CircleAlert, "text-accent"], skipped: [CircleDashed, "text-muted"] } as const;
const OUTCOMES: Record<Outcome, [State, string]> = { ok: ["up", "Passed"], failed: ["down", "Failed"], running: ["skipped", "Running"], other: ["skipped", "Stopped"] };

function Mark({ state, text }: { state: State; text: string }) {
  const [Icon, colour] = ICONS[state];
  return <span className="inline-flex items-center gap-2 font-bold"><Icon className={`size-5 shrink-0 ${colour}`} aria-hidden="true" /><T>{text}</T></span>;
}

function Bars({ days, part }: { days: DayTotals[]; part: Part }) {
  const up = days.reduce((n, d) => n + d.parts[part].up, 0);
  const all = up + days.reduce((n, d) => n + d.parts[part].bad, 0);
  return (
    <>
      <div className="mt-3 flex h-8 gap-0.5" aria-hidden="true">
        {days.map((d) => {
          const { up: good, bad } = d.parts[part];
          const colour = !(good + bad) ? "bg-line" : !bad ? "bg-primary" : bad / (good + bad) < 0.1 ? "bg-primary/50" : "bg-accent";
          return <span key={d.date} title={`${formatDate(d.date)}: ${good + bad ? `${good} of ${good + bad} checks passed` : "no checks"}`} className={`min-w-0 flex-1 rounded-sm ${colour}`} />;
        })}
      </div>
      <p className="mt-2 text-sm text-muted">{all ? <T>{`${Number(((up / all) * 100).toFixed(1))}% of ${all} checks passed in 30 days`}</T> : <T>No checks yet.</T>}</p>
    </>
  );
}

export default async function UptimePage() {
  await connection();
  const [report, delivery, storage] = await Promise.all([getUptime(), getDelivery(), redisStatus()]);
  const latest = report?.checks[0];
  const bad = latest ? PARTS.filter((p) => latest[p] === "down" || latest[p] === "changed") : [];
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">
      <UptimeRefresh running={[delivery?.deploy, ...(delivery?.tests ?? [])].some((r) => r?.outcome === "running")} />
      <h1 className="text-3xl font-extrabold sm:text-4xl"><T>Site status</T></h1>
      <section className="raised mt-6 rounded-2xl p-5" aria-live="polite">
        <p className="text-xl"><Mark state={bad.length ? "down" : latest ? "up" : "skipped"} text={bad.length ? "Some parts are not working" : latest ? "Everything is working" : "No checks yet."} /></p>
        {latest && <p className="mt-1 text-sm text-muted"><T>Last checked</T> <Moment t={latest.t} /></p>}
      </section>

      <section className="mt-5 grid gap-4">
        <div className="raised flex flex-wrap items-center justify-between gap-2 rounded-2xl p-5"><h2 className="font-bold"><T>Pahadi Bus website</T></h2><Mark state="up" text="Working" /></div>
        {PARTS.map((part) => (
          <div key={part} className="raised rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold"><T>{PART_NAMES[part]}</T></h2>{latest && <Mark state={latest[part]} text={STATE_NAMES[latest[part]]} />}</div>
            {report && <Bars days={report.days} part={part} />}
          </div>
        ))}
        <div className="raised flex flex-wrap items-center justify-between gap-2 rounded-2xl p-5"><h2 className="font-bold"><T>Alerts and visitor counts</T></h2><Mark state={storage === "redis" ? "up" : "down"} text={storage === "redis" ? "Working" : "Not working"} /></div>
      </section>

      <section className="raised mt-5 rounded-2xl p-5">
        <h2 className="text-lg font-bold"><T>Recent problems</T></h2>
        {!report?.changes.length ? <p className="mt-2 text-muted"><T>No problems recorded.</T></p> : (
          <ul className="mt-2">
            {report.changes.map((c, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line py-3 first:border-0">
                <span><b><T>{PART_NAMES[c.part]}</T></b> <span className="text-sm text-muted"><Moment t={c.t} /></span></span><Mark state={c.to} text={c.to === "up" ? "Working again" : STATE_NAMES[c.to]} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {report && report.checks.length > 0 && (
        <details className="raised mt-5 rounded-2xl p-5">
          <summary className="min-h-11 cursor-pointer font-bold text-primary"><T>Latest checks</T></summary>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-muted"><th className="py-2 pr-3 font-semibold"><T>Time</T></th>{PARTS.map((p) => <th key={p} className="py-2 pr-3 font-semibold"><T>{PART_NAMES[p]}</T></th>)}<th className="py-2 font-semibold"><T>Reply time</T></th></tr></thead>
              <tbody>{report.checks.map((c) => <tr key={c.t} className="border-t border-line"><td className="py-2 pr-3 whitespace-nowrap"><Moment t={c.t} /></td>{PARTS.map((p) => <td key={p} className="py-2 pr-3"><T>{STATE_NAMES[c[p]]}</T></td>)}<td className="py-2 whitespace-nowrap tabular-nums">{c.ms} ms</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      )}

      <section className="raised mt-5 rounded-2xl p-5">
        <h2 className="text-lg font-bold"><T>Releases</T></h2>
        {!delivery ? <p className="mt-2 text-muted"><T>Release details are not available.</T></p> : (
          <ul className="mt-2">
            {delivery.deploy && <li className="flex flex-wrap items-center justify-between gap-2 py-3"><span><b><T>Latest release</T></b> <span className="text-sm text-muted"><Moment t={delivery.deploy.t} /></span></span><Mark state={OUTCOMES[delivery.deploy.outcome][0]} text={delivery.deploy.outcome === "ok" ? "Live" : OUTCOMES[delivery.deploy.outcome][1]} /></li>}
            {delivery.tests.map((r) => (
              <li key={r.t} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3">
                <span><T>Tests</T> <span className="text-sm text-muted"><Moment t={r.t} /></span></span><Mark state={OUTCOMES[r.outcome][0]} text={OUTCOMES[r.outcome][1]} />
              </li>
            ))}
            {!delivery.tests.length && <li className="border-t border-line py-3 text-muted"><T>No test runs yet.</T></li>}
            <li className="border-t border-line py-3"><T>{delivery.outside.ok + delivery.outside.failed > 0 ? `Checks from outside: ${delivery.outside.ok} passed, ${delivery.outside.failed} failed` : "No checks from outside yet."}</T></li>
          </ul>
        )}
      </section>
    </div>
  );
}
