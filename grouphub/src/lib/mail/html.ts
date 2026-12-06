/**
 * Turns an email's HTML into a document for a sandboxed iframe (see
 * message-body.tsx). Scripts never run there (no allow-scripts), and the
 * Content-Security-Policy blocks remote pictures, which senders use to see who
 * opened their mail, until the reader asks for them.
 */
export function hasRemoteImages(html: string) {
  return /<img[^>]+src\s*=\s*["']?\s*https?:/i.test(html) || /url\(\s*["']?\s*https?:/i.test(html) || /background\s*=\s*["']?\s*https?:/i.test(html);
}

export function emailDocument(html: string, showImages: boolean) {
  const cleaned = html
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<script\b[^>]*>/gi, "")
    // Our own <base> and CSP must win: drop the email's, plus meta refreshes and external stylesheets.
    .replace(/<(base|meta|link)\b[^>]*>/gi, "");
  const csp = `default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data: cid:${showImages ? " https: http:" : ""}; form-action 'none'`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank"><style>
html,body{margin:0;padding:0}
body{font:14px/1.5 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111827;overflow-wrap:anywhere}
img{max-width:100%;height:auto}
table{max-width:100%}
blockquote{margin:0 0 0 .5em;padding-left:.75em;border-left:2px solid #e5e7eb;color:#4b5563}
</style></head><body>${cleaned}</body></html>`;
}
