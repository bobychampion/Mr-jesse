import { dueState, dueStyle } from "@/lib/compliance-meta";

export function DuePill({ status, dueOn, today }: { status: string; dueOn: string; today: string }) {
  const s = dueState({ status, dueOn }, today);
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${dueStyle[s.kind]}`}>{s.label}</span>;
}
