// Vercel serverless function: receive a website lead and alert Slack.
// Fields: name, phone, projectType. `company` is a hidden honeypot (bots fill it).
// Requires env var SLACK_LEAD_WEBHOOK_URL (a Slack Incoming Webhook URL).

// What each project type was promised on the page — sent to Slack so the rep
// opening the call knows exactly what the lead is expecting.
const OFFERS = {
  "Residential Lawn / Landscape": "3D Luxury Landscape Design ($2,500 value) + Home Care Package — $7,500+ install",
  "Pet Turf": "ProVetLogic Pet Turf Care Package ($7,500+ install)",
  "Putting Green": "Golf Galaxy gift card — $500 ($7.5k–$15k) / $1,000 ($15k+)",
  "Other / Not sure yet": "Package TBD — confirm on the call",
};

// A no-JS visitor submits natively and would otherwise land on raw JSON.
// Detect that case and answer with a real HTML page instead.
function wantsHtml(req) {
  const accept = String(req.headers["accept"] || "");
  return accept.includes("text/html");
}
function htmlPage(title, body, ok) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · TexasTurf</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#101b12;color:#fff;
font-family:"Helvetica Neue",Arial,sans-serif;text-align:center;padding:2rem}
.c{max-width:34rem}h1{font-size:1.6rem;margin:0 0 .6rem}p{color:rgba(255,255,255,.78);line-height:1.6}
a{display:inline-block;margin-top:1.4rem;background:#6bb00b;color:#0d1a06;font-weight:700;
padding:.9em 1.8em;border-radius:99px;text-decoration:none}
.m{font-size:2.6rem;margin-bottom:.6rem}</style></head><body><div class="c">
<div class="m">${ok ? "✓" : "!"}</div><h1>${title}</h1><p>${body}</p>
<a href="/">Back to TexasTurf</a></div></body></html>`;
}

// Warehouse / office origin used for the "how far out is this lead?" line.
// Override with WAREHOUSE_ADDRESS if the crew yard differs from the office.
const WAREHOUSE = process.env.WAREHOUSE_ADDRESS || "15416 Stroup Circle, Lakeway, TX 78734";

// Exact driving distance when a Maps key is present; otherwise we just report
// the raw address and let the rep judge. We never guess a number.
async function distanceFromWarehouse(address) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key || !address) return null;
  try {
    const url =
      "https://maps.googleapis.com/maps/api/distancematrix/json" +
      `?origins=${encodeURIComponent(WAREHOUSE)}` +
      `&destinations=${encodeURIComponent(address)}` +
      `&units=imperial&key=${key}`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(url, { signal: ctrl.signal }).finally(() => clearTimeout(t));
    if (!r.ok) return null;
    const j = await r.json();
    const el = j?.rows?.[0]?.elements?.[0];
    if (!el || el.status !== "OK") return null;
    return { miles: el.distance?.text, drive: el.duration?.text };
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  // Vercel parses JSON bodies automatically; guard for form-encoded too.
  const body = typeof req.body === "string" ? safeParse(req.body) : req.body || {};
  const name = String(body.name || "").trim();
  const phoneRaw = String(body.phone || "").trim();
  const projectType = String(body.projectType || "").trim().slice(0, 60);
  let email = String(body.email || "").trim().slice(0, 160);
  const path = String(body.path || "").trim().slice(0, 40);
  const stage = String(body.stage || "new").trim().slice(0, 20);
  const urgent = body.urgent === true;
  const address = String(body.address || "").trim().slice(0, 200);
  const size = String(body.size || "").trim().slice(0, 40);
  const timeline = String(body.timeline || "").trim().slice(0, 40);
  const budget = String(body.budget || "").trim().slice(0, 40);
  const switchedFrom = String(body.switchedFrom || "").trim().slice(0, 40);
  const turfType = String(body.turfType || "").trim().slice(0, 40);
  const application = String(body.application || "").trim().slice(0, 40);
  const quoteLow = Number.isFinite(+body.quoteLow) ? Math.round(+body.quoteLow) : null;
  const quoteHigh = Number.isFinite(+body.quoteHigh) ? Math.round(+body.quoteHigh) : null;
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) email = ""; // drop junk rather than relay it
  const honeypot = String(body.company || "").trim();

  // Honeypot tripped → pretend success, drop silently.
  if (honeypot) {
    console.warn("lead dropped by honeypot", {
      phoneTail: phoneRaw.replace(/\D/g, "").slice(-4),
      ua: req.headers["user-agent"],
    });
    return res.status(200).json({ ok: true });
  }

  const asHtml = wantsHtml(req);
  const fail = (code, msg) => {
    if (asHtml) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.status(code).send(htmlPage("We didn’t get that", msg, false));
    }
    return res.status(code).json({ ok: false, error: msg });
  };

  if (!name || name.length > 120) {
    return fail(400, "Please enter your name.");
  }
  const digits = phoneRaw.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return fail(400, "Please enter a valid phone number.");
  }

  const webhook = process.env.SLACK_LEAD_WEBHOOK_URL;
  if (!webhook) {
    console.error("SLACK_LEAD_WEBHOOK_URL is not set");
    return fail(500, "Something went wrong on our end. Please call (512) 714-2243.");
  }

  const when = new Date().toLocaleString("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const phone = formatPhone(digits);

  // closed set — never echo an arbitrary string into Slack
  const typeLabel = Object.prototype.hasOwnProperty.call(OFFERS, projectType)
    ? projectType
    : "Not specified";
  const promised = OFFERS[typeLabel];

  const dist = address ? await distanceFromWarehouse(address) : null;

  const PATHS = { "Free estimate": "📐 Free on-site estimate", "Discovery call": "📞 5-min discovery call" };
  const pathLabel = PATHS[path] || "";

  const isAsap = stage === "asap";
  const isQualified = stage === "qualified";
  const isQuote = stage === "quote";
  const usd = (n) => "$" + n.toLocaleString("en-US");

  // Only the SERVER decides when to ping the channel — never user input.
  const mention = process.env.SLACK_URGENT_MENTION || "<!here>";
  const headline = isAsap
    ? `${mention} 🚨 *ASAP CALLBACK REQUESTED* — call *${esc(name)}* now`
    : isQuote
    ? `🧮 *Pricing calculator lead* — ${esc(name)}`
    : isQualified
    ? `✅ *Lead qualified* — ${esc(name)}`
    : `🌱 *New website lead* — _${esc(typeLabel)}_`;

  const text = isAsap
    ? `🚨 ASAP callback — ${esc(name)} · ${phone} · ${esc(typeLabel)}`
    : isQuote
    ? `🧮 Pricing lead — ${esc(name)} · ${phone}` +
      (quoteLow && quoteHigh ? ` · ${usd(quoteLow)}–${usd(quoteHigh)}` : "")
    : `${isQualified ? "✅ Lead qualified" : "🌱 New website lead"} — *${esc(name)}*  ·  📞 ${phone}` +
      `  ·  ${esc(typeLabel)}  ·  _via texasturf-site · ${when} CT_`;

  const fields = [
    { type: "mrkdwn", text: `*Name:*\n${esc(name)}` },
    { type: "mrkdwn", text: `*Phone:*\n<tel:+1${digits}|${phone}>` },
    { type: "mrkdwn", text: `*Project:*\n${esc(typeLabel)}` },
  ];
  if (pathLabel) fields.push({ type: "mrkdwn", text: `*Wants:*\n${pathLabel}` });
  if (email) fields.push({ type: "mrkdwn", text: `*Email:*\n<mailto:${encodeURI(email)}|${esc(email)}>` });
  if (turfType) fields.push({ type: "mrkdwn", text: `*Turf system:*\n${esc(turfType)}` });
  if (application) fields.push({ type: "mrkdwn", text: `*Application:*\n${esc(application)}` });
  if (quoteLow && quoteHigh) {
    fields.push({ type: "mrkdwn", text: `*Ballpark shown:*\n${usd(quoteLow)} – ${usd(quoteHigh)}` });
  }
  if (size) fields.push({ type: "mrkdwn", text: `*Size:*\n${esc(size)}` });
  if (timeline) fields.push({ type: "mrkdwn", text: `*Timeline:*\n${esc(timeline)}` });
  if (budget) fields.push({ type: "mrkdwn", text: `*Budget:*\n${esc(budget)}` });
  if (address) {
    const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    const far = dist ? `${dist.miles} · ~${dist.drive} drive` : "distance unavailable";
    fields.push({ type: "mrkdwn", text: `*Address:*\n<${maps}|${esc(address)}>\n_${esc(far)} from the warehouse_` });
  }
  if (promised) fields.push({ type: "mrkdwn", text: `*Promised offer:*\n${promised}` });

  const contextBits = [`via texasturf-site · ${when} CT`];
  if (switchedFrom) contextBits.unshift("Couldn’t answer a qualifying question — routed to a discovery call");
  if (isAsap) contextBits.unshift("Visitor asked to be called immediately");
  if (isQuote) contextBits.unshift("Saw a ballpark range on the pricing calculator — send the PDF");

  const payload = {
    text,
    blocks: [
      { type: "section", text: { type: "mrkdwn", text: headline } },
      { type: "section", fields },
      { type: "context", elements: [{ type: "mrkdwn", text: contextBits.join(" · ") }] },
    ],
  };

  // Slack is the only store — log first so a webhook failure is still recoverable.
  console.log("LEAD", JSON.stringify({ stage, path, name, phone, email, projectType: typeLabel, size, timeline, budget, address, when }));

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const r = await fetch(webhook, {
      signal: controller.signal,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).finally(() => clearTimeout(timeout));
    if (!r.ok) {
      const detail = await r.text();
      console.error("Slack webhook failed:", r.status, detail);
      return fail(502, "Could not send. Please call us at (512) 714-2243.");
    }
  } catch (err) {
    console.error("Slack webhook error:", err);
    return fail(502, "Could not send. Please call us at (512) 714-2243.");
  }

  if (asHtml) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res
      .status(200)
      .send(htmlPage("You’re on the list.",
        "We’ll call you today to schedule your free on-site measure.", true));
  }
  return res.status(200).json({ ok: true });
}

// Slack mrkdwn treats <...> as control syntax: an unescaped name like
// "<!channel>" would ping the whole channel, and "<https://evil|Click>"
// would inject a link into the sales channel. Escape before interpolating.
function esc(v) {
  return String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\s+/g, " ")
    .trim();
}

function safeParse(s) {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

function formatPhone(digits) {
  const d = digits.length === 11 && digits[0] === "1" ? digits.slice(1) : digits;
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  return digits;
}
