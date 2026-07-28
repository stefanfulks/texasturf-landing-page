// Vercel serverless function: email the visitor a PDF copy of the ballpark
// estimate they just saw on the pricing calculator.
//
// Deliberately dependency-free: the PDF is assembled by hand (Helvetica only,
// one page) and Resend is called over its plain REST API. The site ships with
// zero npm dependencies and this keeps it that way.
//
// Env:
//   RESEND_API_KEY   - required to actually send. Missing => 200 {sent:false},
//                      so the page quietly falls back to download-only.
//   QUOTE_FROM_EMAIL - optional, e.g. "TexasTurf <estimates@texasturfusa.com>".
//                      Must be on a domain verified in Resend.
//   QUOTE_BCC_EMAIL  - optional, drop a copy in the team inbox.

const FROM_DEFAULT = "TexasTurf <onboarding@resend.dev>";
const PHONE = "(512) 714-2243";

/* ------------------------------------------------------------------ PDF --- */

// Helvetica has no glyphs for smart quotes/em dashes in WinAnsi-by-default
// readers, and a stray byte corrupts the whole stream. Normalise hard.
function pdfText(v) {
  return String(v == null ? "" : v)
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[  ]/g, " ")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

// Crude but adequate width model for Helvetica at a given size, used only to
// wrap the legal paragraph. Overestimating slightly is safe.
function wrap(text, size, maxWidth) {
  const per = size * 0.5;
  const max = Math.max(8, Math.floor(maxWidth / per));
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    if (!line) line = w;
    else if ((line + " " + w).length <= max) line += " " + w;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

function buildQuotePdf(q) {
  const W = 612, H = 792;
  const ops = [];
  const green = "0.267 0.478 0.043";

  // header band
  ops.push(`${green} rg`, `0 ${H - 76} ${W} 76 re f`);
  ops.push("1 1 1 rg");
  ops.push(`BT /F2 22 Tf 48 ${H - 42} Td (TexasTurf) Tj ET`);
  ops.push(`BT /F1 10 Tf 48 ${H - 60} Td (Artificial turf, installed right. ${pdfText(PHONE)}  |  texasturfusa.com) Tj ET`);

  let y = H - 118;
  const line = (t, font, size, gap, color) => {
    ops.push(`${color || "0.10 0.12 0.10"} rg`);
    ops.push(`BT /${font} ${size} Tf 48 ${y} Td (${pdfText(t)}) Tj ET`);
    y -= gap;
  };

  line("YOUR BALLPARK ESTIMATE", "F2", 9, 34, "0.45 0.47 0.45");
  line(`${q.rangeText}`, "F2", 30, 26, green);
  line(q.metaText, "F1", 10, 30, "0.35 0.37 0.35");

  if (q.forWhom) line(q.forWhom, "F1", 11, 24);

  // divider
  ops.push("0.85 0.87 0.85 rg", `48 ${y + 6} ${W - 96} 0.8 re f`);
  y -= 14;

  line("WHAT THAT INCLUDES", "F2", 9, 20, "0.45 0.47 0.45");
  for (const item of q.includes) {
    ops.push("0.10 0.12 0.10 rg");
    ops.push(`BT /F1 10.5 Tf 48 ${y} Td (- ${pdfText(item)}) Tj ET`);
    y -= 16;
  }

  y -= 10;
  ops.push("0.85 0.87 0.85 rg", `48 ${y + 6} ${W - 96} 0.8 re f`);
  y -= 16;

  if (q.products && q.products.length) {
    line("PRODUCTS WE'D LOOK AT FOR YOU", "F2", 9, 18, "0.45 0.47 0.45");
    line(q.products.join("  |  "), "F1", 10.5, 24);
    line("Final product is chosen together on your free on-site walkthrough.", "F1", 9, 26, "0.45 0.47 0.45");
  }

  line("NEXT STEP", "F2", 9, 18, "0.45 0.47 0.45");
  line(`Book your free on-site measure - or just call ${PHONE}.`, "F1", 11, 30);

  // legal block at the foot
  let ly = 108;
  ops.push("0.45 0.47 0.45 rg");
  for (const l of wrap(
    "Ballpark only - not a quote. Actual pricing depends on site conditions, base prep, access, " +
    "demolition and the product selected, and is confirmed after a free on-site measure. " +
    "We'll beat any written quote for a comparable product and the same scope of work from a " +
    "reputable artificial-turf installer.",
    8.5, W - 96
  )) {
    ops.push(`BT /F1 8.5 Tf 48 ${ly} Td (${pdfText(l)}) Tj ET`);
    ly -= 12;
  }
  ops.push("0.45 0.47 0.45 rg");
  ops.push(`BT /F1 8.5 Tf 48 48 Td (Prepared ${pdfText(q.dateText)} - TexasTurf, Lakeway, TX) Tj ET`);

  const stream = ops.join("\n");

  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] ` +
      "/Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) pdf += `${String(o).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}

/* ---------------------------------------------------------------- email --- */

function esc(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function emailHtml(q) {
  return `<!doctype html><html><body style="margin:0;background:#f4f6f4;font-family:Helvetica,Arial,sans-serif;color:#1a1f1a">
<div style="max-width:560px;margin:0 auto;padding:24px">
  <div style="background:#446f0b;color:#fff;border-radius:14px 14px 0 0;padding:22px 26px">
    <div style="font-size:20px;font-weight:700">TexasTurf</div>
    <div style="font-size:12px;opacity:.85">Artificial turf, installed right.</div>
  </div>
  <div style="background:#fff;border-radius:0 0 14px 14px;padding:26px">
    <p style="margin:0 0 6px;font-size:11px;letter-spacing:.08em;color:#6d726d">YOUR BALLPARK ESTIMATE</p>
    <p style="margin:0 0 4px;font-size:30px;font-weight:700;color:#446f0b">${esc(q.rangeText)}</p>
    <p style="margin:0 0 20px;font-size:13px;color:#6d726d">${esc(q.metaText)}</p>
    <p style="margin:0 0 18px;font-size:15px;line-height:1.6">${q.forWhom ? esc(q.forWhom) + "&nbsp;&mdash; t" : "T"}he full breakdown is attached as a PDF.</p>
    <p style="margin:0 0 10px;font-size:11px;letter-spacing:.08em;color:#6d726d">WHAT THAT INCLUDES</p>
    <ul style="margin:0 0 22px;padding-left:18px;font-size:14px;line-height:1.7">
      ${q.includes.map((i) => `<li>${esc(i)}</li>`).join("")}
    </ul>
    <a href="https://texasturf-site.vercel.app/#top"
       style="display:inline-block;background:#6bb00b;color:#0d1a06;font-weight:700;
              padding:13px 26px;border-radius:99px;text-decoration:none;font-size:15px">
      Book my free on-site estimate</a>
    <p style="margin:20px 0 0;font-size:14px">Or just call <a href="tel:+15127142243" style="color:#446f0b">${PHONE}</a>.</p>
    <p style="margin:22px 0 0;font-size:11px;line-height:1.6;color:#8a8f8a">
      Ballpark only &mdash; not a quote. Actual pricing depends on site conditions, base prep,
      access, demolition and the product selected, and is confirmed after a free on-site measure.</p>
  </div>
</div></body></html>`;
}

/* -------------------------------------------------------------- handler --- */

const usd = (n) => "$" + Number(n).toLocaleString("en-US");

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? safeParse(req.body) : req.body || {};

  const email = String(body.email || "").trim().slice(0, 160);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return res.status(400).json({ ok: false, error: "A valid email is required." });
  }
  if (String(body.company || "").trim()) {
    return res.status(200).json({ ok: true, sent: false }); // honeypot
  }

  const name = String(body.name || "").trim().slice(0, 120);
  const low = Number.isFinite(+body.quoteLow) ? Math.round(+body.quoteLow) : null;
  const high = Number.isFinite(+body.quoteHigh) ? Math.round(+body.quoteHigh) : null;
  if (!low || !high || high < low) {
    return res.status(400).json({ ok: false, error: "Missing estimate range." });
  }

  const q = {
    rangeText: `${usd(low)} - ${usd(high)}`,
    metaText: [
      String(body.application || "").trim(),
      String(body.size || "").trim(),
      String(body.turfType || "").trim(),
    ].filter(Boolean).join("  |  ") || "Installed, all in",
    forWhom: name ? `Prepared for ${name}` : "",
    includes: Array.isArray(body.includes) && body.includes.length
      ? body.includes.slice(0, 10).map((s) => String(s).slice(0, 120))
      : [
          "15-year limited product warranty",
          "5-year workmanship warranty on our labor",
          "We'll beat any written quote",
          "On time, or we pay you $250 a day",
          "Love it or we fix it free - for 5 years",
          "Installed by our own manufacturer-certified crews",
        ],
    products: (Array.isArray(body.products) ? body.products : [])
      .slice(0, 6).map((s) => String(s).slice(0, 60)),
    dateText: new Date().toLocaleDateString("en-US", {
      timeZone: "America/Chicago", month: "long", day: "numeric", year: "numeric",
    }),
  };

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // Not configured yet: the page keeps its download-only behaviour.
    console.warn("RESEND_API_KEY not set - quote email skipped");
    return res.status(200).json({ ok: true, sent: false });
  }

  let pdf;
  try {
    pdf = buildQuotePdf(q);
  } catch (err) {
    console.error("quote pdf build failed:", err);
    return res.status(500).json({ ok: false, error: "Could not build the PDF." });
  }

  const payload = {
    from: process.env.QUOTE_FROM_EMAIL || FROM_DEFAULT,
    to: [email],
    subject: `Your TexasTurf ballpark estimate: ${q.rangeText}`,
    html: emailHtml(q),
    attachments: [{ filename: "TexasTurf-estimate.pdf", content: pdf.toString("base64") }],
  };
  if (process.env.QUOTE_BCC_EMAIL) payload.bcc = [process.env.QUOTE_BCC_EMAIL];

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch("https://api.resend.com/emails", {
      signal: ctrl.signal,
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).finally(() => clearTimeout(t));

    if (!r.ok) {
      // Never echo Resend's body back to the browser - it can contain the key hint.
      console.error("Resend failed:", r.status, await r.text());
      return res.status(502).json({ ok: false, error: "Could not send the email just now." });
    }
  } catch (err) {
    console.error("Resend error:", err);
    return res.status(502).json({ ok: false, error: "Could not send the email just now." });
  }

  console.log("QUOTE_EMAIL", JSON.stringify({ email, low, high }));
  return res.status(200).json({ ok: true, sent: true });
}

function safeParse(s) {
  try { return JSON.parse(s); } catch { return {}; }
}
