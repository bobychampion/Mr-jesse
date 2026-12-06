/**
 * Development seed: the three companies, an owner account and one Energy staff
 * account for testing permissions. Credentials come from .env.local.
 * Safe to run more than once.
 *
 * Live database: `npm run db:seed -- --owner-only` adds only the companies and
 * the owner account (no test staff), using DATABASE_URL, SEED_OWNER_EMAIL and
 * SEED_OWNER_PASSWORD from the shell.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const { db, closeDb } = await import("../src/db/client");
  const { company, membership, user } = await import("../src/db/schema");
  const { makeAuth } = await import("../src/lib/auth");
  const { eq } = await import("drizzle-orm");

  const companies = [
    {
      slug: "farms",
      name: "Xanthos Farms Limited",
      shortName: "Xanthos Farms",
      rc: "1997515",
      address: "Plot 527 Imiringi Industrial Layout, Yenagoa, Bayelsa State",
      websiteUrl: "https://www.xanthosfarms.com",
      colour: "#143F2A",
      logo: "/brand/farms-mark.svg",
    },
    {
      slug: "energy",
      name: "Xanthos Energy Limited",
      shortName: "Xanthos Energy",
      rc: "1513580",
      address: "No. 27 Ididie Hotel Road, Ekeki, Yenagoa, Bayelsa State",
      websiteUrl: "https://www.xanthosenergy.org",
      colour: "#F47216",
      logo: "/brand/energy-mark.svg",
    },
    {
      slug: "acilles",
      name: "Acilles International Limited",
      shortName: "Acilles International",
      rc: null, // RC numbers in the profile are inconsistent; confirm with CAC before filling in.
      address: "Yenagoa, Bayelsa State",
      websiteUrl: null, // Domain is acilles.org; set https://www.acilles.org once the site is live.
      colour: "#1D4E89",
      logo: null,
    },
  ];

  for (const c of companies) {
    await db.insert(company).values(c).onConflictDoUpdate({ target: company.slug, set: c });
  }
  const all = await db.select().from(company);
  const bySlug = Object.fromEntries(all.map((c) => [c.slug, c]));

  const auth = makeAuth({ allowSignUp: true });
  async function ensureUser(name: string, email?: string, password?: string) {
    if (!email || !password) throw new Error("Set SEED_* emails and passwords in .env.local");
    const existing = await db.select().from(user).where(eq(user.email, email));
    if (existing[0]) return existing[0].id;
    const res = await auth.api.signUpEmail({ body: { name, email, password } });
    return res.user.id;
  }

  const ownerId = await ensureUser("Dr. Allen-Ameri Jessie Domokuma", process.env.SEED_OWNER_EMAIL, process.env.SEED_OWNER_PASSWORD);
  // Titles from each company's profile. Acilles to be confirmed with Mr Jesse.
  const ownerTitle: Record<string, string | null> = { farms: "Managing Director / CEO", energy: "Executive Director", acilles: null };
  for (const c of all) {
    await db
      .insert(membership)
      .values({ userId: ownerId, companyId: c.id, role: "owner", jobTitle: ownerTitle[c.slug] })
      .onConflictDoUpdate({ target: [membership.userId, membership.companyId], set: { jobTitle: ownerTitle[c.slug] } });
  }

  if (process.argv.includes("--owner-only")) {
    console.log(`Seeded ${all.length} companies and the owner account.`);
    await closeDb();
    return;
  }

  const staffId = await ensureUser("Test Staff (Energy)", process.env.SEED_STAFF_EMAIL, process.env.SEED_STAFF_PASSWORD);
  await db
    .insert(membership)
    .values({ userId: staffId, companyId: bySlug.energy.id, role: "staff", jobTitle: "Operations Officer" })
    .onConflictDoNothing();

  // The staff account's record in the staff directory (week 6).
  const { staff } = await import("../src/db/schema");
  const { and } = await import("drizzle-orm");
  const [hasRecord] = await db.select({ id: staff.id }).from(staff).where(and(eq(staff.companyId, bySlug.energy.id), eq(staff.userId, staffId)));
  if (!hasRecord) {
    await db.insert(staff).values({
      companyId: bySlug.energy.id,
      userId: staffId,
      name: "Test Staff (Energy)",
      jobTitle: "Operations Officer",
      department: "Operations",
      email: process.env.SEED_STAFF_EMAIL,
      startDate: "2024-01-08",
    });
  }

  console.log(`Seeded ${all.length} companies, owner and one staff account (see .env.local).`);

  // Optional: connect the local test mailboxes (run `npm run mail:test-server` first).
  if (process.argv.includes("--test-mailboxes")) {
    const { mailbox, mailboxAccess } = await import("../src/db/schema");
    const { seal } = await import("../src/lib/crypto-box");
    const { testMailboxes } = await import("./test-mailboxes");
    const pw = process.env.MAIL_TEST_PASSWORD;
    if (!pw) throw new Error("Set MAIL_TEST_PASSWORD in .env.local");
    for (const t of testMailboxes) {
      const values = {
        companyId: bySlug[t.company].id,
        address: t.address,
        displayName: t.displayName,
        shared: t.shared,
        host: "127.0.0.1",
        imapPort: t.imapPort,
        smtpPort: 1025,
        security: "none" as const,
        username: t.address,
        passwordEnc: seal(pw),
        signature: [bySlug[t.company].name, bySlug[t.company].address].join("\n"),
      };
      const [row] = await db.insert(mailbox).values(values).onConflictDoUpdate({ target: mailbox.address, set: values }).returning({ id: mailbox.id });
      if ("owner" in t) {
        await db
          .insert(mailboxAccess)
          .values({ mailboxId: row.id, userId: t.owner === "owner" ? ownerId : staffId })
          .onConflictDoNothing();
      }
    }
    console.log(`Connected ${testMailboxes.length} test mailboxes.`);
  }
  await closeDb();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
