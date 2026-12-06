# Xanthos Group Hub

The digital office for Mr Jesse and his staff at Xanthos Farms, Xanthos Energy and Acilles International: company email, the three websites and their enquiries, tasks, a shared calendar, leave, clients and contracts, company files in Google Drive, staff records and tax dates. The original scope is in [PLAN.md](PLAN.md); §0 there records the 6 December 2026 rework.

**Built to host for almost nothing:** Netlify's free plan runs the app (serverless functions) and Neon's free plan holds the database. Files live in the company's Google Drive, not in the Hub, and there is no live chat or always-on server.

## What's in it

The menu is laid out like an office:

| Room | Sections |
|---|---|
| Front office | **Today** (your tasks, this week, what needs attention, recent activity), **Tasks** (To do / Doing / Done board per company), **Calendar** (meetings plus every deadline the Hub knows: tasks, tax, renewals, leave, contract ends) |
| Mail room | **Mail** (company mailboxes over IMAP/SMTP), **Enquiries** (from the website contact forms) |
| Records | **Company files** (each company's Google Drive folder, shown inside the Hub), **Certificates** (expiry tracking, tender pack), **Clients** (people, contracts, linked enquiries) |
| People | **Staff** (directory and papers), **Leave** (request, approve, who is away) |
| Admin | **Tax & compliance**, **Websites** (edit site content, domain and hosting checks), **Settings** |

Dropped in the rework: internal messages, live updates, notification emails (other than the daily digest), and file uploads.

## Stack

| Part | Choice |
|---|---|
| App | Next.js 16 (App Router, TypeScript), React 19, Tailwind 4 |
| Database | Postgres through Drizzle ORM. Production: Neon. Locally: PGlite (Postgres in WASM, stored in `.data/pglite`), so no Postgres install is needed |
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
> `npm run db:reset` deletes everything in `.data`.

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
- `src/lib/nav.ts`: the menu rooms and sections, and who can see each one.
- `src/db/schema.ts`: every table. `membership` is person × company × role; `activity` is the append-only log of who did what.
- `src/app/(auth)`: sign-in and two-step pages. `src/app/(hub)`: everything behind sign-in.

### Certificates (document vault)

- `src/lib/documents.ts`: who may see and manage certificates. Owner, admins and the accountant manage; staff see only those marked "Staff can see this". Only owner and admins can archive.
- Each certificate is a record (company, category, number, expiry) with the scan kept in Google Drive. A renewed copy becomes a new version with its own Drive link; old versions are kept.
- **Tender pack** (`src/app/api/documents/tender-pack`, `src/lib/tender-pack.ts`): pick the certificates a tender needs and download a one-page PDF index; each title is a clickable link to the file in Drive.

### Tasks, calendar and leave

- `src/lib/tasks.ts`, `src/app/(hub)/tasks`: each task belongs to a company, can be given to a person, have a due date, be marked urgent and link back to what it is about (an enquiry, a certificate, a client). Owner and admins see and change every task in their companies; others see tasks given to them or made by them, and unassigned ones they can take. Done tasks stay on the board for 14 days.
- `src/lib/calendar.ts`, `src/app/(hub)/calendar`: a month grid (a day list on phones). Meetings and events are added by hand; everything else is read from the other sections, so nothing is entered twice.
- `src/lib/leave.ts`, `src/app/(hub)/leave`: anyone asks for annual, sick, casual, maternity/paternity or other leave; the company's owner and admins approve or decline (with a reason). Working days skip weekends; public holidays are not counted automatically.

### Clients and company files

- `src/lib/clients.ts`, `src/app/(hub)/clients`: owner and admins. A client has people, contracts (value, dates, status, Drive link to the signed copy) and the website enquiries linked to it. An enquiry can be turned into a client in one click. Contracts ending within 60 days show on Clients, Today and the Calendar.
- `src/app/(hub)/files`: each company's Google Drive folder, embedded. The Hub only stores the folder link; who can open what is managed by Drive sharing. Owner and admins set the link.

### Google Drive links

`src/lib/drive.ts` accepts only `https://drive.google.com/…` and `https://docs.google.com/…` links. Certificates, renewed copies, staff papers, tax receipts and contracts all store a Drive link; the Hub shows Drive's own preview. Share each file (or the company folder) with the people who need it in Drive.

### Enquiries

- `src/app/api/public/enquiries`: the only public endpoint. The company websites post their contact forms here. Allowed origins are the company website addresses in the database (with and without `www.`) plus `ENQUIRY_EXTRA_ORIGINS` for local testing, and a website may only file enquiries for its own company.
- Spam guards: a hidden honeypot field, a minimum of 3 seconds between opening the page and sending, 5 messages per connection per 10 minutes (counted in the database, so it works on serverless), and messages with more than two links go to the Spam tab.
- Owner and admins see every enquiry in their companies and hand each one to a person. Anyone else sees only the enquiries handed to them. Only owner and admins can mark spam.
- Each website's form posts to the Hub when `PUBLIC_HUB_URL` is set in that site's environment (`.env.development` points at `http://localhost:3000` for local testing). Without it the forms keep their old email behaviour.
- **To try it locally:** run the Hub and a website dev server, then send the website's contact form.

### Mail

- Mail stays on the mail server (cPanel). The Hub reads it over IMAP (`src/lib/mail/imap.ts`, ImapFlow) and sends over SMTP (`src/lib/mail/smtp.ts`, Nodemailer); nothing is copied into the Hub's database, so webmail keeps working alongside it. Locally one connection per mailbox is kept open for 5 minutes and reused; on Netlify (serverless) each request opens and closes its own.
- Attachments are limited to 4.5 MB per email in total (the serverless request limit). Sending adds the mailbox's signature and saves a copy in Sent (cPanel doesn't do that by itself). Replies keep the email thread; forwarding can include the original attachments.
- **Who can use a mailbox** (`src/lib/mail/access.ts`): a shared inbox, by the company's owner and admins plus anyone ticked in its settings; a personal mailbox, only by the people ticked. The owner does not see staff mailboxes unless ticked (PLAN §3.2 privacy rule). Using a mailbox means reading and sending.
- **Mailbox settings** (`/mail/settings`, owner and admins): the Hub signs in to check the address and password before saving. Passwords are encrypted with `MAIL_ENCRYPTION_KEY` (AES-256-GCM). Back that key up: without it every mailbox password must be entered again.
- Emails are shown in a sandboxed frame: their scripts never run, and pictures from the internet (often used to track opens) stay hidden until the reader clicks "Show pictures".
- **Daily digest** (`src/lib/digest.ts`) goes through `SYSTEM_SMTP_URL`, for example a `hub@` mailbox: one email a day per person with everything due (documents to renew, tax and compliance items, domains, hosting and padlocks), each step sent once (`reminder_log`). Without `SYSTEM_SMTP_URL` it is skipped. There are no other alert emails.
- **Scheduling:** on Netlify, `netlify/functions/daily.mts` runs at 07:00 Lagos time. It calls `/api/cron/daily?part=sites` once per website (each call checks one site, so no call runs long), then `?part=digest`, with `Authorization: Bearer $CRON_SECRET`. On any other host, call the same route from a cron.
- **To try it locally:** `npm run mail:test-server` starts four test mailboxes (Energy and Farms `info@`, Mr Jesse's own, and the test staff member's own) on 127.0.0.1, with sample emails. Then stop `npm run dev`, run `npm run db:seed -- --test-mailboxes` and start it again. Mail to the test mailboxes lands in their inboxes; anything else (customers, alerts) is caught and listed at http://localhost:1080. Set `SYSTEM_SMTP_URL=smtp://hub:<MAIL_TEST_PASSWORD>@127.0.0.1:1025` to see the digest there too. The test mail is kept in `.data/mailtest`.

