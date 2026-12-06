"use server";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { activity, site } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canManageSites, checkSite, checkStaleSites, loadSite, siteCompanies } from "@/lib/sites";
import { cleanDomain } from "@/lib/site-meta";

export type SiteFormState = { error?: string; fields?: Record<string, string> } | undefined;

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const log = (userId: string, companyId: string, action: string, target: string) => db.insert(activity).values({ userId, companyId, action, target, meta: {} });
const opt = (form: FormData, k: string, max = 120) => String(form.get(k) ?? "").trim().slice(0, max) || null;
const optDate = (form: FormData, k: string) => {
  const v = String(form.get(k) ?? "").trim();
  return v === "" ? null : /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
};

/** Add a site (id null) or change one. Only owners and admins of its company. */
export async function saveSite(id: string | null, _: SiteFormState, form: FormData): Promise<SiteFormState> {
  const viewer = await getViewer();
  const existing = id ? await loadSite(viewer, id) : null;
  if (id && !existing) return { error: "You can’t change this website." };
  const companyId = existing?.s.companyId ?? String(form.get("companyId") ?? "");
  if (!canManageSites(roleIn(viewer, companyId))) return { error: "Choose one of your companies.", fields: echo(form) };

  const domain = cleanDomain(String(form.get("domain") ?? ""));
  if (!domain) return { error: "Enter the domain name, e.g. xanthosfarms.com.", fields: echo(form) };
  const hostingRenewsOn = optDate(form, "hostingRenewsOn");
  const domainExpiresOn = optDate(form, "domainExpiresOn");
  if (hostingRenewsOn === undefined || domainExpiresOn === undefined) return { error: "Enter dates with the date picker.", fields: echo(form) };
  const values = {
    domain,
    registrar: opt(form, "registrar"),
    hostingProvider: opt(form, "hostingProvider"),
    hostingServer: opt(form, "hostingServer"),
    hostingRenewsOn,
    domainExpiresOn,
    notes: opt(form, "notes", 1000),
  };

  const [clash] = await db.select({ id: site.id }).from(site).where(eq(site.domain, domain));
  if (clash && clash.id !== id) return { error: `${domain} is already on the list.`, fields: echo(form) };

  // A changed domain starts its checks afresh.
  const fresh = !existing || existing.s.domain !== domain;
  const reset = fresh ? { check: null, checkedAt: null, downSince: null, downAlertedAt: null } : {};
  const [saved] = existing
    ? await db.update(site).set({ ...values, ...reset }).where(eq(site.id, existing.s.id)).returning()
    : await db.insert(site).values({ ...values, companyId }).returning();
  await log(viewer.user.id, companyId, existing ? "site.update" : "site.add", domain);
  // Check straight away so the card has something to show (a few seconds at most).
  if (fresh) await checkSite(saved).catch((e) => console.error("[hub] site check failed:", e));
  revalidatePath("/websites");
  redirect(`/websites${existing ? "" : "?added=1"}#site-${saved.id}`);
}

export async function removeSite(id: string) {
  const viewer = await getViewer();
  const found = await loadSite(viewer, id);
  if (!found) return;
  await db.delete(site).where(eq(site.id, id));
  await log(viewer.user.id, found.s.companyId, "site.remove", found.s.domain);
  revalidatePath("/websites");
  redirect("/websites");
}

/** Check every site in view right now. */
export async function checkNow() {
  const viewer = await getViewer();
  const ids = siteCompanies(viewer).map((c) => c.id);
  if (!ids.length) return;
  const { listSites } = await import("@/lib/sites");
  const rows = await listSites(viewer, { companyIds: ids });
  await checkStaleSites(0, rows.map((r) => r.s.id));
  revalidatePath("/websites");
  revalidatePath("/");
}
