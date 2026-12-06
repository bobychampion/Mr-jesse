import { pgTable, pgEnum, text, timestamp, boolean, integer, bigint, index, uniqueIndex, jsonb, date, type AnyPgColumn } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at").notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ------------------------------------------------------------------ */
/* Authentication (tables required by Better Auth + two-factor plugin) */
/* ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  /**
   * The one superadmin: owner-level access to every company without being a
   * member, plus the Users page. The partial unique index allows only one.
   */
  superadmin: boolean("superadmin").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [uniqueIndex("user_one_superadmin").on(t.superadmin).where(sql`${t.superadmin}`)]);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const twoFactor = pgTable(
  "two_factor",
  {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    verified: boolean("verified").default(true),
    failedVerificationCount: integer("failed_verification_count").default(0),
    lockedUntil: timestamp("locked_until"),
  },
  (t) => [index("two_factor_user_idx").on(t.userId), index("two_factor_secret_idx").on(t.secret)],
);

/* ------------------------------------------------------------------ */
/* Group structure                                                     */
/* ------------------------------------------------------------------ */

export const company = pgTable("company", {
  id: id(),
  slug: text("slug").notNull().unique(), // farms | energy | acilles
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  rc: text("rc"),
  address: text("address"),
  websiteUrl: text("website_url"),
  /** Brand accent colour, e.g. #143F2A */
  colour: text("colour").notNull().default("#334155"),
  /** Path under /public, e.g. /brand/farms.svg */
  logo: text("logo"),
  /** The company's shared Google Drive folder, where its files live. */
  driveFolderUrl: text("drive_folder_url"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const roleEnum = pgEnum("role", ["owner", "admin", "staff", "accountant"]);

export const membership = pgTable(
  "membership",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    role: roleEnum("role").notNull().default("staff"),
    jobTitle: text("job_title"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("membership_user_company_uq").on(t.userId, t.companyId), index("membership_company_idx").on(t.companyId)],
);

/** Append-only record of who did what. Never updated or deleted by the app. */
export const activity = pgTable(
  "activity",
  {
    id: id(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    companyId: text("company_id").references(() => company.id, { onDelete: "set null" }),
    action: text("action").notNull(), // e.g. "auth.sign_in", "document.upload"
    target: text("target"),
    meta: jsonb("meta"),
    at: timestamp("at").notNull().defaultNow(),
  },
  (t) => [index("activity_at_idx").on(t.at), index("activity_company_idx").on(t.companyId)],
);

/* ------------------------------------------------------------------ */
/* Document vault (week 2)                                             */
/* ------------------------------------------------------------------ */

export const documentCategoryEnum = pgEnum("document_category", [
  "cac",
  "tax",
  "pencom",
  "nsitf",
  "itf",
  "bpp",
  "professional",
  "hse",
  "contract",
  "bank",
  "insurance",
  "other",
]);

export const document = pgTable(
  "document",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "restrict" }),
    category: documentCategoryEnum("category").notNull(),
    title: text("title").notNull(),
    issuer: text("issuer"),
    number: text("number"),
    issuedOn: date("issued_on"),
    /** Null for papers that never expire, e.g. the CAC certificate of incorporation. */
    expiresOn: date("expires_on"),
    notes: text("notes"),
    /** Visible to staff as well as managers. */
    shared: boolean("shared").notNull().default(false),
    currentVersionId: text("current_version_id").references((): AnyPgColumn => documentVersion.id, { onDelete: "set null" }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    archivedAt: timestamp("archived_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("document_company_idx").on(t.companyId), index("document_expires_idx").on(t.expiresOn)],
);

/** Every uploaded file is kept. A renewal adds a version; it never replaces the old file. */
export const documentVersion = pgTable(
  "document_version",
  {
    id: id(),
    documentId: text("document_id")
      .notNull()
      .references((): AnyPgColumn => document.id, { onDelete: "cascade" }),
    /** Google Drive link to the scan. The file itself lives in Drive. */
    driveUrl: text("drive_url").notNull(),
    /** The dates printed on this copy, so old versions keep their own validity. */
    issuedOn: date("issued_on"),
    expiresOn: date("expires_on"),
    uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
    uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  },
  (t) => [index("document_version_doc_idx").on(t.documentId)],
);

/* ------------------------------------------------------------------ */
/* Website enquiries (week 3)                                          */
/* ------------------------------------------------------------------ */

export const enquiryStatusEnum = pgEnum("enquiry_status", ["new", "contacted", "quoted", "won", "lost", "spam"]);

export const enquiry = pgTable(
  "enquiry",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "restrict" }),
    /** The website form's enquiry type key and label, e.g. "quote" / "Request a quote for a service". */
    type: text("type").notNull(),
    typeLabel: text("type_label").notNull(),
    name: text("name").notNull(),
    organisation: text("organisation"),
    email: text("email").notNull(),
    phone: text("phone"),
    message: text("message").notNull(),
    /** Website page the form was sent from. */
    sourceUrl: text("source_url"),
    status: enquiryStatusEnum("status").notNull().default("new"),
    assignedTo: text("assigned_to").references(() => user.id, { onDelete: "set null" }),
    /** Set when the enquiry was turned into (or linked to) a client. */
    clientId: text("client_id").references((): AnyPgColumn => client.id, { onDelete: "set null" }),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("enquiry_company_idx").on(t.companyId), index("enquiry_status_idx").on(t.status), index("enquiry_created_idx").on(t.createdAt)],
);

/** Timeline of an enquiry: notes, status changes and assignments. Append-only. */
export const enquiryEvent = pgTable(
  "enquiry_event",
  {
    id: id(),
    enquiryId: text("enquiry_id")
      .notNull()
      .references(() => enquiry.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    kind: text("kind").notNull(), // "note" | "status" | "assign"
    body: text("body"),
    meta: jsonb("meta"),
    at: timestamp("at").notNull().defaultNow(),
  },
  (t) => [index("enquiry_event_enquiry_idx").on(t.enquiryId)],
);

/* ------------------------------------------------------------------ */
/* Company email (week 4)                                              */
/* ------------------------------------------------------------------ */

export const mailSecurityEnum = pgEnum("mail_security", ["ssl", "starttls", "none"]);

/**
 * A cPanel (or any IMAP/SMTP) mailbox the Hub reads and sends from. Mail stays
 * on the mail server; the Hub only stores how to connect.
 */
export const mailbox = pgTable(
  "mailbox",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "restrict" }),
    address: text("address").notNull().unique(),
    /** Name shown to recipients, e.g. "Xanthos Energy" or "Dr. Allen-Ameri". */
    displayName: text("display_name").notNull(),
    /** Shared inbox (info@): the company's owner and admins can always use it. Personal: only the people listed. */
    shared: boolean("shared").notNull().default(true),
    host: text("host").notNull(),
    imapPort: integer("imap_port").notNull().default(993),
    smtpPort: integer("smtp_port").notNull().default(465),
    security: mailSecurityEnum("security").notNull().default("ssl"),
    username: text("username").notNull(),
    /** AES-256-GCM with MAIL_ENCRYPTION_KEY. Never stored or logged in plain text. */
    passwordEnc: text("password_enc").notNull(),
    signature: text("signature"),
    lastError: text("last_error"),
    lastCheckedAt: timestamp("last_checked_at"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("mailbox_company_idx").on(t.companyId)],
);

