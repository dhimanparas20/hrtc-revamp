"use server";

import { liftGuard, setGuard } from "@/lib/admin/guard";
import { setIgnored } from "@/lib/analytics/ignored";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Result } from "@/components/admin/forms";
import { audit } from "@/lib/admin/audit";
import { endAllSessions, logout, requireAdmin } from "@/lib/admin/auth";
import { clearCache, clearKey, GROUPS, isGroup } from "@/lib/admin/cache";
import { createUpdate, deleteUpdate, endUpdate, moderate, setReportMode, setPause } from "@/lib/alerts/store";
import { LIMITS } from "@/lib/alerts/types";
import { getVisitor, resetAnalytics } from "@/lib/analytics/read";
import { deleteVisitor } from "@/lib/analytics/record";
import { handleFeedback } from "@/lib/feedback/store";
import { RequestError } from "@/lib/request-error";

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

/** Checks the session, runs the work, and refreshes the panel. */
async function act(work: () => Promise<string>): Promise<Result> {
  await requireAdmin();
  try {
    const message = await work();
    revalidatePath("/admin", "layout");
    return { ok: true, message };
  } catch (error) {
    if (error instanceof RequestError) return { ok: false, message: error.message };
    if (error instanceof z.ZodError) return { ok: false, message: error.issues[0]?.message ?? "Check the form." };
    console.error("[admin] action failed", error);
    return { ok: false, message: "That did not work. Check Redis on the System page." };
  }
}

const text = (data: FormData, name: string) => String(data.get(name) ?? "");
const uuid = (data: FormData) => z.uuid("That item no longer exists.").parse(data.get("id"));

export async function clearCacheAction(_: Result | null, data: FormData) {
  return act(async () => {
    const group = text(data, "group");
    if (group && !isGroup(group)) throw new RequestError(400, "Unknown kind of data.");
    const n = await clearCache(isGroup(group) ? group : undefined);
    await audit("Cleared the cache", `${isGroup(group) ? GROUPS[group] : "Everything"}, ${n} keys`);
    return `Cleared ${n} ${n === 1 ? "key" : "keys"}.`;
  });
}

export async function clearKeyAction(_: Result | null, data: FormData) {
  return act(async () => {
    const key = text(data, "key");
    const n = await clearKey(key);
    if (n) await audit("Cleared a cache key", key.slice(0, 120));
    return n ? "Cleared." : "It had already expired.";
  });
}

export async function deleteVisitorAction(_: Result | null, data: FormData): Promise<Result | null> {
  await requireAdmin();
  const id = uuid(data);
  await deleteVisitor(id);
  await audit("Deleted a visitor", id.slice(0, 8));
  revalidatePath("/admin", "layout");
  redirect("/admin/visitors");
}

/** Called by the switch in the admin's own browser, or from a visitor's page. */
export async function ignoreBrowserAction(id: string | null, ignore: boolean): Promise<Result> {
  return act(async () => {
    if (id) await setIgnored(z.uuid().parse(id), Boolean(ignore));
    return ignore ? "This browser is no longer counted." : "This browser is counted again.";
  });
}

export async function ignoreVisitorAction(_: Result | null, data: FormData) {
  const on = data.get("on") === "1";
  return act(async () => {
    await setIgnored(uuid(data), on);
    return on ? "No longer counted." : "Counted again.";
  });
}

export async function guardAction(_: Result | null, data: FormData) {
  return act(async () => {
    const id = uuid(data);
    const mode = z.enum(["slow", "block"]).parse(data.get("mode"));
    const hours = Number(z.enum(["1", "24", "168"]).parse(data.get("hours")));
    // The address comes from our own record, never from the form.
    const ip = (await getVisitor(id))?.visitor.ip;
    if (!ip) throw new RequestError(400, "No address is known for this visitor.");
    await setGuard(ip, mode, hours, id);
    return mode === "block" ? "Blocked. It takes up to 15 seconds." : "Slowed down. It takes up to 15 seconds.";
  });
}

export async function liftGuardAction(_: Result | null, data: FormData) {
  return act(async () => {
    await liftGuard(z.string().min(2).max(60).parse(data.get("ip")));
    return "Lifted. It takes up to 15 seconds.";
  });
}

export async function pauseAction(_: Result | null, data: FormData) {
  const on = data.get("on") === "1";
  return act(async () => {
    await setPause(on);
    return on ? "Booking is paused. Visitors see it within about two minutes." : "Booking is open again.";
  });
}

export async function resetAnalyticsAction(_: Result | null, data: FormData) {
  return act(async () => {
    if (text(data, "confirm") !== "RESET") throw new RequestError(400, "Type RESET to confirm.");
    await resetAnalytics();
    await audit("Reset analytics");
    return "Analytics are empty now.";
  });
}

export async function endSessionsAction(): Promise<Result | null> {
  await requireAdmin();
  await audit("Signed out every session");
  await endAllSessions();
  redirect("/admin/login");
}

export async function moderateAction(_: Result | null, data: FormData) {
  return act(async () => {
    const action = z.enum(["publish", "verify", "end", "delete"]).parse(data.get("action"));
    await moderate(uuid(data), action);
    return "Done.";
  });
}

export async function feedbackAction(_: Result | null, data: FormData) {
  return act(async () => {
    await handleFeedback(uuid(data), z.enum(["done", "reopen", "delete"]).parse(data.get("action")));
    return "Done.";
  });
}

export async function reportModeAction(_: Result | null, data: FormData) {
  return act(async () => {
    await setReportMode(z.enum(["open", "review", "off"]).parse(data.get("mode")));
    return "Saved.";
  });
}

const update = z.object({
  level: z.enum(["info", "warning", "urgent"]),
  title: z.string().trim().min(3, "Enter a title.").max(80),
  text: z.string().trim().min(3, "Enter a message.").max(LIMITS.text),
  titleHi: z.string().trim().max(80), textHi: z.string().trim().max(LIMITS.text),
  from: z.string().regex(/^\d{0,20}$/), to: z.string().regex(/^\d{0,20}$/),
  hours: z.coerce.number().int().min(0).max(720),
  notify: z.literal("on").optional().transform(Boolean),
});

export async function createUpdateAction(_: Result | null, data: FormData) {
  return act(async () => {
    await createUpdate(update.parse(Object.fromEntries(data)));
    return "Posted. Visitors see it within a couple of minutes.";
  });
}

export async function updateAction(_: Result | null, data: FormData) {
  return act(async () => {
    const remove = text(data, "action") === "delete";
    await (remove ? deleteUpdate : endUpdate)(uuid(data));
    return "Done.";
  });
}
