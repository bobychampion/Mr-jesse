import { lightStyle, type Light } from "@/lib/site-meta";

export function LightPill({ light, label }: { light: Light; label: string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${lightStyle[light]}`}>{label}</span>;
}