/** People who may read and send from a mailbox (besides owner/admins for shared inboxes). */
export const mailboxAccess = pgTable(
  "mailbox_access",
  {
    id: id(),
    mailboxId: text("mailbox_id")
      .notNull()
      .references(() => mailbox.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("mailbox_access_uq").on(t.mailboxId, t.userId), index("mailbox_access_user_idx").on(t.userId)],
);

/** Reminder emails already sent, so each one goes out once. */
export const reminderLog = pgTable(
  "reminder_log",
  {
    id: id(),
    kind: text("kind").notNull(), // "document" | "obligation" | "site_domain" | "site_hosting" | "site_ssl"
    refId: text("ref_id").notNull(),
    /** The due date the reminder was about; a renewal with a new date starts afresh. */
    dueOn: date("due_on").notNull(),
    /** Days-before step: 60, 30, 7 or 0. */
    step: integer("step").notNull(),
    sentAt: timestamp("sent_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("reminder_log_uq").on(t.kind, t.refId, t.dueOn, t.step)],
);

/* ------------------------------------------------------------------ */
/* Staff directory (week 6)                                            */
/* ------------------------------------------------------------------ */

export const staffStatusEnum = pgEnum("staff_status", ["active", "exited"]);

/**
 * A person who works for a company. Not everyone on the payroll uses the Hub:
 * `userId` links the record to a Hub account when they have one.
 */
export const staff = pgTable(
  "staff",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "restrict" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    jobTitle: text("job_title"),
    department: text("department"),
    phone: text("phone"),
    /** Work email. */
    email: text("email"),
    startDate: date("start_date"),
    /** Optional; only the day and month are shown (birthdays on Today). */
    birthday: date("birthday"),
    nextOfKinName: text("next_of_kin_name"),
    nextOfKinPhone: text("next_of_kin_phone"),
    notes: text("notes"),
    status: staffStatusEnum("status").notNull().default("active"),
    exitedOn: date("exited_on"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("staff_company_idx").on(t.companyId), uniqueIndex("staff_company_user_uq").on(t.companyId, t.userId)],
);

/** Staff papers: CV, ID, certificates. Managers only. */
export const staffFile = pgTable(
  "staff_file",
  {
    id: id(),
    staffId: text("staff_id")
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // "cv" | "id" | "certificate" | "other"
    /** What it is, e.g. "NYSC certificate". */
    label: text("label").notNull(),
    /** Google Drive link. Keep staff papers in a Drive folder only managers can open. */
    driveUrl: text("drive_url").notNull(),
    uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
    uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  },
  (t) => [index("staff_file_staff_idx").on(t.staffId)],
);

/* ------------------------------------------------------------------ */
/* Tax and compliance calendar (week 7)                                */
/* ------------------------------------------------------------------ */

export const frequencyEnum = pgEnum("obligation_frequency", ["monthly", "quarterly", "annual"]);
export const obligationStatusEnum = pgEnum("obligation_status", ["due", "filed", "not_applicable"]);

/**
 * A recurring filing or payment for one company, e.g. VAT on the 21st of each
 * month. Every value is editable: the defaults must be checked by the accountant.
 */
export const obligationTemplate = pgTable(
  "obligation_template",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    /** Stable key for the built-in ones ("vat", "paye", …); null for ones added by hand. */
    code: text("code"),
    name: text("name").notNull(),
    authority: text("authority"),
    frequency: frequencyEnum("frequency").notNull(),
    /**
     * When it falls due, after the period ends: day of the following month
     * (monthly), of the month after the quarter (quarterly), or of `dueMonth`
     * in the following year (annual). Days past the month's end mean its last day.
     */
    dueDay: integer("due_day").notNull(),
    dueMonth: integer("due_month"),
    notes: text("notes"),
    /** Ticked once the company's accountant has checked the dates. */
    confirmed: boolean("confirmed").notNull().default(false),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("obligation_template_company_idx").on(t.companyId)],
);

/** One period of an obligation: "VAT for November 2026, due 21 Dec 2026". */
export const obligation = pgTable(
  "obligation",
  {
    id: id(),
    templateId: text("template_id")
      .notNull()
      .references(() => obligationTemplate.id, { onDelete: "cascade" }),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    /** "2026-11" (month), "2026-Q4" (quarter) or "2026" (year). */
    period: text("period").notNull(),
    dueOn: date("due_on").notNull(),
    status: obligationStatusEnum("status").notNull().default("due"),
    /** Amount paid, in kobo. */
    amountKobo: bigint("amount_kobo", { mode: "number" }),
    reference: text("reference"),
    filedOn: date("filed_on"),
    filedBy: text("filed_by").references(() => user.id, { onDelete: "set null" }),
    notes: text("notes"),
    /** Google Drive link to the receipt. */
    proofUrl: text("proof_url"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("obligation_period_uq").on(t.templateId, t.period), index("obligation_company_due_idx").on(t.companyId, t.dueOn)],
);

/* ------------------------------------------------------------------ */
/* Websites and domains (read-only checks)                             */
/* ------------------------------------------------------------------ */

/** Result of the last automatic check of a site. Written by src/lib/sites.ts. */
export type SiteCheck = {
  web: { ok: boolean; status?: number; ms?: number; finalUrl?: string; error?: string };
  ssl: { ok: boolean; validTo?: string; issuer?: string; error?: string };
  dns: { a?: string[]; mx?: string[]; spf?: boolean; dkim?: boolean; dmarc?: boolean; error?: string };
  /** From the domain registry (RDAP), refreshed once a day. */
  registry?: { expiresOn?: string; registrar?: string; error?: string; at: string };
};

/**
 * A company website and its domain. The Hub only reads public information
 * (is it up, the padlock, the registry, DNS); changes are made in Namecheap.
 */
export const site = pgTable(
  "site",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    domain: text("domain").notNull().unique(),
    registrar: text("registrar"),
    hostingProvider: text("hosting_provider"),
    hostingServer: text("hosting_server"),
    /** Typed in from the Namecheap dashboard: the Hub can't read it. */
    hostingRenewsOn: date("hosting_renews_on"),
    /** Typed in by hand; the registry date from the check wins when there is one. */
    domainExpiresOn: date("domain_expires_on"),
    notes: text("notes"),
    check: jsonb("check").$type<SiteCheck>(),
    checkedAt: timestamp("checked_at"),
    /** Set while the website is not answering. */
    downSince: timestamp("down_since"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("site_company_idx").on(t.companyId)],
);

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

export const taskStatusEnum = pgEnum("task_status", ["todo", "doing", "done"]);

/** A piece of work for one person in one company, with an optional due date. */
export const task = pgTable(
  "task",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes"),
    status: taskStatusEnum("status").notNull().default("todo"),
    urgent: boolean("urgent").notNull().default(false),
    assignedTo: text("assigned_to").references(() => user.id, { onDelete: "set null" }),
    dueOn: date("due_on"),
    /** Optional link to what the task is about, e.g. "/enquiries/<id>". */
    linkHref: text("link_href"),
    linkLabel: text("link_label"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    completedAt: timestamp("completed_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("task_company_idx").on(t.companyId, t.status), index("task_assigned_idx").on(t.assignedTo, t.status)],
);

export const taskComment = pgTable(
  "task_comment",
  {
    id: id(),
    taskId: text("task_id")
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    at: timestamp("at").notNull().defaultNow(),
  },
  (t) => [index("task_comment_task_idx").on(t.taskId)],
);

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

/** Meetings, site visits and other dates. Deadlines from other sections are added to the calendar automatically. */
export const event = pgTable(
  "event",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startsOn: date("starts_on").notNull(),
    /** "HH:MM", Lagos time; null for all-day. */
    startsAt: text("starts_at"),
    /** Last day, for events over several days. */
    endsOn: date("ends_on"),
    location: text("location"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("event_company_idx").on(t.companyId, t.startsOn)],
);

/* ------------------------------------------------------------------ */
/* Leave requests                                                      */
/* ------------------------------------------------------------------ */

export const leaveStatusEnum = pgEnum("leave_status", ["pending", "approved", "declined", "cancelled"]);

export const leaveRequest = pgTable(
  "leave_request",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // "annual" | "sick" | "casual" | "maternity" | "other"
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    reason: text("reason"),
    status: leaveStatusEnum("status").notNull().default("pending"),
    decidedBy: text("decided_by").references(() => user.id, { onDelete: "set null" }),
    decidedAt: timestamp("decided_at"),
    decisionNote: text("decision_note"),
    createdAt: createdAt(),
  },
  (t) => [index("leave_company_idx").on(t.companyId, t.startsOn), index("leave_user_idx").on(t.userId)],
);

/* ------------------------------------------------------------------ */
/* Clients and contracts                                               */
/* ------------------------------------------------------------------ */

export const client = pgTable(
  "client",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sector: text("sector"),
    address: text("address"),
    phone: text("phone"),
    email: text("email"),
    website: text("website"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    archivedAt: timestamp("archived_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("client_company_idx").on(t.companyId)],
);

export const clientContact = pgTable(
  "client_contact",
  {
    id: id(),
    clientId: text("client_id")
      .notNull()
      .references(() => client.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role"),
    email: text("email"),
    phone: text("phone"),
    createdAt: createdAt(),
  },
  (t) => [index("client_contact_client_idx").on(t.clientId)],
);

export const contractStatusEnum = pgEnum("contract_status", ["draft", "active", "completed", "cancelled"]);

export const contract = pgTable(
  "contract",
  {
    id: id(),
    companyId: text("company_id")
      .notNull()
      .references(() => company.id, { onDelete: "cascade" }),
    clientId: text("client_id")
      .notNull()
      .references(() => client.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** Value in kobo. */
    valueKobo: bigint("value_kobo", { mode: "number" }),
    startsOn: date("starts_on"),
    endsOn: date("ends_on"),
    status: contractStatusEnum("status").notNull().default("active"),
    /** Google Drive link to the signed contract. */
    driveUrl: text("drive_url"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("contract_company_idx").on(t.companyId, t.endsOn), index("contract_client_idx").on(t.clientId)],
);

export type Role = (typeof roleEnum.enumValues)[number];
export type Company = typeof company.$inferSelect;
export type DocumentCategory = (typeof documentCategoryEnum.enumValues)[number];
export type DocumentRow = typeof document.$inferSelect;
export type DocumentVersionRow = typeof documentVersion.$inferSelect;
export type EnquiryStatus = (typeof enquiryStatusEnum.enumValues)[number];
export type EnquiryRow = typeof enquiry.$inferSelect;
export type MailSecurity = (typeof mailSecurityEnum.enumValues)[number];
export type MailboxRow = typeof mailbox.$inferSelect;
export type StaffRow = typeof staff.$inferSelect;
export type Frequency = (typeof frequencyEnum.enumValues)[number];
export type ObligationTemplateRow = typeof obligationTemplate.$inferSelect;
export type ObligationRow = typeof obligation.$inferSelect;
export type SiteRow = typeof site.$inferSelect;
export type TaskStatus = (typeof taskStatusEnum.enumValues)[number];
export type TaskRow = typeof task.$inferSelect;
export type EventRow = typeof event.$inferSelect;
export type LeaveStatus = (typeof leaveStatusEnum.enumValues)[number];
export type LeaveRow = typeof leaveRequest.$inferSelect;
export type ClientRow = typeof client.$inferSelect;
export type ContractStatus = (typeof contractStatusEnum.enumValues)[number];
export type ContractRow = typeof contract.$inferSelect;
