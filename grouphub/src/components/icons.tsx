import {
  LayoutDashboard, ListChecks, CalendarDays, Mail, Inbox, FolderOpen, FileBadge, Handshake, Users, Plane, CalendarCheck, Globe, Settings, type LucideProps,
} from "lucide-react";
import type { NavIconName } from "@/lib/nav";

const map = {
  today: LayoutDashboard, tasks: ListChecks, calendar: CalendarDays, mail: Mail, enquiries: Inbox, files: FolderOpen, documents: FileBadge,
  clients: Handshake, staff: Users, leave: Plane, compliance: CalendarCheck, websites: Globe, settings: Settings,
} satisfies Record<NavIconName, unknown>;

export function NavIcon({ name, ...props }: { name: NavIconName } & LucideProps) {
  const Icon = map[name];
  return <Icon aria-hidden="true" {...props} />;
}
