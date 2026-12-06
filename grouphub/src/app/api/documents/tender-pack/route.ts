import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { activity, company, document, documentVersion } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canManageDocs } from "@/lib/documents";
import { categoryLabel, formatDate, todayLagos } from "@/lib/document-meta";
import { coverIndex, safeName, type IndexRow } from "@/lib/tender-pack";

const contentDisposition = (name: string) =>
  `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`;

/**
 * The tender pack: a PDF cover index of the chosen documents, each title
 * linking to its scan in Google Drive. The files stay in Drive; share the
 * tender folder there when sending the pack.
 */
export async function POST(req: Request) {
  // Plain HTML form post: refuse anything not sent from this site.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))) {
    return new Response("Forbidden", { status: 403 });
  }
  const viewer = await getViewer();
  const form = await req.formData();
  const companyId = String(form.get("companyId") ?? "");
  const tender = String(form.get("tender") ?? "").trim().slice(0, 150);
  const ids = form.getAll("doc").map(String).slice(0, 200);
  if (!canManageDocs(roleIn(viewer, companyId))) return new Response("Not allowed", { status: 403 });
  if (!tender || ids.length === 0) return new Response("Enter the tender name and tick at least one document.", { status: 400 });

  const [co] = await db.select().from(company).where(eq(company.id, companyId));
  const rows = await db
    .select({ doc: document, v: documentVersion })
    .from(document)
    .innerJoin(documentVersion, eq(document.currentVersionId, documentVersion.id))
    .where(and(eq(document.companyId, companyId), isNull(document.archivedAt), inArray(document.id, ids)));
  if (rows.length === 0) return new Response("None of those documents have a Drive link.", { status: 400 });

  // Keep the order the documents were ticked in, i.e. as listed on the page.
  rows.sort((a, b) => ids.indexOf(a.doc.id) - ids.indexOf(b.doc.id));
  const index: IndexRow[] = rows.map((r, i) => ({
    no: i + 1,
    title: r.doc.title,
    category: categoryLabel(r.doc.category),
    issuer: r.doc.issuer ?? "",
    number: r.doc.number ?? "",
    expires: r.doc.expiresOn ? formatDate(r.doc.expiresOn) : "No expiry",
    link: r.v.driveUrl,
  }));
  const pdf = await coverIndex({
    company: { name: co.name, rc: co.rc, address: co.address },
    tender,
    preparedBy: viewer.user.name,
    date: formatDate(todayLagos()),
    rows: index,
  });

  await db.insert(activity).values({
    userId: viewer.user.id,
    companyId,
    action: "document.tender_pack",
    target: tender,
    meta: { documentIds: rows.map((r) => r.doc.id) },
  });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": contentDisposition(`${safeName(co.shortName)} - ${safeName(tender, 60)} - index.pdf`),
      "Cache-Control": "private, no-store",
    },
  });
}
