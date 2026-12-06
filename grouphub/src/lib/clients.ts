import "server-only";
import { and, asc, desc, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import { client, clientContact, company, contract, enquiry, type Role } from "@/db/schema";
import { roleIn, type Viewer } from "./viewer";

/** Clients and contracts are kept by each company's owner and admins. */
export const canManageClients = (role: Role | null) => role === "owner" || role === "admin";
export const clientCompanies = (viewer: Viewer) => viewer.scope.filter((c) => canManageClients(roleIn(viewer, c.id)));

const companyCols = { id: company.id, name: company.name, shortName: company.shortName, slug: company.slug, logo: company.logo, colour: company.colour };

export async function listClients(viewer: Viewer, q = "") {
  const ids = clientCompanies(viewer).map((c) => c.id);
  if (!ids.length) return [];
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  return db
    .select({ c: client, company: companyCols })
    .from(client)
    .innerJoin(company, eq(client.companyId, company.id))
    .where(and(inArray(client.companyId, ids), isNull(client.archivedAt), q ? or(ilike(client.name, like), ilike(client.sector, like), ilike(client.email, like)) : undefined))
    .orderBy(asc(client.name))
    .limit(500);
}

export async function loadClient(viewer: Viewer, id: string) {
  const [row] = await db.select({ c: client, company: companyCols }).from(client).innerJoin(company, eq(client.companyId, company.id)).where(eq(client.id, id));
  if (!row || !canManageClients(roleIn(viewer, row.c.companyId))) return null;
  const [contacts, contracts, enquiries] = await Promise.all([
    db.select().from(clientContact).where(eq(clientContact.clientId, id)).orderBy(asc(clientContact.name)),
    db.select().from(contract).where(eq(contract.clientId, id)).orderBy(desc(contract.startsOn)),
    db.select({ id: enquiry.id, name: enquiry.name, typeLabel: enquiry.typeLabel, status: enquiry.status, createdAt: enquiry.createdAt }).from(enquiry).where(eq(enquiry.clientId, id)).orderBy(desc(enquiry.createdAt)),
  ]);
  return { ...row, contacts, contracts, enquiries };
}

export async function loadContract(viewer: Viewer, id: string) {
  const [row] = await db.select({ k: contract, client: { id: client.id, name: client.name } }).from(contract).innerJoin(client, eq(contract.clientId, client.id)).where(eq(contract.id, id));
  return row && canManageClients(roleIn(viewer, row.k.companyId)) ? row : null;
}

/** Contracts with an end date, in the companies the viewer manages (calendar and Today). */
export async function contractsEnding(viewer: Viewer) {
  const ids = clientCompanies(viewer).map((c) => c.id);
  if (!ids.length) return [];
  return db
    .select({ k: contract, client: client.name, company: companyCols })
    .from(contract)
    .innerJoin(client, eq(contract.clientId, client.id))
    .innerJoin(company, eq(contract.companyId, company.id))
    .where(and(inArray(contract.companyId, ids), inArray(contract.status, ["active", "draft"])))
    .orderBy(asc(contract.endsOn));
}
