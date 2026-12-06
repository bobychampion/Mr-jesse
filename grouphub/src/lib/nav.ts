import type { Role } from "@/db/schema";

export type NavItem = {
  href: string;
  label: string;
  icon: "today" | "mail" | "enquiries" | "documents" | "staff" | "messages" | "compliance" | "clients" | "websites" | "settings";
  roles: Role[];
  /** Planned build week, shown until the module exists. */
  comingWeek?: number;
  blurb: string;
};

const everyone: Role[] = ["owner", "admin", "staff", "accountant"];
const managers: Role[] = ["owner", "admin"];

export const nav: NavItem[] = [
  { href: "/", label: "Today", icon: "today", roles: everyone, blurb: "What needs your attention." },
  { href: "/mail", label: "Mail", icon: "mail", roles: everyone, blurb: "Company email for all three companies, in one place." },
  { href: "/enquiries", label: "Enquiries", icon: "enquiries", roles: everyone, blurb: "Every enquiry from the three websites, with who is handling it." },
  { href: "/documents", label: "Documents", icon: "documents", roles: everyone, blurb: "Certificates and company papers, with renewal reminders and tender packs." },
  { href: "/messages", label: "Messages", icon: "messages", roles: everyone, blurb: "Company channels, direct messages and announcements." },
  { href: "/staff", label: "Staff", icon: "staff", roles: managers, blurb: "Staff records for each company." },
  { href: "/compliance", label: "Tax & compliance", icon: "compliance", roles: ["owner", "admin", "accountant"], blurb: "VAT, PAYE, pension, CAC returns and other due dates." },
  { href: "/websites", label: "Websites", icon: "websites", roles: managers, blurb: "Whether each site is up and secure, and when domains and hosting renew." },
  { href: "/clients", label: "Clients", icon: "clients", roles: managers, comingWeek: 8, blurb: "Clients, contacts and contracts." },
  { href: "/settings", label: "Settings", icon: "settings", roles: everyone, blurb: "Your account and security." },
];

export const navFor = (role: Role) => nav.filter((n) => n.roles.includes(role));
