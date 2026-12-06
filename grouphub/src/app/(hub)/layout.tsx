import { and, count, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { enquiry } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { visibleEnquiries } from "@/lib/enquiries";
import { navFor } from "@/lib/nav";
import { SidebarNav } from "@/components/sidebar-nav";
import { CompanySwitcher } from "@/components/company-switcher";
import { SignOutButton } from "@/components/sign-out-button";
import { MobileNavOpen, MobileNavClose, MobileScrim } from "@/components/mobile-nav";
import { CompanyBadge } from "@/components/company-badge";
import { LiveUpdates } from "@/components/live-updates";
import { messageBadge } from "@/lib/messages";

export default async function HubLayout({ children }: LayoutProps<"/">) {
  const viewer = await getViewer();
  const [{ n: newEnquiries }] = await db
    .select({ n: count() })
    .from(enquiry)
    .where(and(visibleEnquiries(viewer), eq(enquiry.status, "new")));
  const badges: Record<string, number> = { "/enquiries": newEnquiries, "/messages": await messageBadge(viewer) };
  const items = navFor(viewer.role).map(({ href, label, icon, comingWeek }) => ({ href, label, icon, comingWeek, badge: badges[href] }));
  const options = [
    ...(viewer.memberships.length > 1 ? [{ id: "all", label: "All companies" }] : []),
    ...viewer.memberships.map((m) => ({ id: m.company.id, label: m.company.shortName })),
  ];
  const initials = viewer.user.name.replace(/^(Dr|Mr|Mrs|Ms|Engr)\.?\s+/i, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("");

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      <MobileScrim />
      <LiveUpdates />
      <aside
        id="hub-sidebar"
        data-open="false"
        className="fixed inset-y-0 left-0 z-40 flex w-72 -translate-x-full flex-col bg-panel px-3 py-4 transition-transform duration-200 data-[open=true]:translate-x-0 lg:sticky lg:top-0 lg:h-screen lg:w-auto lg:translate-x-0"
      >
        <div className="flex items-center justify-between px-3 pb-6">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-white/45 uppercase">Xanthos</p>
            <p className="text-lg font-bold text-white">Group Hub</p>
          </div>
          <MobileNavClose />
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto">
          <SidebarNav items={items} />
        </nav>
        <div className="mt-4 border-t border-white/10 px-3 pt-4">
          <div className="flex -space-x-1.5">
            {viewer.memberships.map((m) => (
              <CompanyBadge key={m.company.id} company={m.company} size={24} />
            ))}
          </div>
          <p className="mt-3 truncate text-sm font-medium text-white">{viewer.user.name}</p>
          <p className="truncate text-xs text-white/50">{viewer.user.email}</p>
          <SignOutButton className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-white/60 hover:text-white" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
          <MobileNavOpen />
          <CompanySwitcher options={options} value={viewer.current?.id ?? "all"} />
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:block">{viewer.isOwner ? "Owner" : viewer.role[0].toUpperCase() + viewer.role.slice(1)}</span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white" title={viewer.user.name}>
              {initials}
            </span>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
