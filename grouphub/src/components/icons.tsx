import {
  LayoutDashboard, Mail, Inbox, FileText, Users, MessagesSquare, CalendarCheck, Handshake, Globe, Settings, type LucideProps,
} from "lucide-react";
import type { NavItem } from "@/lib/nav";

const map = {
  today: LayoutDashboard, mail: Mail, enquiries: Inbox, documents: FileText, staff: Users,
  messages: MessagesSquare, compliance: CalendarCheck, clients: Handshake, websites: Globe, settings: Settings,
} satisfies Record<NavItem["icon"], unknown>;

export function NavIcon({ name, ...props }: { name: NavItem["icon"] } & LucideProps) {
  const Icon = map[name];
  return <Icon aria-hidden="true" {...props} />;
}
