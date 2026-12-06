import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { bus, setOnline, type LiveEvent } from "@/lib/messages";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events: tells the signed-in person's open Hub pages when a
 * conversation they can see changes, so they refresh without reloading.
 * An open stream also marks them as online (no email alerts while online).
 */
export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response("Sign in first", { status: 401 });
  const userId = session.user.id;
  const enc = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(enc.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const onMessage = (ev: LiveEvent) => {
        if (ev.userIds.includes(userId)) send(`data: ${JSON.stringify({ channelId: ev.channelId })}\n\n`);
      };
      bus.on("message", onMessage);
      setOnline(userId, 1);
      // Comments keep proxies from closing an idle connection.
      const ping = setInterval(() => send(": ping\n\n"), 25_000);
      let done = false;
      cleanup = () => {
        if (done) return;
        done = true;
        clearInterval(ping);
        bus.off("message", onMessage);
        setOnline(userId, -1);
        try {
          controller.close();
        } catch {}
      };
      req.signal.addEventListener("abort", cleanup);
      send("retry: 5000\n\n");
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
