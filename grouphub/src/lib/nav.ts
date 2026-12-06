import type { Role } from "@/db/schema";

export type NavIconName =
  | "today" | "tasks" | "calendar" | "mail" | "enquiries" | "files" | "documents" | "clients" | "staff" | "leave" | "compliance" | "websites" | "users" | "settings";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIconName;
  roles: Role[];
  blurb: string;
  /** Not built yet: shows "Soon" (kept for future sections). */
  comingWeek?: number;
  /** Only the superadmin sees it, whatever their role. */
  superadminOnly?: boolean;
};

/** The Hub as an office: each group is a "room" in the menu. */
export type NavGroup = { room: string; items: NavItem[] };

const everyone: Role[] = ["owner", "admin", "staff", "accountant"];
const managers: Role[] = ["owner", "admin"];

export const navGroups: NavGroup[] = [
  {
    room: "Front office",
    items: [
      { href: "/", label: "Today", icon: "today", roles: everyone, blurb: "What needs your attention." },
      { href: "/tasks", label: "Tasks", icon: "tasks", roles: everyone, blurb: "Who is doing what, and by when." },
      { href: "/calendar", label: "Calendar", icon: "calendar", roles: everyone, blurb: "Meetings and every deadline in one place." },
    ],
  },
  {
    room: "Mail room",
    items: [
      { href: "/mail", label: "Mail", icon: "mail", roles: everyone, blurb: "Company email for all three companies, in one place." },
      { href: "/enquiries", label: "Enquiries", icon: "enquiries", roles: everyone, blurb: "Every enquiry from the websites, with who is handling it." },
    ],
  },
  {
    room: "Records",
    items: [
      { href: "/files", label: "Company files", icon: "files", roles: everyone, blurb: "Each company’s Google Drive folder." },
      { href: "/documents", label: "Certificates", icon: "documents", roles: everyone, blurb: "Certificates and company papers, with renewal dates and tender packs." },
      { href: "/clients", label: "Clients", icon: "clients", roles: managers, blurb: "Clients, their people and contracts." },
    ],
  },
  {
    room: "People",
    items: [
      { href: "/staff", label: "Staff", icon: "staff", roles: managers, blurb: "Staff records for each company." },
      { href: "/leave", label: "Leave", icon: "leave", roles: everyone, blurb: "Ask for time off and see who is away." },
    ],
  },
  {
    room: "Admin",
    items: [
      { href: "/compliance", label: "Tax & compliance", icon: "compliance", roles: ["owner", "admin", "accountant"], blurb: "VAT, PAYE, pension, CAC returns and other due dates." },
      { href: "/websites", label: "Websites", icon: "websites", roles: managers, blurb: "Edit the company websites and check they are up and paid for." },
      { href: "/users", label: "Users", icon: "users", roles: everyone, superadminOnly: true, blurb: "Create Hub accounts and set what each person can open." },
      { href: "/settings", label: "Settings", icon: "settings", roles: everyone, blurb: "Your account and security." },
    ],
  },
];

export const nav: NavItem[] = navGroups.flatMap((g) => g.items);

export const navGroupsFor = (role: Role, superadmin = false) =>
  navGroups
    .map((g) => ({ room: g.room, items: g.items.filter((n) => n.roles.includes(role) && (!n.superadminOnly || superadmin)) }))
    .filter((g) => g.items.length);
