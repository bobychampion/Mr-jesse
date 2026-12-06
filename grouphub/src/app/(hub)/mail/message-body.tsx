"use client";
import { useEffect, useRef } from "react";

/**
 * Shows an email's HTML in a sandboxed frame: no scripts, no forms, links open
 * in a new tab. allow-same-origin (without allow-scripts) only lets this page
 * measure the content to size the frame.
 */
export function MessageBody({ doc, title }: { doc: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  function fit() {
    const f = frame.current;
    const d = f?.contentDocument;
    if (!f || !d) return;
    const size = () => {
      // The body, not the document: the document is never shorter than the frame itself.
      f.style.height = `${Math.max(120, d.body.scrollHeight + 8)}px`;
    };
    size();
    // Pictures finish loading after the frame does.
    new ResizeObserver(size).observe(d.body);
  }
  // A srcdoc frame can finish loading before React attaches onLoad.
  useEffect(() => {
    if (frame.current?.contentDocument?.readyState === "complete") fit();
  }, [doc]);
  return (
    <iframe
      ref={frame}
      title={title}
      srcDoc={doc}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      onLoad={fit}
      className="block w-full border-0"
      style={{ height: 400 }}
    />
  );
}
