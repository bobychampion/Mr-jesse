# Xanthos Group Hub

One private web app where Mr Jesse and his staff run Xanthos Farms, Xanthos Energy and Acilles International: email, website enquiries, documents, staff, messages, tax dates and clients. The full scope and build order are in [PLAN.md](PLAN.md).

**Status: weeks 1–4, 6 and 7 done.** Week 5 (website manager) was dropped on 5 December 2026: site changes are made by Collab Tech on request.
- Week 1 (core): sign-in, two-step sign-in, roles, company switcher, the Today screen and Settings.
- Week 2 (document vault): upload per company and category, expiry tracking, renewed copies kept as versions, staff see only shared documents, tender-pack ZIP with a PDF cover index, and renewals on Today.
- Week 3 (enquiries): the Farms and Energy contact forms post into the Hub; inbox with New → Contacted → Quoted → Won/Lost, hand-over to a person, notes timeline, spam filtering, and new enquiries on Today and in the menu.
- Week 4 (mail): company mailboxes (shared inboxes like info@ and personal ones) read and sent from inside the Hub, replies to enquiries from the company address, email alerts for new and handed-over enquiries, and document renewal reminders at 60, 30 and 7 days and on the day.

- Week 6 (staff and messages): staff directory per company (details, photo, next of kin, staff papers), Hub sign-ins given and taken away from the staff record, "has left" in one click; messaging with "All Xanthos", a channel per company and direct messages, files and photos, pinned announcements that everyone confirms, live updates, and email alerts when someone is offline. Birthdays, work anniversaries and announcements to read show on Today.

- Week 7 (tax and compliance calendar): PAYE, VAT, WHT, pension, company income tax, CAC annual return, ITF and NSITF for each company, with due dates the accountant checks and can change; mark each period filed with the date, amount, receipt number and the receipt itself; "not needed this time" for empty months; overdue and coming items on Today; email reminders 7 days before and on the day.

Clients (week 8) still shows a "Soon" placeholder.

## Stack

| Part | Choice |
|---|---|
| App | Next.js 16 (App Router, TypeScript), React 19, Tailwind 4 |
| Database | Postgres through Drizzle ORM. Locally: PGlite (Postgres in WASM, stored in `.data/pglite`), so no Postgres install is needed |
| Sign-in | Better Auth: email + password, optional two-step sign-in (authenticator app + backup codes). No public sign-up; accounts are created by an admin |
| Icons | lucide-react |

## Run it locally

```bash
npm install
cp .env.example .env.local      # then fill in the values (see below)
npm run db:migrate
npm run db:seed
npm run dev                     # http://localhost:3000
```

`.env.local` needs `BETTER_AUTH_SECRET` (any long random string) and the seed accounts: `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` (owner of all three companies) and `SEED_STAFF_EMAIL` / `SEED_STAFF_PASSWORD` (staff at Xanthos Energy only, for testing what staff can and cannot see). The seed accounts use `.test` addresses and are for development only.

> **PGlite is single-process.** Stop `npm run dev` before running any `db:*` or `reset-2fa` script. A lock file (`.data/pglite.lock`) makes a second process stop with a clear message instead of corrupting the database. This does not apply to a real Postgres server.
>
> `npm run db:reset` deletes everything in `.data`, including uploaded files.

### Scripts

| Script | What it does |
|---|---|
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Add the three companies and the test accounts (safe to re-run) |
| `npm run db:reset` | Delete the local database and start again |
| `npm run reset-2fa -- name@company.com` | Turn off two-step sign-in for someone who lost their phone and backup codes |
| `npm run typecheck` | TypeScript check |
| `npm run mail:test-server` | Local test mail server (development only, see Mail below) |
| `npm run db:seed -- --test-mailboxes` | Connect the local test mailboxes in the Hub |

## How it fits together

- `src/proxy.ts`: sends anyone without a session cookie to `/login`. This is only a fast first check.
- `src/lib/viewer.ts`: `getViewer()` is the real gate. Every page and server action calls it. It checks the session against the database, loads the person's companies and works out which company is in view (the `hub_company` cookie) and their role there. `requireRole()` blocks pages by role.
- `src/lib/nav.ts`: the sections, who can see each one and the build week it is planned for.
- `src/db/schema.ts`: Better Auth tables, `company`, `membership` (person × company × role) and `activity` (append-only log of who did what).
- `src/app/(auth)`: sign-in and two-step pages. `src/app/(hub)`: everything behind sign-in.

### Document vault

