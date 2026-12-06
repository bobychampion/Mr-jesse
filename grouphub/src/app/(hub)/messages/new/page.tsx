import Link from "next/link";
import { and, asc, inArray, ne, eq } from "drizzle-orm";
import { ArrowLeft, Search } from "lucide-react";
import { db } from "@/db/client";
import { company, membership, user } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { Avatar } from "@/components/avatar";
import { startDirect } from "../actions";

export const metadata = { title: "Message someone" };

/** Everyone who shares a company with the viewer. */
export default async function NewMessagePage({ searchParams }: PageProps<"/messages/new">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const viewer = await getViewer();
  const rows = await db
    .select({ id: user.id, name: user.name, jobTitle: membership.jobTitle, company: company.shortName })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .innerJoin(company, eq(company.id, membership.companyId))
    .where(and(inArray(membership.companyId, viewer.memberships.map((m) => m.company.id)), ne(membership.userId, viewer.user.id)))
    .orderBy(asc(user.name));
  // One line per person, listing every company they share with the viewer.
  const people = [...rows.reduce((map, r) => {
    const p = map.get(r.id) ?? { id: r.id, name: r.name, jobTitle: r.jobTitle, companies: [] as string[] };
    p.companies.push(r.company);
    p.jobTitle ??= r.jobTitle;
    return map.set(r.id, p);
  }, new Map<string, { id: string; name: string; jobTitle: string | null; companies: string[] }>()).values()].filter((p) => !q || p.name.toLowerCase().includes(q));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/messages" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Messages
      </Link>
      <h1 className="text-2xl font-bold">Message someone</h1>
      {sp.error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">You can only message people in your own companies.</p>}
      <form action="/messages/new" className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <label htmlFor="q" className="sr-only">
          Search people
        </label>
        <input id="q" name="q" defaultValue={q} placeholder="Search by name" className="field pl-9" />
      </form>
      {people.length === 0 ? (
        <p className="panel p-6 text-center text-sm text-muted">{q ? "Nobody by that name." : "Nobody else is on the Hub yet. Give staff access from their staff record."}</p>
      ) : (
        <ul className="panel divide-y divide-line">
          {people.map((p) => (
            <li key={p.id}>
              <form action={startDirect.bind(null, p.id)}>
                <button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60">
                  <Avatar name={p.name} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block truncate text-sm text-muted">{[p.jobTitle, p.companies.join(", ")].filter(Boolean).join(" · ")}</span>
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
