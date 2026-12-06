"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavIcon } from "./icons";
import { closeMobileNav } from "./mobile-nav";
import type { NavItem } from "@/lib/nav";

export function SidebarNav({ items }: { items: (Pick<NavItem, "href" | "label" | "icon" | "comingWeek"> & { badge?: number })[] }) {
  const path = usePathname();
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const active = item.href === "/" ? path === "/" : path.startsWith(item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={closeMobileNav}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
              }`}
            >
              <NavIcon name={item.icon} className="h-[18px] w-[18px]" />
              <span className="flex-1">{item.label}</span>
              {item.badge ? (
                <span className="min-w-5 rounded-full bg-blue-500 px-1.5 py-0.5 text-center text-[11px] font-bold text-white" aria-label={`${item.badge} new`}>
                  {item.badge}
                </span>
              ) : null}
              {item.comingWeek && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white/50 uppercase">Soon</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
