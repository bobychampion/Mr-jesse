import { expiry, expiryStyle } from "@/lib/document-meta";

export function ExpiryPill({ expiresOn, today }: { expiresOn: string | null; today?: string }) {
  const e = expiry(expiresOn, today);
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${expiryStyle[e.kind]}`}>{e.label}</span>;
}
