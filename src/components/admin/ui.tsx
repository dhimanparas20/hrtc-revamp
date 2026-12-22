import Link from "next/link";
import { EVENTS, type Activity } from "@/lib/analytics/events";
import type { Ranked } from "@/lib/analytics/read";
import { formatDate } from "@/lib/dates";
import { Moment } from "../times";

export const num = (n: number) => n.toLocaleString("en-IN");
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
export const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "0%");
export const bytes = (n: number) => (n < 1024 ? `${n} B` : n < 1_048_576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1_048_576).toFixed(1)} MB`);
export function duration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  if (s < 172_800) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86_400)} days`;
}
const regions = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => (/^[A-Z]{2}$/.test(code) ? regions.of(code) ?? code : code);
export const shortId = (id: string) => id.slice(0, 8);

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1><div className="flex max-w-full min-w-0 flex-wrap items-center gap-2.5">{children}</div></div>;
}

export function Panel({ title, note, children, className = "" }: { title: string; note?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`raised min-w-0 rounded-2xl p-4 sm:p-5 ${className}`}>
      <h2 className="font-bold">{title}</h2>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Tabs({ label, items }: { label: string; items: { href: string; text: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="pressed flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1.5 [scrollbar-width:none]">
      {items.map((i) => <Link key={i.href} href={i.href} aria-current={i.on ? "page" : undefined} className={`btn shrink-0 px-3.5 text-sm ${i.on ? "btn-primary" : ""}`}>{i.text}</Link>)}
    </nav>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="raised min-w-0 rounded-2xl p-4">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold sm:text-3xl">{value}</p>
      {note && <p className="mt-0.5 text-sm text-muted">{note}</p>}
    </div>
  );
}

const Nothing = () => <p className="text-sm text-muted">Nothing recorded yet.</p>;

function ceiling(max: number): number {
  if (max <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((m) => m * power).find((v) => v >= max)!;
}

/** One series of columns. Hover shows the value, and a table holds every number. */
export function Columns({ data, unit }: { data: { label: string; value: number }[]; unit: string }) {
  const top = ceiling(Math.max(...data.map((d) => d.value)));
  const last = data.length - 1;
  const ticks = last < 1 ? [0] : [0, Math.floor(last / 2), last];
  return (
    <>
      <div className="flex gap-2">
        <div className="flex h-40 flex-col justify-between text-right text-xs text-muted tabular-nums" aria-hidden="true"><span className="-translate-y-1/2">{num(top)}</span><span>{num(top / 2)}</span><span className="translate-y-1/2">0</span></div>
        <div className="relative h-40 min-w-0 flex-1 border-b border-line" aria-hidden="true">
          <div className="absolute inset-x-0 top-0 border-t border-line" /><div className="absolute inset-x-0 top-1/2 border-t border-line" />
          <div className="absolute inset-0 flex">
            {data.map((d, i) => (
              <div key={d.label} className="group relative flex h-full min-w-0 flex-1 items-end justify-center px-px hover:bg-primary/10">
                <div className="w-full max-w-6 rounded-t bg-primary" style={{ height: `${(d.value / top) * 100}%` }} />
                <div className={`glass pointer-events-none absolute top-1 z-10 hidden rounded-lg px-2.5 py-1.5 text-xs whitespace-nowrap group-hover:block ${i < data.length / 3 ? "left-0" : i > (data.length * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2"}`}><b className="text-sm">{num(d.value)}</b> {unit}<br />{d.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-1.5 flex justify-between pl-8 text-xs text-muted" aria-hidden="true">{ticks.map((i) => <span key={i}>{data[i]!.label}</span>)}</div>
      <details className="mt-3 text-sm"><summary className="inline-flex min-h-11 items-center font-bold text-primary">Show as table</summary>
        <div className="max-h-64 overflow-y-auto"><table className="w-full"><tbody>{data.map((d) => <tr key={d.label} className="border-t border-line"><th scope="row" className="py-1.5 text-left font-medium">{d.label}</th><td className="text-right font-bold tabular-nums">{num(d.value)}</td></tr>)}</tbody></table></div>
      </details>
    </>
  );
}

/** Ranked bars with every value written out. `against` sets the full width. */
export function Bars({ items, against, note }: { items: Ranked[]; against?: number; note?: (item: Ranked, i: number) => string }) {
  if (!items.some((i) => i.count)) return <Nothing />;
  const top = against ?? Math.max(...items.map((i) => i.count));
  return (
    <ol className="grid gap-3">
      {items.map((item, i) => (
        <li key={item.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 font-semibold wrap-anywhere">{item.label}</span><span className="shrink-0 tabular-nums"><b>{num(item.count)}</b>{note && <span className="text-muted"> {note(item, i)}</span>}</span></div>
          <div className="mt-1 h-2 overflow-hidden rounded bg-primary/12"><div className="h-full rounded bg-primary" style={{ width: `${Math.min(100, (item.count / top) * 100)}%` }} /></div>
        </li>
      ))}
    </ol>
  );
}

const OUTCOMES: Record<NonNullable<Activity["outcome"]>, string> = {
  ok: "", empty: "no buses", error: "failed", found: "found", rejected: "refused by HRTC", unreadable: "could not be read",
  sent: "opened", blocked: "blocked by the browser", closed: "closed early", timeout: "timed out",
};

export function ActivityList({ items, showVisitor = true }: { items: Activity[]; showVisitor?: boolean }) {
  if (!items.length) return <Nothing />;
  return (
    <ul>
      {items.map((a, i) => (
        <li key={`${a.t}-${i}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-t border-line py-2.5 text-sm first:border-0">
          <span className="w-28 shrink-0 text-muted tabular-nums"><Moment t={a.t} /></span>
          <span className="min-w-0 flex-1 basis-52 wrap-anywhere">
            <b>{EVENTS[a.e] ?? a.e}</b>{" "}
            {[a.path, a.route, a.date && `for ${formatDate(a.date)}`, a.bus, a.n !== undefined && (a.e === "search" ? `${a.n} buses` : `${a.n} ${a.n === 1 ? "seat" : "seats"}`), a.outcome && a.e !== "report" && a.e !== "feedback" && OUTCOMES[a.outcome]].filter(Boolean).join(", ")}
          </span>
          {a.ip && <span className="text-muted wrap-anywhere">{a.ip}</span>}
          {showVisitor && <Link href={`/admin/visitors/${a.v}`} className="font-semibold text-primary underline underline-offset-4">{shortId(a.v)}</Link>}
        </li>
      ))}
    </ul>
  );
}

export function Pager({ page, size, total, href }: { page: number; size: number; total: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages === 1) return null;
  return (
    <nav aria-label="Pages" className="mt-5 flex items-center justify-between gap-3">
      {page > 1 ? <Link href={href(page - 1)} className="btn raised-sm text-sm">Previous</Link> : <span />}
      <span className="text-sm text-muted">Page {page} of {pages}</span>
      {page < pages ? <Link href={href(page + 1)} className="btn raised-sm text-sm">Next</Link> : <span />}
    </nav>
  );
}
export const toPage = (v: unknown) => Math.min(10_000, Math.max(1, Math.floor(Number(v)) || 1));
