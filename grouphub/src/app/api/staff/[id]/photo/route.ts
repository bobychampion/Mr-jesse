import { getViewer } from "@/lib/viewer";
import { loadStaff } from "@/lib/staff";
import { readStored } from "@/lib/storage";

/** A staff photo, for the owner and the company's admins only. */
export async function GET(_: Request, { params }: RouteContext<"/api/staff/[id]/photo">) {
  const { id } = await params;
  const found = await loadStaff(await getViewer(), id);
  if (!found?.s.photoPath || !found.s.photoMime) return new Response("Not found", { status: 404 });
  try {
    const bytes = await readStored(found.s.photoPath);
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": found.s.photoMime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
