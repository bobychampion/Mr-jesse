"use client";
import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { checkNow } from "./actions";

export function CheckNowButton() {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => checkNow())} className="btn-ghost">
      <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} aria-hidden="true" /> {pending ? "Checking…" : "Check now"}
    </button>
  );
}
