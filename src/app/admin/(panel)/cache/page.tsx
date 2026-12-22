import type { Metadata } from "next";
import Link from "next/link";
import { clearCacheAction, clearKeyAction } from "@/app/admin/actions";
import { ActionButton } from "@/components/admin/forms";
import { bytes, duration, num, PageHead, Pager, Panel, percent, Stat, Tabs, toPage } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { GROUPS, isGroup, listCache, readCache, type Group } from "@/lib/admin/cache";
import { getToday } from "@/lib/analytics/read";

export const metadata: Metadata = { title: "Cache" };
const SIZE = 50;
const MAX_VALUE = 20_000;

export default async function CachePage({ searchParams }: PageProps<"/admin/cache">) {
  await requireAdmin();
  const params = await searchParams;
  const get = (name: string) => (typeof params[name] === "string" ? params[name] : "").slice(0, 200);
  const group = isGroup(get("group")) ? (get("group") as Group) : null;
  const q = get("q").trim();
  const page = toPage(params.page);
  const [items, today] = await Promise.all([listCache(), getToday()]);
  const shown = items.filter((i) => (!group || i.group === group) && (!q || `${i.key} ${i.label}`.toLowerCase().includes(q.toLowerCase())));
  const [hit = 0, stale = 0, miss = 0] = ["hit", "stale", "miss"].map((k) => today[`cache:${k}`] ?? 0);
  const link = (changes: Record<string, string>) => {
    const next = new URLSearchParams(Object.entries({ group: group ?? "", q, ...changes }).filter(([, v]) => v));
    return `/admin/cache${next.size ? `?${next}` : ""}`;
  };
  return (
    <>
      <PageHead title="Cache"><ActionButton action={clearCacheAction} confirm="Clear all of it?" danger>Clear everything</ActionButton></PageHead>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Keys" value={num(items.length)} />
        <Stat label="Size" value={bytes(items.reduce((sum, i) => sum + i.bytes, 0))} />
        <Stat label="Served from cache today" value={percent(hit + stale, hit + stale + miss)} note={`${num(hit + stale)} of ${num(hit + stale + miss)}`} />
        <Stat label="Loaded from source today" value={num(miss)} note="Plus background refreshes" />
      </div>
      <Panel title="Kinds of data" note="Clearing is safe: the next visitor loads a new copy. Other copies follow within about 5 minutes. Analytics and alerts are not touched." className="mt-5">
        <ul>
          {(Object.keys(GROUPS) as Group[]).map((id) => {
            const own = items.filter((i) => i.group === id);
            return (
              <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-2.5 first:border-0">
                <span><b>{GROUPS[id]}</b> <span className="text-sm text-muted">{num(own.length)} {own.length === 1 ? "key" : "keys"}, {bytes(own.reduce((s, i) => s + i.bytes, 0))}</span></span>
                <ActionButton action={clearCacheAction} values={{ group: id }}>Clear</ActionButton>
              </li>
            );
          })}
        </ul>
      </Panel>
      {get("key") && <Value name={get("key")} close={link({})} />}
      <section className="raised mt-5 rounded-2xl p-4 sm:p-5">
        <h2 className="font-bold">Keys</h2>
        <form className="mt-3 flex flex-wrap gap-2.5" action="/admin/cache">
          {group && <input type="hidden" name="group" value={group} />}
          <input type="search" name="q" defaultValue={q} aria-label="Search keys" placeholder="Stop, date or key" className="pressed h-11 min-w-0 flex-1 rounded-xl px-3.5 text-base" />
          <button type="submit" className="btn raised-sm text-sm">Search</button>
        </form>
        <div className="mt-3"><Tabs label="Kind" items={[{ href: link({ group: "" }), text: "All", on: !group }, ...(Object.keys(GROUPS) as Group[]).map((id) => ({ href: link({ group: id }), text: GROUPS[id], on: id === group }))]} /></div>
        {!shown.length ? <p className="mt-4 text-sm text-muted">No keys.</p> : (
          <ul className="mt-3">
            {shown.slice((page - 1) * SIZE, page * SIZE).map((i) => (
              <li key={i.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line py-2.5 text-sm first:border-0">
                <div className="min-w-0 flex-1 basis-60"><p className="font-bold wrap-anywhere">{GROUPS[i.group]}: {i.label}</p><p className="text-muted wrap-anywhere"><code>{i.key}</code></p><p className="text-muted">{bytes(i.bytes)}, removed in {duration(i.ttlMs)}</p></div>
                <div className="flex gap-2"><Link href={link({ key: i.key })} className="btn raised-sm px-3.5 text-sm">View</Link><ActionButton action={clearKeyAction} values={{ key: i.key }}>Clear</ActionButton></div>
              </li>
            ))}
          </ul>
        )}
        <Pager page={page} size={SIZE} total={shown.length} href={(p) => link({ page: String(p) })} />
      </section>
    </>
  );
}

async function Value({ name, close }: { name: string; close: string }) {
  const entry = await readCache(name);
  const left = entry ? entry.freshUntil - new Date().getTime() : 0;
  const json = entry ? JSON.stringify(entry.value, null, 2) : "";
  return (
    <section className="raised mt-5 rounded-2xl p-4 sm:p-5" aria-label="Cached value">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="min-w-0 font-bold wrap-anywhere">{name}</h2><Link href={close} className="btn raised-sm text-sm">Close</Link></div>
      {!entry ? <p className="mt-2 text-muted">This key has expired.</p> : (
        <>
          <p className="mt-1 text-sm text-muted">{left > 0 ? `Fresh for ${duration(left)}.` : "Out of date. The next request refreshes it."}{json.length > MAX_VALUE && " Showing the first part only."}</p>
          <pre className="pressed mt-3 max-h-96 overflow-auto rounded-xl p-4 text-xs" tabIndex={0}>{json.slice(0, MAX_VALUE)}</pre>
        </>
      )}
    </section>
  );
}
