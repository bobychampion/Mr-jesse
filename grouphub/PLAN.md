# Xanthos Group Hub: build plan

One private web app where Mr Jesse and his staff run **Xanthos Farms**, **Xanthos Energy** and **Acilles International**: email, websites and enquiries, company documents, staff, internal messages, tax reminders and clients.

- **Status:** approved 5 December 2026, as part of the ₦1,050,000 package.
- **Hub budget:** ₦900,000 before the 30% discount.
- **Prepared by:** Aghogho Champion, Collab Tech Innovation.

---

## 0. Rework for cheap hosting (6 December 2026)

The Hub was reshaped so it runs on free plans instead of a VPS. This section overrides the rest of the plan where they differ.

- **Removed:** internal messaging (§3.6), live updates, notification emails, and file storage in the Hub. Files stay in the company's Google Drive; the Hub keeps Drive links and shows Drive's preview.
- **Kept, one email a day:** a daily digest to owner, admins and accountant with documents to renew, tax dates, and domain, hosting and padlock renewals.
- **Back in:** the website manager (§3.3), done cheaply. The Hub edits each site's `src/data/editable.json` (taglines, contact details, notice banner, news) by committing to GitHub; Netlify rebuilds the site.
- **Added, the "digital office":** Tasks, a shared Calendar, Leave requests and approvals, Clients and contracts (§3.8, now built) and a Company files room showing each company's Drive folder.
- **Later, if wanted:** equipment register, petty cash.
- **Hosting:** Netlify free plan (serverless functions and a scheduled daily job) plus Neon free Postgres. §4 and §8 are updated below.

---

## 1. Ground rules

1. **Simple first.** Mr Jesse is new to digital tools, so every screen must make sense without training. Use plain words, big buttons and one main action per screen.
2. **Not an ERP.** There is no accounting, payroll, inventory or procurement. Each module does a few things well, and anything bigger is quoted as an upgrade later.
3. **Phone first.** Mr Jesse will mostly use his phone, so every screen must work at 375 px wide.
4. **One login, three companies.** A company switcher sits at the top. The owner sees everything; staff see only their own company.
5. **Managed for him.** We host it, back it up, update it and support it. He only logs in.

---

## 2. What Mr Jesse sees when he logs in

The **Today** screen is one page that answers "what needs my attention?":

| Card | Example |
|---|---|
| Renewals due | "Tax Clearance for all 3 companies expires in 26 days" |
| Tax and compliance due | "VAT returns due 21 Dec: Farms, Energy" |
| New website enquiries | "4 new: 3 Energy (waste quote), 1 Farms (palm oil)" |
| Unread email | Count per mailbox, tap to open |
| Team messages | Latest announcements and unread chats |
| Contracts ending soon | Contracts that end within 60 days |

Every card links straight to the item. The company switcher filters every card.

---

## 3. Modules and scope

The ₦ amounts are the line items from the approved quote, before the discount.

### 3.1 Core (₦160k)
- **Companies:** the three companies, each with name, RC number, logo, address and colours.
- **Users and roles:**
  - **Owner:** Mr Jesse, everything in all companies.
  - **Company admin:** everything in one company.
  - **Staff:** their own mail, messages, profile and assigned items.
  - **Accountant:** documents and tax, read and update.
- **Sign-in:**
  - Email and password, plus a 6-digit authenticator code (2FA) required for Owner and admins.
  - "Forgot password" by email.
- **Today** dashboard, notification centre, and email digests of reminders (daily or weekly, set per user).
- **Activity log:** who did what and when; read-only, owner only.

### 3.2 Email in one place (₦120k)
- Connects to each **cPanel mailbox** over IMAP/SMTP.
- **Mailboxes:**
  - Shared inboxes: `info@` for each company.
  - Each user's own mailbox, such as `jessie.ameri@xanthosfarms.com`.
  - The owner sees the shared inboxes plus his own mailboxes.
  - Staff mailboxes stay private to the staff member. This is a privacy rule; agree it with Mr Jesse.
- **Features:** inbox, read, reply, forward, compose, attachments, search (sender and subject), and "send as" any mailbox the user may use, with the company signature added automatically.
- **Out of scope:** calendar, rules and filters, and full offline sync. Webmail stays available as a fallback.
- **Prerequisite:** Energy and Acilles must move from Gmail to domain email on cPanel (see §7).

### 3.3 Websites and enquiries (₦110k)
- **Enquiries:**
  - All three websites' contact forms post to the Hub instead of Web3Forms or `mailto:`.
  - Each enquiry lands in an **Enquiries** inbox, tagged by company and enquiry type, and the right person gets an email alert.
  - Status flow: New → Contacted → Quoted → Won/Lost. An enquiry can be turned into a client in one tap (3.7).
- **Content editing and Publish: dropped (decided 2026-12-05).** There is no website manager in the Hub. Changes to the sites (phones, photos, news) are made by Collab Tech on request and uploaded to cPanel.

