/**
 * Local test mail server for developing the Mail module without real cPanel
 * mailboxes. Development only.
 *
 * - One IMAP server per test mailbox (ports 1143+), with Inbox, Sent, Drafts,
 *   Spam and Bin, and a few sample emails.
 * - One SMTP server on port 1025. Mail to a test mailbox lands in its Inbox;
 *   mail to anyone else (customers, Hub alerts) is caught, never delivered.
 * - A page at http://localhost:1080 lists the caught mail.
 *
 * Mail is kept in .data/mailtest between runs. Delete that folder to start over.
 * Password for every test mailbox: MAIL_TEST_PASSWORD in .env.local.
 *
 *   npm run mail:test-server
 *   npm run db:seed -- --test-mailboxes     (connects these mailboxes in the Hub)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import imapkit from "imapkit";
import { SMTPServer } from "smtp-server";
import MailComposer from "nodemailer/lib/mail-composer";
import { simpleParser } from "mailparser";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { testMailboxes } from "./test-mailboxes";

const password = process.env.MAIL_TEST_PASSWORD;
if (!password) {
  console.error("Set MAIL_TEST_PASSWORD in .env.local first (any value; the test mailboxes use it).");
  process.exit(1);
}
const dir = path.resolve(".data/mailtest");
fs.mkdirSync(path.join(dir, "caught"), { recursive: true });

const tree = () => ({
  INBOX: {},
  "": {
    separator: "/",
    folders: {
      Sent: { "special-use": "\\Sent" },
      Drafts: { "special-use": "\\Drafts" },
      Junk: { "special-use": "\\Junk" },
      Trash: { "special-use": "\\Trash" },
    },
  },
});

const build = (o: ConstructorParameters<typeof MailComposer>[0]) => new MailComposer(o).compile().build();
const ago = (h: number) => new Date(Date.now() - h * 3_600_000);

async function samplePdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText("INVOICE INV-0457", { x: 60, y: 760, size: 20, font });
  page.drawText("Supply of absorbent booms, 40 units. Test document.", { x: 60, y: 720, size: 12, font });
  return Buffer.from(await doc.save());
}
// 1×1 orange pixel, used as an inline picture.
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z/D/PwAHggJ/Pc0bVwAAAABJRU5ErkJggg==", "base64");

async function samples(address: string): Promise<{ raw: Buffer; flags?: string[]; date: Date }[]> {
  const to = address;
  if (address.startsWith("info@xanthosenergy")) {
    return [
      {
        date: ago(50),
        flags: ["\\Seen"],
        raw: await build({
          from: '"Chidi Okafor" <chidi.okafor@deltamarine.test>',
          to,
          subject: "Invoice INV-0457 for absorbent booms",
          date: ago(50),
          text: "Good afternoon,\n\nPlease find attached our invoice for the absorbent booms delivered last week.\n\nRegards,\nChidi Okafor\nDelta Marine Supplies",
          attachments: [{ filename: "INV-0457.pdf", content: await samplePdf(), contentType: "application/pdf" }],
        }),
      },
      {
        date: ago(20),
        raw: await build({
          from: '"Oilfield Weekly" <news@oilfieldweekly.test>',
          to,
          subject: "This week: produced water rules and NUPRC updates",
          date: ago(20),
          html: `<h2 style="color:#F47216">Oilfield Weekly</h2><p>NUPRC has published new guidance on produced water discharge.</p>
<p><img src="https://example.com/tracker.gif" width="1" height="1" alt=""><img src="https://example.com/banner.jpg" alt="Banner" width="500"></p>
<script>alert("this must never run")</script><p><a href="https://example.com/read">Read the full story</a></p>`,
          text: "Oilfield Weekly. NUPRC has published new guidance on produced water discharge.",
        }),
      },
      {
        date: ago(3),
        raw: await build({
          from: '"Amaka Briggs" <amaka.briggs@niger-delta-oil.test>',
          to,
          cc: '"Tunde Bello" <tunde.bello@niger-delta-oil.test>',
          subject: "Request for quotation: tank cleaning at Gbarain flow station",
          date: ago(3),
          text: "Dear Sir/Madam,\n\nWe would like a quotation for cleaning two 5,000-barrel crude storage tanks at our Gbarain flow station, including sludge removal and disposal.\n\nCould you also share your NUPRC and HSE certificates?\n\nKind regards,\nAmaka Briggs\nProcurement, Niger Delta Oil",
        }),
      },
    ];
  }
  if (address.startsWith("info@xanthosfarms")) {
    return [
      {
        date: ago(30),
        raw: await build({
          from: '"Bayelsa Agro Buyers" <orders@bayelsa-agro.test>',
          to,
          subject: "Order: 20 tonnes of palm oil",
          date: ago(30),
          html: `<p>Hello Xanthos Farms,</p><p>We want to order <b>20 tonnes</b> of palm oil for January delivery. Our logo is here: <img src="cid:logo@agro" alt="logo" width="16" height="16"></p><p>Thank you.</p>`,
          attachments: [{ filename: "logo.png", content: pixel, cid: "logo@agro" }],
        }),
      },
    ];
  }
  if (address.startsWith("jessie@")) {
    return [
      {
        date: ago(6),
        raw: await build({
          from: '"First Bank Relationship Manager" <rm@bank.test>',
          to,
          subject: "Meeting on Thursday",
          date: ago(6),
          text: "Good day Sir,\n\nConfirming our meeting on Thursday at 11am at your office.\n\nBest regards.",
        }),
      },
    ];
  }
  return [
    {
      date: ago(8),
      raw: await build({
        from: '"A friend" <friend@example.test>',
        to,
        subject: "Private: personal message",
        date: ago(8),
        text: "This is a personal message only the mailbox owner should see.",
      }),
    },
  ];
}

type Server = ReturnType<typeof imapkit>;
const servers = new Map<string, Server>();
const snapFile = (address: string) => path.join(dir, `${address}.json`);

async function main() {
  for (const box of testMailboxes) {
    let storage: object | undefined;
    if (fs.existsSync(snapFile(box.address))) storage = JSON.parse(fs.readFileSync(snapFile(box.address), "utf8"));
    const server = imapkit({
      storage: (storage ?? tree()) as never,
      users: { [box.address]: { password } },
      plugins: ["IDLE", "SPECIAL-USE", "UIDPLUS", "MOVE", "ID", "NAMESPACE", "UNSELECT", "ENABLE", "LITERALPLUS"],
    });
    if (!storage) {
      for (const m of await samples(box.address)) server.control.addMessage("INBOX", { raw: new Uint8Array(m.raw), flags: m.flags ?? [], internaldate: m.date });
    }
    await server.start(box.imapPort, "127.0.0.1");
    servers.set(box.address.toLowerCase(), server);
    console.log(`IMAP  ${box.address.padEnd(28)} 127.0.0.1:${box.imapPort}`);
  }

  // Save every mailbox every few seconds so mail survives a restart.
  const save = () => {
    for (const [address, s] of servers) fs.writeFileSync(snapFile(address), JSON.stringify(s.control.snapshot()));
  };
  setInterval(save, 5000).unref();

  const caught: { id: string; at: Date; from: string; to: string; subject: string; text: string }[] = [];
  for (const f of fs.readdirSync(path.join(dir, "caught")).sort()) {
    const p = await simpleParser(fs.readFileSync(path.join(dir, "caught", f)));
    caught.push({ id: f, at: p.date ?? new Date(), from: p.from?.text ?? "", to: [p.to].flat().map((t) => t?.text).join(", "), subject: p.subject ?? "", text: p.text ?? "" });
  }

  const smtp = new SMTPServer({
    authOptional: true,
    allowInsecureAuth: true,
    disabledCommands: ["STARTTLS"],
    size: 30 * 1024 * 1024,
    onAuth(auth, _session, cb) {
      const ok = auth.password === password && (servers.has(String(auth.username).toLowerCase()) || auth.username === "hub");
      cb(ok ? null : new Error("Invalid username or password"), ok ? { user: auth.username } : undefined);
    },
    onData(stream, session, cb) {
      const chunks: Buffer[] = [];
      stream.on("data", (c: Buffer) => chunks.push(c));
      stream.on("end", async () => {
        const raw = Buffer.concat(chunks);
        const outside: string[] = [];
        for (const rcpt of session.envelope.rcptTo) {
          const local = servers.get(rcpt.address.toLowerCase());
          if (local) local.control.addMessage("INBOX", { raw: new Uint8Array(raw) });
          else outside.push(rcpt.address);
        }
        if (outside.length) {
          const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.eml`;
          fs.writeFileSync(path.join(dir, "caught", id), raw);
          const p = await simpleParser(raw);
          caught.push({ id, at: new Date(), from: p.from?.text ?? "", to: outside.join(", "), subject: p.subject ?? "", text: p.text ?? "" });
          console.log(`SMTP  caught "${p.subject}" for ${outside.join(", ")}`);
        }
        cb();
      });
    },
  });
  smtp.listen(1025, "127.0.0.1", () => console.log("SMTP  127.0.0.1:1025 (test mailboxes deliver locally; everything else is caught)"));

  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  http
    .createServer((_req, res) => {
      const rows = [...caught]
        .reverse()
        .map(
          (m) =>
            `<article><h2>${esc(m.subject || "(no subject)")}</h2><p class="meta">From ${esc(m.from)}<br>To ${esc(m.to)}<br>${esc(m.at.toLocaleString("en-GB", { timeZone: "Africa/Lagos" }))}</p><pre>${esc(m.text)}</pre></article>`,
        )
        .join("");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><meta charset="utf-8"><title>Caught mail</title><style>body{font:14px system-ui;max-width:760px;margin:2rem auto;padding:0 1rem;color:#111}article{border:1px solid #e5e7eb;border-radius:12px;padding:1rem 1.25rem;margin:1rem 0}h2{font-size:16px;margin:0}.meta{color:#6b7280;font-size:13px}pre{white-space:pre-wrap;font:inherit;background:#f5f6f8;padding:.75rem;border-radius:8px}</style>
<h1>Caught mail (${caught.length})</h1><p class="meta">Mail sent from the Hub to addresses outside the test mailboxes. Nothing here was really delivered.</p>${rows || "<p>Nothing yet.</p>"}`);
    })
    .listen(1080, "127.0.0.1", () => console.log("Web   http://localhost:1080 (caught mail)"));

  for (const sig of ["SIGINT", "SIGTERM"] as const)
    process.on(sig, () => {
      save();
      process.exit(0);
    });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
