"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { activity } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canManageSites } from "@/lib/sites";
import { SITE_FOLDERS, SiteContentError, contentSchema, newNewsId, newsItemSchema, updateContent, uploadNewsImage } from "@/lib/site-content";

export type ContentFormState = { error?: string; fields?: Record<string, string> } | undefined;

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const str = (form: FormData, k: string) => String(form.get(k) ?? "").trim();

/** The company behind a website, if the viewer may edit it. */
async function allowed(slug: string) {
  const viewer = await getViewer();
  const co = viewer.memberships.find((m) => m.company.slug === slug)?.company;
  if (!co || !SITE_FOLDERS[slug] || !canManageSites(roleIn(viewer, co.id))) return null;
  return { viewer, co };
}

async function save(slug: string, form: FormData, what: string, change: Parameters<typeof updateContent>[2]): Promise<ContentFormState> {
  const ok = await allowed(slug);
  if (!ok) return { error: "You can’t edit this website." };
  try {
    await updateContent(slug, `${SITE_FOLDERS[slug]}: ${what} (by ${ok.viewer.user.name} in the Hub)`, change);
  } catch (e) {
    if (e instanceof SiteContentError) return { error: e.message, fields: echo(form) };
    if (e instanceof Error && e.name === "ZodError") return { error: (e as unknown as { issues: { message: string }[] }).issues[0].message, fields: echo(form) };
    throw e;
  }
  await db.insert(activity).values({ userId: ok.viewer.user.id, companyId: ok.co.id, action: "site.content", target: `${ok.co.shortName}: ${what}`, meta: {} });
  revalidatePath(`/websites/edit/${slug}`);
  redirect(`/websites/edit/${slug}?saved=1`);
}

/** Contact details and taglines. */
export async function saveBasics(slug: string, _: ContentFormState, form: FormData): Promise<ContentFormState> {
  const phones = [1, 2, 3].map((i) => str(form, `phone${i}`)).filter(Boolean);
  const contact = {
    address: str(form, "address"),
    addressShort: str(form, "addressShort"),
    phones,
    whatsapp: str(form, "whatsapp").replace(/\D/g, ""),
    email: str(form, "email"),
    mapQuery: str(form, "mapQuery") || str(form, "address"),
  };
  const check = contentSchema.shape.contact.safeParse(contact);
  if (!check.success) return { error: check.error.issues[0].message, fields: echo(form) };
  const tagline = str(form, "tagline");
  if (tagline.length < 3) return { error: "Enter the tagline.", fields: echo(form) };
  return save(slug, form, "update contact details and taglines", (c) => ({ ...c, tagline, strapline: str(form, "strapline"), contact: check.data }));
}

/** The notice banner across the top of every page. */
export async function saveBanner(slug: string, _: ContentFormState, form: FormData): Promise<ContentFormState> {
  const show = form.get("show") === "on";
  const text = str(form, "text").slice(0, 200);
  const link = str(form, "link").slice(0, 300);
  if (show && text.length < 3) return { error: "Write the notice, or untick “Show the notice”.", fields: echo(form) };
  if (link && !/^(https:\/\/|\/)/.test(link)) return { error: "The link must start with https:// or / (a page on the site, e.g. /news/).", fields: echo(form) };
  return save(slug, form, show ? "show notice banner" : "hide notice banner", (c) => ({ ...c, banner: { show, text, link } }));
}

/** Add a news item (id null) or change one. An optional photo goes into the site's public folder first. */
export async function saveNews(slug: string, id: string | null, _: ContentFormState, form: FormData): Promise<ContentFormState> {
  const ok = await allowed(slug);
  if (!ok) return { error: "You can’t edit this website." };
  const item = newsItemSchema.safeParse({
    id: id ?? newNewsId(),
    date: str(form, "date"),
    title: str(form, "title"),
    body: str(form, "body"),
    imageAlt: str(form, "imageAlt") || undefined,
  });
  if (!item.success) return { error: item.error.issues[0].message, fields: echo(form) };

  const photo = form.get("photo");
  let image: string | undefined;
  if (photo instanceof File && photo.size > 0) {
    try {
      image = await uploadNewsImage(slug, photo, item.data.title);
    } catch (e) {
      if (e instanceof SiteContentError) return { error: e.message, fields: echo(form) };
      throw e;
    }
  }
  const removePhoto = form.get("removePhoto") === "on";
  return save(slug, form, id ? `edit news “${item.data.title}”` : `add news “${item.data.title}”`, (c) => {
    const old = c.news.find((n) => n.id === id);
    const next = { ...item.data, image: image ?? (removePhoto ? undefined : old?.image), imageAlt: item.data.imageAlt ?? old?.imageAlt };
    if (!next.image) delete next.image;
    if (!next.imageAlt) delete next.imageAlt;
    return { ...c, news: old ? c.news.map((n) => (n.id === id ? next : n)) : [next, ...c.news] };
  });
}

export async function deleteNews(slug: string, id: string) {
  const form = new FormData();
  await save(slug, form, "remove a news item", (c) => ({ ...c, news: c.news.filter((n) => n.id !== id) }));
}
