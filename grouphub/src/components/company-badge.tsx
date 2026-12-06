import type { Company } from "@/db/schema";

/** Small square logo (or initials) for a company. */
export function CompanyBadge({ company, size = 28 }: { company: Pick<Company, "shortName" | "logo" | "colour">; size?: number }) {
  if (company.logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={company.logo} alt="" width={size} height={size} className="shrink-0 rounded-md bg-white object-contain p-0.5" style={{ width: size, height: size }} />;
  }
  const initials = company.shortName.split(" ").map((w) => w[0]).slice(0, 2).join("");
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-md text-[11px] font-bold text-white" style={{ width: size, height: size, background: company.colour }}>
      {initials}
    </span>
  );
}
