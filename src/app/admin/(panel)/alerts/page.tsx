import type { Metadata } from "next";
import { createUpdateAction, moderateAction, reportModeAction, updateAction } from "@/app/admin/actions";
import { ActionButton, UpdateForm } from "@/components/admin/forms";
import { PageHead, Pager, Panel, Tabs, toPage } from "@/components/admin/ui";
import { ReportCard, UpdateCard } from "@/components/alert-cards";
import { Moment } from "@/components/times";
import { requireAdmin } from "@/lib/admin/auth";
import { countPending, getReportMode, listReports, listUpdates, type AdminReport } from "@/lib/alerts/store";
import { countSubscribers } from "@/lib/push/store";

export const metadata: Metadata = { title: "Alerts" };
const SIZE = 20;
const VIEWS = ["mine", "pending", "live", "ended"] as const;

export default async function AlertsAdminPage({ searchParams }: PageProps<"/admin/alerts">) {
  await requireAdmin();
  const { view: raw, page: rawPage } = await searchParams;
  const view = VIEWS.find((v) => v === raw) ?? "mine";
  const page = toPage(rawPage);
  const pending = await countPending();
  const names = { mine: "My alerts", pending: `To review (${pending})`, live: "Live reports", ended: "Ended reports" };
  return (
    <>
      <PageHead title="Alerts"><Tabs label="Show" items={VIEWS.map((v) => ({ href: `/admin/alerts?view=${v}`, text: names[v], on: v === view }))} /></PageHead>
      {view === "mine" ? <MyAlerts /> : <Reports view={view} page={page} />}
    </>
  );
}

async function MyAlerts() {
  const [updates, subscribers] = await Promise.all([listUpdates(), countSubscribers()]);
  // Rendered per request, so the time is this request's.
  const now = new Date().getTime();
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Panel title="Post an alert"><UpdateForm action={createUpdateAction} subscribers={subscribers} /></Panel>
      <Panel title="Posted">
        {!updates.length ? <p className="text-sm text-muted">You have not posted any alerts.</p> : (
          <ul className="grid gap-5">
            {updates.map((u) => {
              const live = u.expires === null || u.expires > now;
              return (
                <li key={u.id}>
                  <UpdateCard update={u} />
                  <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-sm">
                    <span className="font-semibold">{!live ? "Ended" : u.expires === null ? "Live until you end it" : <>Live until <Moment t={u.expires} /></>}</span>
                    {live && <ActionButton action={updateAction} values={{ id: u.id, action: "end" }}>End now</ActionButton>}
                    <ActionButton action={updateAction} values={{ id: u.id, action: "delete" }} confirm="Delete for good?" danger>Delete</ActionButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

async function Reports({ view, page }: { view: "pending" | "live" | "ended"; page: number }) {
  const [{ reports, total }, mode] = await Promise.all([listReports(view, page, SIZE), getReportMode()]);
  return (
    <>
      <Panel title="Who can report" note="Bad behaviour and Other always wait for your review." className="mb-5">
        <div className="flex flex-wrap gap-2.5">
          {([["open", "Reports go live"], ["review", "Review every report"], ["off", "Turn reporting off"]] as const).map(([id, label]) =>
            id === mode ? <span key={id} className="btn pressed text-sm text-primary">{label} (now)</span> : <ActionButton key={id} action={reportModeAction} values={{ mode: id }}>{label}</ActionButton>)}
        </div>
      </Panel>
      {!reports.length ? <p className="raised rounded-2xl p-6">{view === "pending" ? "Nothing to review." : "No reports here."}</p> : (
        <ul className="grid items-start gap-5 lg:grid-cols-2">{reports.map((r) => <li key={r.id}><AdminReportCard report={r} /></li>)}</ul>
      )}
      <Pager page={page} size={SIZE} total={total} href={(p) => `/admin/alerts?view=${view}&page=${p}`} />
    </>
  );
}

function AdminReportCard({ report: r }: { report: AdminReport }) {
  const button = (action: string, label: string, extra: { confirm?: string; danger?: boolean; primary?: boolean } = {}) =>
    <ActionButton action={moderateAction} values={{ id: r.id, action }} {...extra}>{label}</ActionButton>;
  const { contact, replies, flags, status, ...shown } = r;
  return (
    <div className="pressed rounded-2xl p-3">
      <ReportCard report={shown} compact />
      <div className="px-1 pt-3 text-sm">
        <p>{r.confirms} saw it too, {flags} marked it as wrong.{status === "live" && <> Live until <Moment t={r.expires} />.</>}</p>
        {contact && <p className="mt-1">Reporter&apos;s contact (private): <b className="wrap-anywhere">{contact}</b></p>}
        {replies.length > 0 && (
          <div className="mt-2"><p className="font-bold">Private replies</p>
            <ul>{replies.map((reply, i) => <li key={i} className="border-t border-line py-2"><Moment t={reply.t} />, <b className="wrap-anywhere">{reply.contact}</b><p className="wrap-anywhere">{reply.message}</p></li>)}</ul>
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2.5">
          {status !== "live" && button("publish", "Publish", { primary: true })}
          {!r.verified && button("verify", status === "live" ? "Mark as checked" : "Publish as checked")}
          {status !== "ended" && button("end", status === "live" ? "Take down" : "Reject")}
          {button("delete", "Delete", { confirm: "Delete for good?", danger: true })}
        </div>
      </div>
    </div>
  );
}