### 3.4 Document vault (₦100k)
- Upload per company, with categories:
  - CAC
  - Tax (NRS)
  - PenCom
  - NSITF
  - ITF
  - BPP
  - COREN and professional
  - HSE
  - Contracts
  - Bank references
  - Insurance
  - Other
- **Fields:** title, issuing body, number, issue date, **expiry date**, file, and notes. When a renewed copy is uploaded, the old version is kept.
- **Renewal reminders:** 60, 30 and 7 days before expiry, and on the day.
- **Tender pack:** tick the documents, enter the tender name, and download one ZIP with a cover index.
- **Access:** the owner and admins manage; staff view only what is shared with them.

### 3.5 Staff (₦110k)
- **Staff directory per company:**
  - Name, photo, role, department, phone and work email.
  - Start date, next of kin, and staff documents (CV, ID, certificates).
- **Status:** active or exited. Exiting someone removes their Hub access in one click.
- **Birthdays and work anniversaries** on the Today screen. This is optional; ask Mr Jesse.
- **Out of scope:** payroll, appraisals and attendance. Leave requests are a possible upgrade.

### 3.6 Internal messaging (₦90k)
- **Channels:** one per company, plus "All Xanthos" for group-wide announcements.
- Direct messages between staff.
- File and photo sharing.
- Announcements can be pinned and need "read" confirmation, so the owner sees who has read them.
- Live updates without refreshing the page, and an email alert when someone is offline.

### 3.7 Tax and compliance calendar (₦70k)
- **Preloaded obligation templates per company:**

  | Obligation | Default due date |
  |---|---|
  | PAYE | 10th monthly |
  | VAT | 21st monthly |
  | WHT | 21st monthly |
  | Pension | 7 days after salary |
  | Company income tax | Annual |
  | CAC annual return | Annual |
  | ITF contribution | Annual |
  | NSITF | Annual |

- **Templates must be confirmed with the company's accountant.** The 2025 tax reforms and the move to the NRS changed some rules, so every template is editable.
- Each due item has: mark filed, upload proof, and add the amount paid. Overdue items stay red on the Today screen.
- **Out of scope:** calculating tax, filing on the NRS portal and e-invoicing. These are possible upgrades.

### 3.8 Clients and contracts (₦90k)
- **Clients:** organisations and contact people, linked to a company.
- **Contracts:** title, client, value (₦), start and end dates, status and the contract files, linked from the document vault.
- **Timeline per client:** enquiries, emails and contracts in one place.
- **Out of scope:** invoicing and payments.

### 3.9 Training and setup (₦50k)
- Load existing documents, staff and certificates.
- **Training sessions:**
  - One for Mr Jesse, in person or by video call.
  - One for each company's admin.
- A 2-page illustrated guide, styled like the existing staff email guide.

---

## 4. Technology

The recommendation is **TypeScript end to end**, so the Hub matches how the three Astro sites are already built.

| Part | Choice | Why |
|---|---|---|
| App | **Next.js (App Router) + React + Tailwind**, shadcn/ui components | One codebase for screens and API; strong ecosystem |
| Database | **PostgreSQL** | Reliable, free, handles everything here |
| Data access | Drizzle ORM + migrations | Typed queries, simple migrations |
| Auth | Better Auth (email/password + TOTP 2FA) | Self-hosted, no per-user fees |
| Email | ImapFlow (read) + Nodemailer (send) to cPanel mailboxes | Works with the email he already pays for |
| Background jobs | One Netlify scheduled function each morning | Website checks and the daily digest; no extra service |
| Files | The company's Google Drive; the Hub stores links | No storage bill; Drive handles sharing and backup |
| Hosting | Netlify free plan (app) + Neon free plan (Postgres) | No server to pay for or maintain (changed 6 Dec 2026; was a VPS) |
| Address | `hub.xanthosfarms.com` (or a group domain if he buys one) | No extra domain cost |

**Alternative:** if you would rather build in PHP, **Laravel with the Filament admin panel** builds the record-heavy modules (documents, staff, clients and tax) faster. It is weaker for the live chat and the mail client.

### Security and data protection
- HTTPS only.
- Passwords hashed. Stored mailbox passwords are encrypted with a server key, never in plain text.
- 2FA for Owner and admins, and sign-in alerts for new devices.
- Role checks on every request, so each company's records stay inside that company.
- Daily off-site backups, with a test restore every quarter.
- Staff personal data handled in line with the **Nigeria Data Protection Act 2023**: collect only what is needed and remove it when someone leaves.
- The activity log cannot be edited.

---

## 5. Data model (first cut)

