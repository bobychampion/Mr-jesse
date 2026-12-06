import type { EnquiryStatus } from "@/db/schema";
import { statusOf } from "@/lib/enquiry-meta";

export function StatusPill({ status }: { status: EnquiryStatus }) {
  const s = statusOf(status);
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${s.style}`}>{s.label}</span>;
}