### Staff

- `src/lib/staff.ts`, `src/app/(hub)/staff`: the owner and each company's admins keep that company's staff records. Staff never see the directory or anyone's personal details. Staff papers (contract, ID, CV) stay in Google Drive; the record keeps a label and the Drive link. No photos are stored.
- A staff record and a Hub sign-in are separate: not everyone on the payroll needs the Hub. **Give Hub access** on the record creates the account with a temporary password that is shown once (tell it to the person; they change it in Settings). Someone who already uses the Hub for another company keeps their password and simply gains the company. Admins can give the Staff and Accountant roles; only the owner can make admins.
- **Has left the company** marks the record as left and removes their Hub access to that company at once: membership, its mailboxes and, if it was their only company, every signed-in session. The record and papers are kept. **Reset password** gives a new temporary password and signs them out everywhere.
- Birthdays (optional field) and work anniversaries in the coming week show on Today for the owner and admins.

### Tax and compliance

- `src/lib/compliance-meta.ts`: the starting obligations and the date rules. Monthly items are due on a day of the next month, quarterly on a day of the month after the quarter, yearly on a day and month of the next year (2026 accounts → June 2027). A day past a month's end becomes its last day.
- `src/lib/compliance.ts`, `src/app/(hub)/compliance`: owner, admins and the accountant only. A company gets the starting obligations the first time anyone opens the calendar (or the daily job runs); after that they are only changed or switched off, never re-added. Items are created from the day an obligation was added until 75 days ahead, so nothing from before the Hub shows as overdue.
- **The starting dates are not confirmed.** The 2025 tax reforms and the move from FIRS to the Nigeria Revenue Service changed some rules, so every obligation starts "to check" and the calendar shows a banner until the accountant ticks each one in **Dates and obligations**. Changing a date moves the items not yet filed; filed ones keep theirs. How often something is due can't change once items exist (switch it off and add a new one).
- Receipts stay in Google Drive; marking an item filed keeps the Drive link and shows a preview.
- **Reminders:** 7 days before and on the due date, in the daily digest (owner, admins, accountant).

