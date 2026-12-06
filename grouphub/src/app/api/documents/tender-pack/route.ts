import path from "node:path";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { zipSync } from "fflate";
import { db } from "@/db/client";
import { activity, company, document, documentVersion } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canManageDocs } from "@/lib/documents";
import { categoryLabel, formatDate, todayLagos } from "@/lib/document-meta";
import { contentDisposition, readStored } from "@/lib/storage";
import { coverIndex, safeName, type IndexRow } from "@/lib/tender-pack";

/** Build a ZIP of the chosen documents plus a PDF cover index. */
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
  if (rows.length === 0) return new Response("None of those documents have files.", { status: 400 });

  // Keep the order the documents were ticked in, i.e. as listed on the page.
  rows.sort((a, b) => ids.indexOf(a.doc.id) - ids.indexOf(b.doc.id));
  const files: Record<string, Uint8Array> = {};
  const index: IndexRow[] = [];
  for (const [i, r] of rows.entries()) {
    const no = i + 1;
    const name = `${String(no).padStart(2, "0")} - ${safeName(r.doc.title)}${path.extname(r.v.fileName)}`;
    try {
      files[name] = new Uint8Array(await readStored(r.v.filePath));
    } catch {
      return new Response(`The file for "${r.doc.title}" is missing from storage.`, { status: 410 });
    }
    index.push({
      no,
      title: r.doc.title,
      category: categoryLabel(r.doc.category),
      issuer: r.doc.issuer ?? "",
      number: r.doc.number ?? "",
      expires: r.doc.expiresOn ? formatDate(r.doc.expiresOn) : "No expiry",
      file: name,
    });
  }
  files["00 - Index.pdf"] = await coverIndex({
    company: { name: co.name, rc: co.rc, address: co.address },
    tender,
    preparedBy: viewer.user.name,
    date: formatDate(todayLagos()),
    rows: index,
  });
  // PDFs and photos are already compressed; storing them is faster and no bigger.
  const zip = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, [v, { level: 0 }]])));

  await db.insert(activity).values({
    userId: viewer.user.id,
    companyId,
    action: "document.tender_pack",
    target: tender,
    meta: { documentIds: rows.map((r) => r.doc.id) },
  });
  return new Response(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": contentDisposition("attachment", `${safeName(co.shortName)} - ${safeName(tender, 60)}.zip`),
      "Cache-Control": "private, no-store",
    },
  });
}
