/**
 * POST /api/contact — receives a letter from the contact page and emails it.
 *
 * Email goes out through Resend's HTTP API (no SDK needed). Set these in .env.local
 * locally, and in Vercel under Project → Settings → Environment Variables:
 *   RESEND_API_KEY=re_...
 *   CONTACT_TO=hello@yourdomain.com          (where letters arrive; comma-separate for several)
 *   CONTACT_FROM="AlldyStars <letters@yourdomain.com>"   (a sender on a domain verified in Resend)
 *
 * Without RESEND_API_KEY the letter is logged to the server console in development,
 * and the route answers 503 in production so a misconfiguration is never silent.
 *
 * Security (this is the only server code that takes input from strangers):
 *  - same-site only: a request whose Origin is another website is refused
 *  - size and type are checked before the body is read
 *  - every field is length-capped and stripped of control characters (no header
 *    injection through line breaks) and of invisible bidi characters (no
 *    disguised names); the email address is strictly validated
 *  - services are matched against a fixed list
 *  - attachments: an allow-list of document/image types, checked against the
 *    file's actual bytes (a renamed .exe is refused), with a cleaned filename
 *  - everything going into the HTML email is escaped
 *  - honeypot field + per-IP rate limit
 *  - the Resend key stays on the server; errors never echo details to the client
 */

export const runtime = "nodejs";

// Vercel functions reject request bodies over 4.5 MB, so attachments stop at 4 MB
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_BODY_BYTES = 4.5 * 1024 * 1024;
// local part and domain from the usual safe characters, a dotted domain, a 2+ letter TLD
const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*\.[A-Za-z]{2,24}$/;
const LIMITS = { name: 120, company: 160, email: 200, idea: 6000, postscript: 4000 };
// keep in sync with SERVICES in components/ContactLetter/ContactLetter.jsx
const ALLOWED_SERVICES = new Set(["Brand identity", "Website design", "Graphic design", "Data analytics", "Business analytics"]);

/* Attachments: briefs and references only. Each type must also start with the
   right bytes. Macro-capable legacy Office files (.doc/.ppt) and archives (.zip)
   are not accepted — they're the usual way malware is mailed in. Keep in sync
   with ACCEPT in components/ContactLetter/ContactLetter.jsx. */
const ZIP = [0x50, 0x4b, 0x03, 0x04]; // .docx / .pptx / .key are zip packages
const FILE_TYPES = {
  pdf: { magic: [[0x25, 0x50, 0x44, 0x46]] }, // %PDF
  png: { magic: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]] },
  jpg: { magic: [[0xff, 0xd8, 0xff]] },
  jpeg: { magic: [[0xff, 0xd8, 0xff]] },
  webp: { magic: [[0x52, 0x49, 0x46, 0x46]], at8: [0x57, 0x45, 0x42, 0x50] }, // RIFF....WEBP
  docx: { magic: [ZIP] },
  pptx: { magic: [ZIP] },
  key: { magic: [ZIP] },
  txt: { text: true },
  md: { text: true },
};

const startsWith = (buf, sig, offset = 0) => sig.every((b, i) => buf[offset + i] === b);
function checkFile(name, buf) {
  const ext = (String(name).toLowerCase().match(/\.([a-z0-9]{1,5})$/) || [])[1];
  const type = ext && Object.prototype.hasOwnProperty.call(FILE_TYPES, ext) ? FILE_TYPES[ext] : null;
  if (!type) return null;
  if (type.text) {
    // plain text: valid UTF-8 and no binary bytes
    if (buf.includes(0)) return null;
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(buf);
    } catch {
      return null;
    }
    return ext;
  }
  if (!type.magic.some((sig) => startsWith(buf, sig))) return null;
  if (type.at8 && !startsWith(buf, type.at8, 8)) return null;
  return ext;
}
// keep letters, digits, spaces and a few separators; never a path
function cleanFilename(name, ext) {
  const base = String(name || "brief")
    .replace(/\.[^.]*$/, "")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N} ._()-]+/gu, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/^[.\s_]+|[.\s_]+$/g, "")
    .slice(0, 80);
  return `${base || "brief"}.${ext}`;
}

// control characters (keeping \n and \t in multi-line fields) and bidi overrides
const BIDI = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const oneLine = (s) => s.replace(BIDI, "").replace(/[\u0000-\u001F\u007F-\u009F]+/g, " ").replace(/\s{2,}/g, " ").trim();
const multiLine = (s) =>
  s
    .replace(BIDI, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, "")
    .trim();

// Best-effort rate limit (per server instance): 5 letters per IP per 10 minutes.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 5;
}
// Vercel sets x-real-ip / x-forwarded-for itself (a client can't spoof them there)
const clientIp = (request) =>
  (request.headers.get("x-real-ip") || (request.headers.get("x-forwarded-for") || "").split(",")[0] || "").trim() || "local";