### Websites

- `src/lib/sites.ts`, `src/app/(hub)/websites`: owner and admins only. The Hub never logs in to Namecheap or cPanel.
- **Edit website** (`src/lib/site-content.ts`): each site keeps the text the Hub can change in `src/data/editable.json` (taglines, contact details, a notice banner and news posts for Farms and Energy). Saving commits that file (and any news photo, JPG/PNG/WebP up to 3 MB, in `public/uploads/news/`) to GitHub with the editor's name in the message; Netlify then rebuilds that one site, usually within two minutes. Set `GITHUB_TOKEN` (fine-grained, **Contents: read and write** on this repository only), `GITHUB_REPO` and `GITHUB_BRANCH`. Locally, `SITES_LOCAL_DIR=..` edits the folders on disk instead.
- Acilles: only contact details and taglines for now; its news page and banner wait for its redesign.
- **Checks** read public information: does `https://<domain>` answer, the padlock (certificate end date), DNS (IP, MX, SPF, DKIM, DMARC) and the domain's expiry over RDAP. They run every morning, one site per call; **Check now** checks them at once. `SITE_DNS_SERVERS` sets DNS servers outright.
- Renewals (domain and hosting at 60, 30 and 7 days and on the day; the padlock within 7 days) go in the daily digest. Sites on the same hosting plan get one hosting line. The hosting renewal date is typed in from the Namecheap dashboard.

### Users and the superadmin

- There is exactly one **superadmin** (`user.superadmin`, enforced by a partial unique index). It is made by `npm run create-superadmin`, never in the app.
- **Users** (`src/app/(hub)/users`, superadmin only): create an account with a role per company (no access, staff, accountant, company admin or owner) and a temporary password shown once; change someone's name, email and roles; reset a password; turn off two-step sign-in. Setting every company to "No access" locks the person out and signs them out. All of it goes in the activity log.
- The superadmin's own password and two-step sign-in are managed in Settings like anyone else's. Nobody, including owners and admins, can change the superadmin's account from Staff or Users.
- Owners and admins can still give Hub access from a staff record, as before.

### Roles

| Role | Sees |
|---|---|
| Superadmin | One account only. Owner of every company without being a member (so it never shows in staff lists or "give to" menus), plus the **Users** page |
| Owner | Every section in the companies they own, plus the "All companies" view |
| Admin | Every section, for the companies they are admin of |
| Accountant | Today, Tasks, Calendar, Mail, Enquiries handed to them, Company files, Certificates, Leave, Tax & compliance, Settings |
| Staff | Today, Tasks, Calendar, Mail, Enquiries handed to them, Company files, Certificates (shared ones), Leave, Settings |

A person can have different roles in different companies. With "All companies" in view, they get their highest role.

## Hosting (Netlify + Neon)

1. **Neon** (free plan): create a project in **AWS US East 2 (Ohio)**, next to where Netlify's free plan runs functions (every page makes several database calls, so distance matters more than distance to Lagos). Copy the **pooled** connection string (host contains `-pooler`). That is `DATABASE_URL`.
2. **Netlify**: new site from this repository, base directory `grouphub`. `netlify.toml` sets the build (`npm run build:netlify`, which applies migrations, then builds), Node 22, security headers and a build skip when nothing in `grouphub/` changed.
3. Environment variables on the Netlify site: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (the public address, e.g. `https://hub.xanthosfarms.com`), `MAIL_ENCRYPTION_KEY` (back it up), `MAIL_DEFAULT_HOST`, `SYSTEM_SMTP_URL`, `SYSTEM_MAIL_FROM`, `CRON_SECRET`, and for the website manager `GITHUB_TOKEN`, `GITHUB_REPO`, `GITHUB_BRANCH`. See `.env.example`.
4. Add the domain `hub.xanthosfarms.com` in Netlify and point a CNAME at the site.
5. First sign-in: from a PC, in the `grouphub` folder, create the superadmin once:
   ```powershell
   $env:DATABASE_URL="<Neon string>"; $env:SUPERADMIN_EMAIL="you@example.com"; $env:SUPERADMIN_NAME="Your Name"; npm run create-superadmin
   ```
   It applies any pending migrations, adds the three companies if missing, and prints a temporary password once. Sign in, change it in Settings, turn on two-step sign-in, then create everyone else (Mr Jesse as owner first) on the **Users** page.

**Limits to know:** each request must finish in about 10 seconds and carry under 6 MB, so mail attachments are capped at 4.5 MB in total, and website checks run one site per call. Neon's free compute sleeps when idle; the first page after a quiet spell takes a second or two longer.

For mail: connect each company mailbox in Mailbox settings with its cPanel address and password; set `MAIL_DEFAULT_HOST` to the hosting server's own name (Namecheap: `server265.web-hosting.com`), whose certificate is valid for every domain on the account. All three domains (xanthosfarms.com, xanthosenergy.org, acilles.org) are on that cPanel account.
