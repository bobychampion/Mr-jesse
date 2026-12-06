import "server-only";
import { PDFDocument, PDFString, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

/** `link` is the document's Google Drive link; the title in the PDF opens it. */
export type IndexRow = { no: number; title: string; category: string; issuer: string; number: string; expires: string; link: string };

/** pdf-lib's standard fonts only cover Latin-1, so tidy anything else. */
const latin = (s: string) =>
  s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/₦/g, "NGN ")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "?");

function fit(text: string, font: PDFFont, size: number, width: number) {
  let t = latin(text);
  if (font.widthOfTextAtSize(t, size) <= width) return t;
  while (t.length > 1 && font.widthOfTextAtSize(t + "...", size) > width) t = t.slice(0, -1);
  return t + "...";
}

/** A one-or-more page A4 cover index for a tender pack. */
export async function coverIndex(opts: { company: { name: string; rc: string | null; address: string | null }; tender: string; preparedBy: string; date: string; rows: IndexRow[] }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(latin(`${opts.tender} - document index`));
  pdf.setAuthor(latin(opts.company.name));
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const [W, H, M] = [595.28, 841.89, 48];
  // Widths add up to the printable width (W - 2M).
  const cols = [
    { key: "no", label: "No.", w: 30 },
    { key: "title", label: "Document", w: 205 },
    { key: "issuer", label: "Issued by", w: 135 },
    { key: "number", label: "Number", w: 72 },
    { key: "expires", label: "Valid until", w: W - 2 * M - 442 },
  ] as const;
  const ink = rgb(0.07, 0.09, 0.15);
  const muted = rgb(0.42, 0.45, 0.5);
  const linkBlue = rgb(0.05, 0.3, 0.75);
  /** A clickable area over the given box, opening `url`. */
  const addLink = (p: PDFPage, url: string, x: number, yy: number, w: number, h: number) => {
    const annot = pdf.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [x, yy, x + w, yy + h],
      Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
    });
    p.node.addAnnot(pdf.context.register(annot));
  };

  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;
  const text = (p: PDFPage, s: string, x: number, yy: number, size: number, f = font, color = ink) => p.drawText(latin(s), { x, y: yy, size, font: f, color });

  text(page, opts.company.name, M, y, 18, bold);
  y -= 18;
  const sub = [opts.company.rc && `RC ${opts.company.rc}`, opts.company.address].filter(Boolean).join("  |  ");
  if (sub) {
    text(page, fit(sub, font, 9, W - 2 * M), M, y, 9, font, muted);
    y -= 26;
  } else y -= 10;
  text(page, "TENDER DOCUMENTS", M, y, 9, bold, muted);
  y -= 18;
  for (const line of wrap(opts.tender, bold, 14, W - 2 * M)) {
    text(page, line, M, y, 14, bold);
    y -= 18;
  }
  text(page, `Prepared ${opts.date} by ${opts.preparedBy}  |  ${opts.rows.length} document${opts.rows.length === 1 ? "" : "s"}`, M, y, 9, font, muted);
  y -= 14;
  text(page, "Click a document's name to open it in Google Drive.", M, y, 9, font, muted);
  y -= 26;

  const header = () => {
    let x = M;
    page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 20, color: rgb(0.95, 0.96, 0.97) });
    for (const c of cols) {
      text(page, c.label, x + 4, y, 8.5, bold);
      x += c.w;
    }
    y -= 22;
  };
  header();
  for (const r of opts.rows) {
    if (y < M + 30) {
      page = pdf.addPage([W, H]);
      y = H - M;
      header();
    }
    let x = M;
    for (const c of cols) {
      const v = String(r[c.key] ?? "");
      if (c.key === "title" && r.link) {
        const shown = fit(v, font, 8.5, c.w - 8);
        text(page, shown, x + 4, y, 8.5, font, linkBlue);
        addLink(page, r.link, x + 4, y - 3, font.widthOfTextAtSize(shown, 8.5), 12);
      } else text(page, fit(v || "-", font, 8.5, c.w - 8), x + 4, y, 8.5);
      x += c.w;
    }
    page.drawLine({ start: { x: M, y: y - 7 }, end: { x: W - M, y: y - 7 }, thickness: 0.5, color: rgb(0.9, 0.91, 0.92) });
    y -= 20;
  }
  pdf.getPages().forEach((p, i, all) => text(p, `Page ${i + 1} of ${all.length}`, W - M - 60, M / 2, 8, font, muted));
  return pdf.save();
}

function wrap(s: string, font: PDFFont, size: number, width: number) {
  const words = latin(s).split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/** Safe file name for the download. */
export const safeName = (s: string, max = 80) =>
  s
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .replace(/[ .]+$/, "") || "document";
