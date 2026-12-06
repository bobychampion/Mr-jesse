"use client";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Listens for new messages and refreshes the page's data when one arrives:
 * at once on the Messages pages, at most every 20 seconds elsewhere (just the
 * unread badge and the Today cards change there).
 */
export function LiveUpdates() {
  const router = useRouter();
  const path = usePathname();
  const pathRef = useRef(path);
  useEffect(() => {
    pathRef.current = path;
  }, [path]);

  useEffect(() => {
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const es = new EventSource("/api/messages/stream");
    es.onmessage = () => {
      const gap = pathRef.current.startsWith("/messages") ? 300 : 20_000;
      const wait = Math.max(0, last + gap - Date.now());
      clearTimeout(timer);
      timer = setTimeout(() => {
        last = Date.now();
        router.refresh();
      }, wait || 150);
    };
    return () => {
      clearTimeout(timer);
      es.close();
    };
  }, [router]);

  return null;
}
