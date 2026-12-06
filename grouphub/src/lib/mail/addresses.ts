import { z } from "zod";

/** Client-safe address helpers. */

export type Addr = { name: string; address: string };

export const formatAddr = (a: Addr | null | undefined) => (!a ? "" : a.name ? `${a.name} <${a.address}>` : a.address);
export const shortAddr = (a: Addr | null | undefined) => (!a ? "(unknown sender)" : a.name || a.address);

const email = z.email();

/** Splits "Ada <ada@x.com>, bob@y.com; ..." into addresses. Returns the bad ones too. */
export function parseRecipients(input: string) {
  const good: Addr[] = [];
  const bad: string[] = [];
  for (const part of input.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
    const address = (m ? m[2] : part).trim();
    const name = m ? m[1].trim() : "";
    if (email.safeParse(address).success) good.push({ name, address });
    else bad.push(part);
  }
  return { good, bad };
}
