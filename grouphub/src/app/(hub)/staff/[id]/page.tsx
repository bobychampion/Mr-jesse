import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ArrowLeft, Pencil, FileText, Download, Trash2, KeyRound, Mail, Phone } from "lucide-react";
import { db } from "@/db/client";
import { staffFile } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { canControlAccount, loadStaff } from "@/lib/staff";
import { fileKindLabel, roleLabels, shortDate, yearsBetween } from "@/lib/staff-meta";
import { todayLagos } from "@/lib/document-meta";
import { Avatar, staffPhotoUrl } from "@/components/avatar";
import { CompanyBadge } from "@/components/company-badge";
import { ActionButton } from "../../mail/confirm-button";
import { changeRole, deleteStaffFile, exitStaff, grantAccess, reinstateStaff, removeAccess, resetPassword, uploadStaffFile } from "../actions";
import { ExitForm, FileUploadForm, GrantAccessForm, ResetPasswordButton, RoleForm } from "./panels";

export async function generateMetadata({ params }: PageProps<"/staff/[id]">) {
  const { id } = await params;
  const found = await loadStaff(await getViewer(), id);
  return { title: found?.s.name ?? "Staff" };
}

const size = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default async function StaffRecordPage({ params, searchParams }: PageProps<"/staff/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const viewer = await getViewer();
  const found = await loadStaff(viewer, id);
  if (!found) notFound();
  const { s, company, hubRole, account, viewerRole } = found;
  const files = await db.select().from(staffFile).where(eq(staffFile.staffId, id)).orderBy(desc(staffFile.uploadedAt));
  const today = todayLagos();
  const roles = viewerRole === "owner" ? ["staff", "accountant", "admin"] : ["staff", "accountant"];
  const self = s.userId === viewer.user.id;
  // An admin can't change another admin or the owner; nobody changes their own access here.
  const protectedRole = hubRole === "owner" || self || (hubRole === "admin" && viewerRole !== "owner");
  const canReset = s.userId && hubRole ? await canControlAccount(viewer, s.userId) : false;
  const years = s.startDate ? yearsBetween(s.startDate, today) : null;

  const rows: [string, React.ReactNode][] = [
    ["Job title", s.jobTitle],
    ["Department", s.department],
    ["Phone", s.phone && <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{s.phone}</a>],
    ["Work email", s.email && <a href={`mailto:${s.email}`} className="break-all hover:underline">{s.email}</a>],
    ["Started", s.startDate && `${shortDate(s.startDate)}${years !== null && years >= 1 ? ` (${years} year${years === 1 ? "" : "s"})` : ""}`],
    ["Birthday", s.birthday && shortDate(s.birthday, false)],
    ["Next of kin", [s.nextOfKinName, s.nextOfKinPhone].filter(Boolean).join(" · ")],
    ["Left", s.exitedOn && shortDate(s.exitedOn)],
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/staff" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Staff
      </Link>

      {sp.added && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Added. If they need to use the Hub, give them access below.</p>}
      {sp.exited && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Marked as left. Their Hub access to {company.shortName} has been removed.</p>}
      {sp.removed && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Hub access removed. They can no longer open {company.shortName} in the Hub.</p>}

      <div className="panel flex flex-wrap items-center gap-5 p-5 sm:p-6">
        <Avatar name={s.name} src={staffPhotoUrl(s)} size={72} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{s.name}</h1>
          <p className="text-muted">{[s.jobTitle, s.department].filter(Boolean).join(" · ") || "No job title yet"}</p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <CompanyBadge company={company} size={20} /> {company.shortName}
            {s.status === "exited" ? (
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-muted">Left {shortDate(s.exitedOn)}</span>
            ) : (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">Active</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {s.phone && (
            <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`} className="btn-ghost" aria-label={`Call ${s.name}`}>
              <Phone className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
          {s.email && (
            <a href={`mailto:${s.email}`} className="btn-ghost" aria-label={`Email ${s.name}`}>
              <Mail className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
          <Link href={`/staff/${id}/edit`} className="btn-ghost">
            <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
          </Link>
        </div>
      </div>

      <section className="panel p-5 sm:p-6" aria-labelledby="details-h">
        <h2 id="details-h" className="font-semibold">
          Details
        </h2>
        <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line pb-2 sm:block sm:border-0 sm:pb-0">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium sm:mt-0.5 sm:text-left">{v}</dd>
              </div>
            ))}
        </dl>
        {s.notes && <p className="mt-4 rounded-lg bg-canvas p-3 text-sm whitespace-pre-line">{s.notes}</p>}
      </section>

      <section id="access" className="panel p-5 sm:p-6" aria-labelledby="access-h">
        <h2 id="access-h" className="flex items-center gap-2 font-semibold">
          <KeyRound className="h-4 w-4" aria-hidden="true" /> Hub access
        </h2>
        {hubRole && account ? (
          <div className="mt-3 space-y-5">
            <p className="text-sm">
              Signs in as <strong className="break-all">{account.email}</strong> with the role <strong>{roleLabels[hubRole].label}</strong>.
            </p>
            {protectedRole ? (
              <p className="text-sm text-muted">{self ? "This is you. Change your password in Settings." : "Only the owner can change this person’s access."}</p>
            ) : (
              <>
                <RoleForm action={changeRole.bind(null, id)} roles={roles} current={hubRole} />
                <div className="flex flex-wrap items-start gap-3 border-t border-line pt-5">
                  {canReset && <ResetPasswordButton action={resetPassword.bind(null, id)} />}
                  <ActionButton
                    action={removeAccess.bind(null, id)}
                    confirmText={`Remove ${s.name}’s Hub access to ${company.shortName}? They are signed out of it at once.`}
                    className="btn-ghost text-red-700"
                  >
                    Remove Hub access
                  </ActionButton>
                </div>
              </>
            )}
          </div>
        ) : s.status === "exited" ? (
          <p className="mt-3 text-sm text-muted">No access: they have left the company.</p>
        ) : (
          <div className="mt-3 space-y-4">
            <p className="text-sm text-muted">They can’t sign in to the Hub yet. Not everyone needs to: add access only for people who will read mail, messages or documents here.</p>
            <GrantAccessForm action={grantAccess.bind(null, id)} roles={roles} email={s.email ?? ""} />
          </div>
        )}
      </section>

      <section id="files" className="panel p-5 sm:p-6" aria-labelledby="files-h">
        <h2 id="files-h" className="font-semibold">
          Staff papers
        </h2>
        <p className="mt-1 text-sm text-muted">CV, ID and certificates. Only the owner and {company.shortName} admins can open these, and each opening is logged.</p>
        {sp.uploaded && <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Uploaded.</p>}
        {files.length > 0 && (
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
            {files.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <FileText className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <a href={`/api/staff/files/${f.id}`} target="_blank" rel="noopener" className="min-w-0 flex-1 truncate font-medium hover:underline">
                  {f.fileName}
                </a>
                <span className="text-muted">
                  {fileKindLabel(f.kind)} · {size(f.sizeBytes)}
                </span>
                <a href={`/api/staff/files/${f.id}?download`} className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label={`Download ${f.fileName}`}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                </a>
                <ActionButton action={deleteStaffFile.bind(null, f.id)} confirmText={`Delete ${f.fileName}? This can’t be undone.`} className="rounded-md p-1.5 text-muted hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="h-4 w-4" aria-label={`Delete ${f.fileName}`} />
                </ActionButton>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <FileUploadForm action={uploadStaffFile.bind(null, id)} />
        </div>
      </section>

      <section className="flex flex-wrap gap-3">
        {s.status === "active" ? (
          !self && !protectedRole ? (
            <ExitForm action={exitStaff.bind(null, id)} name={s.name.replace(/^(Dr|Mr|Mrs|Ms|Engr|Chief|Prof)\.?\s+/i, "")} hasAccess={Boolean(hubRole)} />
          ) : null
        ) : (
          <ActionButton action={reinstateStaff.bind(null, id)} confirmText="Mark them as working here again? Hub access is not restored automatically." className="btn-ghost">
            They’re back: mark as active
          </ActionButton>
        )}
      </section>
    </div>
  );
}
