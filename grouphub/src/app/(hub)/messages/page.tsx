import { MessagesSquare } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { unreadCounts, visibleChannels } from "@/lib/messages";
import { MessagesShell } from "./shell";

export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  const viewer = await getViewer();
  const channels = await visibleChannels(viewer);
  const unread = await unreadCounts(viewer, channels.map((c) => c.channel.id));
  return (
    <MessagesShell channels={channels} unread={unread} showListOnMobile>
      <div className="panel flex h-full min-h-80 flex-col items-center justify-center px-6 py-14 text-center">
        <MessagesSquare className="h-8 w-8 text-muted" aria-hidden="true" />
        <p className="mt-4 font-semibold">Choose a conversation</p>
        <p className="mt-1 max-w-sm text-sm text-muted">“All Xanthos” reaches everyone in the group. Each company has its own channel, and you can message anyone directly.</p>
      </div>
    </MessagesShell>
  );
}