- `src/lib/documents.ts`: who may see and manage documents. Owner, admins and the accountant manage; staff see only documents marked "Staff can see this". Only owner and admins can archive.
- `src/lib/storage.ts`: files are saved under `STORAGE_DIR` (default `.data/files`), never in `/public`. The type is checked from the file's first bytes (PDF, JPG, PNG, WebP, Word, Excel), up to 20 MB.
- `src/app/api/files/[versionId]`: the only way to fetch a file. It checks access on every request. Downloads are written to the activity log.
- `src/app/api/documents/tender-pack`: builds the ZIP and its cover index (`src/lib/tender-pack.ts`).
- Nothing is deleted: a renewed copy becomes a new version, and "Archive" hides a document but keeps its files.

### Enquiries

- `src/app/api/public/enquiries`: the only public endpoint. The company websites post their contact forms here. Allowed origins are the company website addresses in the database (with and without `www.`) plus `ENQUIRY_EXTRA_ORIGINS` for local testing, and a website may only file enquiries for its own company.
- Spam guards: a hidden honeypot field, a minimum of 3 seconds between opening the page and sending, 5 messages per connection per 10 minutes, and messages with more than two links go to the Spam tab.
- Owner and admins see every enquiry in their companies and hand each one to a person. Anyone else sees only the enquiries handed to them. Only owner and admins can mark spam.
- Each website's form posts to the Hub when `PUBLIC_HUB_URL` is set in that site's environment (`.env.development` points at `http://localhost:3000` for local testing). Without it the forms keep their old email behaviour.
- **To try it locally:** run the Hub and a website dev server, then send the website's contact form.

### Mail

- Mail stays on the mail server (cPanel). The Hub reads it over IMAP (`src/lib/mail/imap.ts`, ImapFlow) and sends over SMTP (`src/lib/mail/smtp.ts`, Nodemailer); nothing is copied into the Hub's database, so webmail keeps working alongside it. One connection per mailbox is kept open for 5 minutes and reused.
- Sending adds the mailbox's signature and saves a copy in Sent (cPanel doesn't do that by itself). Replies keep the email thread; forwarding can include the original attachments.
- **Who can use a mailbox** (`src/lib/mail/access.ts`): a shared inbox, by the company's owner and admins plus anyone ticked in its settings; a personal mailbox, only by the people ticked. The owner does not see staff mailboxes unless ticked (PLAN §3.2 privacy rule). Using a mailbox means reading and sending.
- **Mailbox settings** (`/mail/settings`, owner and admins): the Hub signs in to check the address and password before saving. Passwords are encrypted with `MAIL_ENCRYPTION_KEY` (AES-256-GCM). Back that key up: without it every mailbox password must be entered again.
- Emails are shown in a sandboxed frame: their scripts never run, and pictures from the internet (often used to track opens) stay hidden until the reader clicks "Show pictures".
- **Alerts and reminders** (`src/lib/notify.ts`) go through `SYSTEM_SMTP_URL`, for example a `hub@` mailbox: new enquiry → owner and admins; enquiry handed over → that person; documents due and tax items due → owner, admins and accountant, one email per person listing everything due, each step sent once (`reminder_log`). Without `SYSTEM_SMTP_URL` they are skipped.
- **Scheduling:** `src/instrumentation.ts` calls `/api/cron/daily` every hour, 7am to 7pm Lagos time. Set `HUB_SCHEDULER=off` and call the route from a server cron with `Authorization: Bearer $CRON_SECRET` instead if preferred.
- **To try it locally:** `npm run mail:test-server` starts four test mailboxes (Energy and Farms `info@`, Mr Jesse's own, and the test staff member's own) on 127.0.0.1, with sample emails. Then stop `npm run dev`, run `npm run db:seed -- --test-mailboxes` and start it again. Mail to the test mailboxes lands in their inboxes; anything else (customers, alerts) is caught and listed at http://localhost:1080. Set `SYSTEM_SMTP_URL=smtp://hub:<MAIL_TEST_PASSWORD>@127.0.0.1:1025` to see alerts there too. The test mail is kept in `.data/mailtest`.

### Staff

- `src/lib/staff.ts`, `src/app/(hub)/staff`: the owner and each company's admins keep that company's staff records. Staff never see the directory or anyone's personal details. Photos and staff papers are served only through `/api/staff/…` after the same check, and every opening of a staff paper is logged.
- A staff record and a Hub sign-in are separate: not everyone on the payroll needs the Hub. **Give Hub access** on the record creates the account with a temporary password that is shown once (tell it to the person; they change it in Settings). Someone who already uses the Hub for another company keeps their password and simply gains the company. Admins can give the Staff and Accountant roles; only the owner can make admins.
- **Has left the company** marks the record as left and removes their Hub access to that company at once: membership, its mailboxes and, if it was their only company, every signed-in session. The record and papers are kept. **Reset password** gives a new temporary password and signs them out everywhere.
- Birthdays (optional field) and work anniversaries in the coming week show on Today for the owner and admins.

### Messages

