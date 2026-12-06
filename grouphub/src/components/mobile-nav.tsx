"use client";
import { Menu, X } from "lucide-react";

function setOpen(open: boolean) {
  document.getElementById("hub-sidebar")?.setAttribute("data-open", String(open));
  document.getElementById("hub-scrim")?.setAttribute("data-open", String(open));
}

/** Opens the sidebar on small screens. */
export function MobileNavOpen() {
  return (
    <button type="button" className="btn-ghost px-2.5 lg:hidden" aria-label="Open menu" aria-controls="hub-sidebar" onClick={() => setOpen(true)}>
      <Menu className="h-5 w-5" />
    </button>
  );
}

/** Close button inside the sidebar, and the dark scrim behind it. */
export function MobileNavClose() {
  return (
    <button type="button" className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}>
      <X className="h-5 w-5" />
    </button>
  );
}

export function MobileScrim() {
  return (
    <div
      id="hub-scrim"
      data-open="false"
      className="fixed inset-0 z-30 hidden bg-black/40 data-[open=true]:block lg:!hidden"
      onClick={() => setOpen(false)}
      aria-hidden="true"
    />
  );
}

export const closeMobileNav = () => setOpen(false);
