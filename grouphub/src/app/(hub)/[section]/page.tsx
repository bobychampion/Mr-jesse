import { notFound, redirect } from "next/navigation";
import { getViewer } from "@/lib/viewer";
import { nav } from "@/lib/nav";
import { NavIcon } from "@/components/icons";

export async function generateMetadata({ params }: PageProps<"/[section]">) {
  const { section } = await params;
  return { title: nav.find((n) => n.href === `/${section}`)?.label ?? "Not found" };
}

/** Placeholder for modules that are not built yet. A real folder (e.g. app/(hub)/documents) replaces it. */
export default async function SectionPage({ params }: PageProps<"/[section]">) {
  const { section } = await params;
  const item = nav.find((n) => n.href === `/${section}`);
  if (!item || !item.comingWeek) notFound();
  const viewer = await getViewer();
  if (!item.roles.includes(viewer.role)) redirect("/");

  return (
    <div className="mx-auto max-w-3xl">
      <div className="panel flex flex-col items-center px-6 py-14 text-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-canvas">
          <NavIcon name={item.icon} className="h-7 w-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold">{item.label}</h1>
        <p className="mt-2 max-w-md text-muted">{item.blurb}</p>
        <p className="mt-6 rounded-full bg-canvas px-4 py-1.5 text-sm font-medium">Planned for week {item.comingWeek} of the build</p>
      </div>
    </div>
  );
}
