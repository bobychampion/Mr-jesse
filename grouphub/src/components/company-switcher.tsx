"use client";
import { useTransition } from "react";
import { switchCompany } from "@/app/actions";

type Option = { id: string; label: string };

export function CompanySwitcher({ options, value }: { options: Option[]; value: string }) {
  const [pending, start] = useTransition();
  if (options.length === 1) return <p className="text-sm font-semibold">{options[0].label}</p>;
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">Company in view</span>
      <select
        className="field w-auto min-w-48 py-2 font-medium"
        value={value}
        disabled={pending}
        onChange={(e) => start(() => switchCompany(e.target.value))}
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