// a browser always sends Origin on a POST; only accept our own site
function sameSite(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let originHost;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  return originHost === host.split(",")[0].trim();
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request) {
  if (!sameSite(request)) return json({ ok: false, error: "Not allowed." }, 403);

  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) return json({ ok: false, error: "Invalid form data." }, 415);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) return json({ ok: false, error: "The letter is too large." }, 413);

  const ip = clientIp(request);
  if (limited(ip)) return json({ ok: false, error: "Too many letters — please try again in a few minutes." }, 429);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: "Invalid form data." }, 400);
  }

  // Honeypot: real people never fill this in. Pretend it worked.
  if (String(form.get("website") || "").trim()) return json({ ok: true });

  const raw = (k) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const letter = {
    name: oneLine(raw("name")).slice(0, LIMITS.name),
    company: oneLine(raw("company")).slice(0, LIMITS.company),
    email: oneLine(raw("email")).slice(0, LIMITS.email),
    idea: multiLine(raw("idea")).slice(0, LIMITS.idea),
    postscript: multiLine(raw("postscript")).slice(0, LIMITS.postscript),
    services: [...new Set(form.getAll("services").filter((s) => typeof s === "string" && ALLOWED_SERVICES.has(s)))],
  };
  if (!letter.name || !letter.idea || !EMAIL_RE.test(letter.email)) {
    return json({ ok: false, error: "Name, idea and a valid email are required." }, 422);
  }

  let attachment = null;
  const files = form.getAll("attachment").filter((f) => f && typeof f === "object");
  if (files.length > 1) return json({ ok: false, error: "Please attach a single file." }, 422);
  const file = files[0];
  if (file && file.size > 0) {
    if (file.size > MAX_FILE_BYTES) return json({ ok: false, error: "The attachment is over 4 MB." }, 413);
    const buf = Buffer.from(await file.arrayBuffer());
    const ext = checkFile(file.name, buf);
    if (!ext) return json({ ok: false, error: "That file type isn’t accepted. Send a PDF, image, Word, PowerPoint, Keynote or text file." }, 415);
    attachment = { filename: cleanFilename(file.name, ext), content: buf.toString("base64") };
  }

  const subject = `New letter from ${letter.name}${letter.company ? ` (${letter.company})` : ""}`.slice(0, 200);
  const text = [
    `Hi AlldyStars,`,
    ``,
    `I’m ${letter.name}${letter.company ? ` from ${letter.company}` : ""}.`,
    letter.services.length ? `I’d love your help with: ${letter.services.join(", ")}.` : "",
    ``,
    `Here’s the idea:`,
    letter.idea,
    ``,
    `You can write back to me at ${letter.email}.`,
    ``,
    `Warmly,`,
    letter.name,
    letter.postscript ? `\nP.S. ${letter.postscript}` : "",
  ].join("\n");
  const html = `<div style="font-family:Georgia,serif;font-size:16px;line-height:1.6;color:#0A0A0A">
<p>Hi AlldyStars,</p>
<p>I’m <b>${esc(letter.name)}</b>${letter.company ? ` from <b>${esc(letter.company)}</b>` : ""}.</p>
${letter.services.length ? `<p>I’d love your help with: <b>${letter.services.map(esc).join(", ")}</b>.</p>` : ""}
<p>Here’s the idea:</p><p style="white-space:pre-wrap">${esc(letter.idea)}</p>
<p>You can write back to me at <a href="mailto:${esc(letter.email)}">${esc(letter.email)}</a>.</p>
<p>Warmly,<br>${esc(letter.name)}</p>
${letter.postscript ? `<p style="white-space:pre-wrap"><b style="color:#FF4433">P.S.</b> ${esc(letter.postscript)}</p>` : ""}
</div>`;

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      console.info("[contact] RESEND_API_KEY not set — letter not emailed:\n" + text + (attachment ? `\n[attachment: ${attachment.filename}]` : ""));
      return json({ ok: true, dev: true });
    }
    console.error("[contact] RESEND_API_KEY is not set");
    return json({ ok: false, error: "Contact form is not configured." }, 503);
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || "AlldyStars <onboarding@resend.dev>",
        to: (process.env.CONTACT_TO || "").split(",").map((s) => s.trim()).filter(Boolean),
        reply_to: letter.email,
        subject,
        text,
        html,
        attachments: attachment ? [attachment] : undefined,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      console.error("[contact] Resend error", res.status, (await res.text().catch(() => "")).slice(0, 500));
      return json({ ok: false, error: "Could not send right now." }, 502);
    }
    return json({ ok: true });
  } catch (err) {
    console.error("[contact] send failed", err?.name || "error");
    return json({ ok: false, error: "Could not send right now." }, 502);
  }
}