```
company(id, name, short_name, rc, logo, colours, website_url)
user(id, name, email, phone, password_hash, totp_secret, status)
membership(user_id, company_id, role)                    -- owner | admin | staff | accountant
mailbox(id, company_id, address, imap/smtp host, enc_password, shared bool)
mailbox_access(mailbox_id, user_id, can_send)
mail_message(id, mailbox_id, uid, folder, from, to, subject, date, flags, snippet)   -- cache; bodies fetched on open
enquiry(id, company_id, site, type, name, org, email, phone, message, status, assigned_to, created_at)
site_content(company_id, key, json, updated_by, updated_at)
site_publish(id, company_id, status, log, started_at, finished_at)
document(id, company_id, category, title, issuer, number, issued_on, expires_on, current_version_id, shared bool)
document_version(id, document_id, file_path, uploaded_by, uploaded_at)
staff(id, company_id, user_id?, name, role, department, phone, email, start_date, next_of_kin, status)
staff_file(id, staff_id, kind, file_path)
channel(id, company_id?, name, kind)                     -- company | group | direct
message(id, channel_id, author_id, body, file_path?, pinned, created_at)
message_read(message_id, user_id, read_at)
obligation_template(id, company_id, name, frequency, due_rule, notes)
obligation(id, template_id, period, due_on, status, amount, proof_path, filed_by, filed_on)
client(id, company_id, name, kind, address, notes)
client_contact(id, client_id, name, role, email, phone)
contract(id, company_id, client_id, title, value_ngn, starts_on, ends_on, status)
reminder(id, kind, ref_id, due_at, sent_at)
activity(id, user_id, company_id, action, target, at)
```

---

## 6. Build order

These match the approved phases. Documents moves up because of the year-end renewals (see §7).

| Week | Work | Shows Mr Jesse |
|---|---|---|
| 1 | Server, domain, sign-in, roles, companies, Today shell | He can log in on his phone |
| 2 | **Document vault and renewal reminders**; load all three companies' certificates | Renewals for 31 Dec flagged |
| 3 | Enquiries: website forms post to the Hub | Energy site enquiries arrive in the Hub |
| 4–5 | Email module (shared inboxes first, then personal mailboxes) | Reads and sends company email in the Hub |
| ~~5~~ | ~~Website content editing and Publish~~ (dropped 2026-12-05) | |
| **End of Phase 1** | Websites + core + email + documents | |
| 6 | Staff directory; messaging channels and announcements | Posts a group announcement |
| 7 | Tax and compliance calendar, with templates checked by the accountant | Sees the December VAT and PAYE dates |
| **End of Phase 2** | Staff + messaging + tax | |
| 8 | Clients and contracts; enquiry → client | Sees a client timeline |
| 8–9 | Data loading, training, guide, fixes, handover | Signs off → balance invoice (₦525,000) |

The Acilles website runs alongside weeks 1–3, using the Energy site as the template.

---

## 7. Needed from Mr Jesse (in order)

1. **Deposit** (invoice XG-HUB-2026-001) to start.
2. **Domains:**
   - Done (2026-12-05): `xanthosfarms.com`, `xanthosenergy.org` and `acilles.org`, all on Namecheap cPanel hosting (server265.web-hosting.com).
   - Hub hosting: Netlify and Neon free plans (no VPS needed since the 6 Dec 2026 rework).
3. **Email accounts:** a list per company of who needs an address. Energy and Acilles move off Gmail onto domain email.
4. **Certificates:** current scans for all three companies. Every certificate we have seen **expires 31 December 2026**, so renewals for 2027 should start now.
5. **Acilles CAC status:** the July 2026 CAC report shows Acilles as **INACTIVE**, likely because annual returns are unfiled, and its RC numbers are inconsistent. Raise this with him privately; it needs a company secretary before Acilles bids for work.
6. **Accountant contact:** to confirm the tax calendar templates.
7. **Admins:** one admin per company, and the staff list for each company.

---

## 8. Running costs (yearly, paid to providers at cost; already quoted at about ₦624k)

- Domains and ID protection
- cPanel hosting for the three sites
- SSL certificates
- **Hub hosting:** Netlify and Neon free plans, ₦0 (was a VPS at about ₦360k). Paid tiers only if usage outgrows them (Netlify Pro about $19/month, Neon Launch from about $5/month)
- Transactional email for reminders and alerts, about ₦60k

The exact figures are confirmed with him before each purchase.

---

## 9. Risks and how we handle them

| Risk | Mitigation |
|---|---|
| Email client grows into a big job | Fixed scope (§3.2); webmail stays as fallback; extras quoted |
| Low adoption by staff | Phone-first, Today screen, short training, admin per company |
| Tight budget (₦630k net for the Hub after discount) | Basic version of each module; no custom design per screen; upgrades priced separately |
| cPanel IMAP limits or throttling | Cache headers in Postgres, fetch bodies on demand, sync every few minutes |
| Data loss | Daily off-site backups and quarterly restore test |
| Tax rules change | Templates are editable; accountant signs off |

---

## 10. Possible paid upgrades after handover

- Leave requests and approvals
- Simple invoicing
- NRS e-invoicing link
- Payroll export
- Asset and equipment register, including the leased plant
- Site and field reports with photos
- Waste consignment tracking for Energy
- Mobile app (installable web app)
- EUDR traceability for Farms
