"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Result } from "@/components/admin/forms";
import { audit } from "@/lib/admin/audit";
import { endAllSessions, login, logout, MIN_PASSWORD, requireAdmin, type LoginError } from "@/lib/admin/auth";
import { clearCache, clearKey, GROUPS, isGroup } from "@/lib/admin/cache";
import { createUpdate, deleteUpdate, endUpdate, moderate, setReportMode } from "@/lib/alerts/store";
import { LIMITS } from "@/lib/alerts/types";
import { resetAnalytics } from "@/lib/analytics/read";
import { deleteVisitor } from "@/lib/analytics/record";
import { handleFeedback } from "@/lib/feedback/store";
import { RequestError } from "@/lib/request-error";

const LOGIN_ERRORS: Record<LoginError, string> = {
  "not-configured": `Set ADMIN_EMAIL and ADMIN_PASSWORD (at least ${MIN_PASSWORD} characters) and restart the app.`,
  "no-database": "Redis could not be reached. Check REDIS_URL and try again.",
  locked: "Too many attempts. Wait 15 minutes and try again.",
  wrong: "The email or password is wrong.",
};

export async function loginAction(_: Result | null, data: FormData): Promise<Result | null> {
  const field = (name: string) => String(data.get(name) ?? "").slice(0, 200);
  const error = await login(field("email"), field("password"));
  if (error) return { ok: false, message: LOGIN_ERRORS[error] };
  redirect("/admin");
}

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
