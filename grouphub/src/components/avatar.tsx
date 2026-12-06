/** A person's photo, or their initials on a soft colour picked from their name. */
export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  const initials = name
    .replace(/^(Dr|Mr|Mrs|Ms|Engr|Chief|Prof)\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const tones = ["bg-amber-100 text-amber-900", "bg-emerald-100 text-emerald-900", "bg-sky-100 text-sky-900", "bg-rose-100 text-rose-900", "bg-violet-100 text-violet-900", "bg-lime-100 text-lime-900"];
  const tone = tones[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % tones.length];
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- served by our own access-checked route
    return <img src={src} alt="" width={size} height={size} style={style} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span aria-hidden="true" style={style} className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${tone}`}>
      {initials}
    </span>
  );
}

export const staffPhotoUrl = (s: { id: string; photoPath: string | null; updatedAt: Date }) =>
  s.photoPath ? `/api/staff/${s.id}/photo?v=${s.updatedAt.getTime()}` : null;
