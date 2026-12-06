import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Info, Pencil, Trash2 } from "lucide-react";
import { getViewer, roleIn } from "@/lib/viewer";
import { canManageSites } from "@/lib/sites";
import { SITE_FOLDERS, SITES_WITH_NEWS, SiteContentError, contentMode, readContent, recentChanges, type Change } from "@/lib/site-content";
import { formatDate, todayLagos } from "@/lib/document-meta";
import { timeAgo } from "@/lib/enquiry-meta";
import { CompanyBadge } from "@/components/company-badge";
import { ActionButton } from "@/components/action-button";
import { deleteNews, saveBanner, saveBasics, saveNews } from "../../content-actions";
import { BannerForm, BasicsForm, NewsForm } from "./forms";

export const metadata: Metadata = { title: "Edit website" };

export default async function EditWebsitePage({ params, searchParams }: PageProps<"/websites/edit/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const viewer = await getViewer();
  const co = viewer.memberships.find((m) => m.company.slug === slug)?.company;
  if (!co || !SITE_FOLDERS[slug] || !canManageSites(roleIn(viewer, co.id))) notFound();

  const back = (
    <Link href="/websites" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Websites
    </Link>
  );
  const mode = contentMode();
  if (!mode) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        {back}
        <h1 className="text-2xl font-bold">Edit the {co.shortName} website</h1>
        <div className="panel p-6 text-sm">
          <p className="font-semibold">The website manager is not connected yet.</p>
          <p className="mt-2 text-muted">
            Collab Tech sets GITHUB_TOKEN and GITHUB_REPO on the Hub’s hosting. After that, changes made here go live on the website within about two minutes.
          </p>
        </div>
      </div>
    );
  }

  let loaded: Awaited<ReturnType<typeof readContent>>;
  let changes: Change[] = [];
  try {
    [loaded, changes] = await Promise.all([readContent(slug), recentChanges(slug).catch(() => [])]);
  } catch (e) {
    if (!(e instanceof SiteContentError)) throw e;
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        {back}
        <h1 className="text-2xl font-bold">Edit the {co.shortName} website</h1>
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Couldn’t open the website’s content: {e.message}
        </p>
      </div>
    );
  }
  const { content } = loaded;
  const today = todayLagos();
  const news = [...content.news].sort((a, b) => b.date.localeCompare(a.date));
  const editing = typeof sp.news === "string" ? news.find((n) => n.id === sp.news) : undefined;
  const hasNews = SITES_WITH_NEWS.has(slug);
  const url = co.websiteUrl ?? "";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm text-muted">
            <CompanyBadge company={co} size={22} /> {co.name}
          </p>
          <h1 className="mt-2 text-2xl font-bold">Edit the website</h1>
          <p className="mt-1 text-muted">Changes go live on the website within about two minutes of saving.</p>
        </div>
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn-ghost">
            <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open the website
          </a>
        )}
      </div>

      {sp.saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          Saved. {mode === "github" ? "The website is rebuilding and will show the change in about two minutes." : "Saved to the local site folder (development)."}
        </p>
      )}

      {hasNews && (
        <section className="panel p-5 sm:p-6" aria-labelledby="news-h">
          <h2 id="news-h" className="font-semibold">
            News
          </h2>
          <p className="mt-1 text-sm text-muted">News appears on the website’s News page, which shows in the menu once there is at least one story.</p>
          {news.length > 0 && (
            <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
              {news.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{n.title}</span>
                    <span className="text-muted">
                      {formatDate(n.date)}
                      {n.image ? " · with photo" : ""}
                    </span>
                  </span>
                  <Link href={`/websites/edit/${slug}?news=${n.id}#news-form`} className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label={`Edit ${n.title}`}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <ActionButton action={deleteNews.bind(null, slug, n.id)} confirmText={`Remove “${n.title}” from the website?`} className="rounded-md p-1.5 text-muted hover:bg-red-50 hover:text-red-700">
                    <Trash2 className="h-4 w-4" aria-label={`Remove ${n.title}`} />
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
          <div id="news-form" className="mt-5 scroll-mt-6 border-t border-line pt-5">
            <h3 className="mb-4 text-sm font-semibold">{editing ? `Edit “${editing.title}”` : "Add news"}</h3>
            <NewsForm key={editing?.id ?? "new"} action={saveNews.bind(null, slug, editing?.id ?? null)} item={editing} today={today} cancelHref={editing ? `/websites/edit/${slug}` : undefined} />
          </div>
        </section>
      )}

      {hasNews && (
        <section className="panel p-5 sm:p-6" aria-labelledby="banner-h">
          <h2 id="banner-h" className="font-semibold">
            Notice banner
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted">A short message across the top of every page, e.g. holiday closing or a new phone number.</p>
          <BannerForm action={saveBanner.bind(null, slug)} banner={content.banner} />
        </section>
      )}

      <section className="panel p-5 sm:p-6" aria-labelledby="basics-h">
        <h2 id="basics-h" className="font-semibold">
          Contact details and taglines
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted">Used in the header, footer, contact page and WhatsApp button.</p>
        <BasicsForm action={saveBasics.bind(null, slug)} content={content} />
      </section>

      {!hasNews && (
        <p className="flex gap-2 rounded-lg bg-canvas p-4 text-sm text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          News and the notice banner come to this website when its redesign is finished.
        </p>
      )}

      <section className="panel p-5 sm:p-6" aria-labelledby="changes-h">
        <h2 id="changes-h" className="font-semibold">
          Recent changes
        </h2>
        {changes.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{mode === "github" ? "No changes yet." : "Shown when connected to GitHub."}</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {changes.map((c) => (
              <li key={c.url} className="flex items-center justify-between gap-4 py-2">
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate hover:underline">
                  {c.message.replace(/^[a-z]+: /, "")}
                </a>
                <span className="shrink-0 text-xs text-muted">{timeAgo(new Date(c.at))}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Bigger changes (new pages, services, photos in the gallery) are still made by Collab Tech on request.</p>
      </section>
    </div>
  );
}