- `src/lib/messages.ts`, `src/app/(hub)/messages`: "All Xanthos" (everyone), one channel per company (its members) and direct messages between two people who share a company. Who can read a channel follows company membership, so leaving a company removes its channel at once.
- **Announcements** (owner in All Xanthos; owner and admins in a company channel) are pinned, and everyone is asked to tap "I have read this". The author, the owner and admins see "Read by 3 of 7" and who hasn't read it yet. Announcements still to read show on Today.
- Files and photos up to 20 MB (same checks as documents), served only to people in the conversation. Authors can remove their own messages; the owner and admins can remove any in their channels.
- **Live updates:** `/api/messages/stream` (Server-Sent Events) tells each open Hub page when a conversation it can see changes, and the page refreshes its data. This needs one server process, as planned (PLAN §4). Behind a proxy, response buffering must be off for that path (the route sends `X-Accel-Buffering: no`; Caddy streams by default).
- **Email alerts** for direct messages and announcements go to people with no Hub page open (at most one per conversation every 30 minutes for direct messages). Ordinary channel chat sends no email.

### Tax and compliance

- `src/lib/compliance-meta.ts`: the starting obligations and the date rules. Monthly items are due on a day of the next month, quarterly on a day of the month after the quarter, yearly on a day and month of the next year (2026 accounts → June 2027). A day past a month's end becomes its last day.
- `src/lib/compliance.ts`, `src/app/(hub)/compliance`: owner, admins and the accountant only. A company gets the starting obligations the first time anyone opens the calendar (or the hourly job runs); after that they are only changed or switched off, never re-added. Items are created from the day an obligation was added until 75 days ahead, so nothing from before the Hub shows as overdue.
- **The starting dates are not confirmed.** The 2025 tax reforms and the move from FIRS to the Nigeria Revenue Service changed some rules, so every obligation starts "to check" and the calendar shows a banner until the accountant ticks each one in **Dates and obligations**. Changing a date moves the items not yet filed; filed ones keep theirs. How often something is due can't change once items exist (switch it off and add a new one).
- Receipts are stored like documents (same type and size checks) and served only through `/api/compliance/[id]/proof` to the same people.
- **Reminders:** 7 days before and on the due date (or the first run after), one email per person (owner, admins, accountant) listing everything due, each step sent once (`reminder_log`, kind `obligation`).

### Websites and domains

- `src/lib/sites.ts`, `src/app/(hub)/websites`: owner and admins only. **Read-only**: the Hub never logs in to Namecheap or cPanel. Content changes and renewals are still done by Collab Tech (the website manager was dropped on 2026-12-05).
- The three domains are loaded the first time the page opens (only into an empty list, so removed ones stay removed).
- Each check reads public information: does `https://<domain>` answer (one retry), the padlock (certificate end date and issuer), DNS (server IP, MX, SPF, DKIM selector `default` as cPanel uses, DMARC) and the domain's expiry from its registry over RDAP (server list from IANA, asked at most once a day). If the system DNS servers don't answer direct lookups (this dev PC points at 127.0.0.1), it falls back to 1.1.1.1 and 8.8.8.8; `SITE_DNS_SERVERS` sets them outright.
- The hourly job checks every site not checked in the last 50 minutes. **Check now** on the page checks all of them at once.
- **Alerts** (owner and admins): "website down" after two failed checks in a row, then "back up" when it answers again. Domain and hosting renewals at 60, 30 and 7 days and on the day; the padlock only within 7 days of ending, because AutoSSL normally renews it. Sites on the same hosting plan and date get one hosting line (`reminder_log`, kinds `site_domain`, `site_hosting`, `site_ssl`).
- The hosting renewal date has to be typed in from the Namecheap dashboard, because the Hub can't read it.

### Roles

| Role | Sees |
|---|---|
| Owner | Every section in every company, plus the "All companies" view |
| Admin | Every section, for the companies they are admin of |
| Accountant | Today, Mail, Enquiries handed to them, Documents, Messages, Tax & compliance, Settings |
| Staff | Today, Mail, Enquiries handed to them, Documents (shared ones), Messages, Settings |

A person can have different roles in different companies. With "All companies" in view, they get their highest role.

## Production

Set `DATABASE_URL=postgres://…` and the app uses node-postgres instead of PGlite. Planned host: a small VPS at `hub.xanthosfarms.com` behind HTTPS (see PLAN.md §4). Set `BETTER_AUTH_URL` to the public address (links in alert emails use it).

For mail: set `MAIL_ENCRYPTION_KEY` (and back it up), `SYSTEM_SMTP_URL` and `SYSTEM_MAIL_FROM`. Connect each company mailbox in Mailbox settings with its cPanel address and password; set `MAIL_DEFAULT_HOST` to the hosting server's own name (Namecheap: `server265.web-hosting.com`), whose certificate is valid for every domain on the account; SSL with ports 993 and 465 is filled in for you. All three domains (xanthosfarms.com, xanthosenergy.org, acilles.org) are on that cPanel account.
