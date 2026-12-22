import type { Metadata } from "next";
import { feedbackAction } from "@/app/admin/actions";
import { ActionButton } from "@/components/admin/forms";
import { PageHead, Pager, Tabs, toPage } from "@/components/admin/ui";
import { Moment } from "@/components/times";
import { requireAdmin } from "@/lib/admin/auth";
import { countNewFeedback, listFeedback } from "@/lib/feedback/store";
import { KINDS } from "@/lib/feedback/types";

export const metadata: Metadata = { title: "Feedback" };
const SIZE = 20;

export default async function FeedbackAdminPage({ searchParams }: PageProps<"/admin/feedback">) {
  await requireAdmin();
  const params = await searchParams;
  const view = params.view === "done" ? "done" : "new";
  const page = toPage(params.page);
  const [{ items, total }, fresh] = await Promise.all([listFeedback(view, page, SIZE), countNewFeedback()]);
  return (
    <>
      <PageHead title="Feedback"><Tabs label="Show" items={[{ href: "/admin/feedback", text: `New (${fresh})`, on: view === "new" }, { href: "/admin/feedback?view=done", text: "Done", on: view === "done" }]} /></PageHead>
      {!items.length ? <p className="raised rounded-2xl p-6">{view === "new" ? "No new feedback." : "Nothing marked as done."}</p> : (
        <ul className="grid items-start gap-5 lg:grid-cols-2">
          {items.map((f) => (
            <li key={f.id} className="raised min-w-0 rounded-2xl p-4 sm:p-5">
              <p className="flex flex-wrap items-baseline justify-between gap-2"><span className="font-bold"><span aria-hidden="true">{KINDS[f.kind].emoji}</span> {KINDS[f.kind].short}</span><span className="text-sm text-muted"><Moment t={f.t} /></span></p>
              <p className="mt-1 text-sm font-semibold wrap-anywhere">{f.name}{f.email && <>, <a href={`mailto:${encodeURI(f.email)}`} className="text-primary underline underline-offset-4">{f.email}</a></>}</p>
              <p className="mt-3 max-h-80 overflow-y-auto wrap-anywhere whitespace-pre-wrap">{f.text}</p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <ActionButton action={feedbackAction} values={{ id: f.id, action: view === "new" ? "done" : "reopen" }}>{view === "new" ? "Mark as done" : "Reopen"}</ActionButton>
                <ActionButton action={feedbackAction} values={{ id: f.id, action: "delete" }} confirm="Delete for good?" danger>Delete</ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} size={SIZE} total={total} href={(p) => `/admin/feedback?view=${view}&page=${p}`} />
    </>
  );
}
