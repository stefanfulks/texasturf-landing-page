# TexasTurf landing page — lead form → Slack

Date: 2026-07-27
Status: approved, building

## Goal
Add a simple lead-capture form (name + phone only) to the static landing page
(`texasturf-site`, deployed on Vercel). On submit, alert the TexasTurf Slack
channel `texasturf-new-leads`. Also update the page's click-to-call number.

Automated outbound call (AI voice agent) is explicitly **parked for phase 2** —
the backend is structured so it can be added without reworking the form.

## Decisions
- **Fields:** Name + Phone only. Nothing else.
- **Phone number:** replace ALL landing-page instances of `(512) 890-2354`
  with `(512) 714-2243` (7 spots: 2 meta tags, JSON-LD `telephone`, header,
  mobile menu, CTA button, footer).
- **Slack delivery:** Slack Incoming Webhook → channel `texasturf-new-leads`
  (TexasTurf workspace). Webhook URL stored as Vercel env var
  `SLACK_LEAD_WEBHOOK_URL`, never in client code.

## Architecture
Static site + one Vercel serverless function.

### `api/lead.js` (new — Node serverless function)
- Accepts `POST` only (405 otherwise).
- Body: `{ name, phone, company }` — `company` is a hidden honeypot.
- Validation: name non-empty (<120 chars); phone has >= 7 digits after
  stripping non-digits; honeypot must be empty (bots fill it → silently 200).
- Posts a Block-Kit / text message to Slack via `SLACK_LEAD_WEBHOOK_URL`:
  `🌱 New website lead — <name> · 📞 <phone> · via texasturf-site · <time CT>`
- Returns `{ ok: true }` on success, `{ ok: false, error }` on failure.
- If the env var is missing, returns 500 with a clear message (logged, not leaked).

### `index.html`
- Add a "Request a callback" card inside the existing `#contact` CTA band.
- Two inputs (Name, Phone) + hidden honeypot + submit button.
- Keeps the existing "Call (512) 714-2243" button alongside.
- Progressive enhancement: form has a real `action`/`method` fallback is not
  needed (JS handles it); without JS the button still submits to `/api/lead`
  which returns JSON — acceptable minimal fallback.

### `js/main.js`
- Intercept form submit, `fetch('/api/lead', {POST, json})`.
- Disable button + show "Sending…"; on success swap card body for an inline
  "✅ Thanks — we'll reach out shortly." On error, show retry message + keep
  the phone number visible.

### `css/styles.css`
- `.lead-form` card styled for the dark CTA band (light glass card, lime submit),
  matching existing tokens (`--radius`, `--lime`, Montserrat).

## Spam protection
- Hidden honeypot field (`company`). Basic length/format validation.
- (Rate limiting deferred — low traffic; can add later via Vercel KV if abused.)

## Deploy
- `vercel --prod` from `texasturf-site/` (project already linked via `.vercel/`).
- Adding `api/` promotes the project to a Functions deployment; static files
  continue to serve as-is.
- Set env var: `SLACK_LEAD_WEBHOOK_URL` (from Stefan's webhook) before/at deploy.

## Phase 2 (parked)
AI voice agent auto-call to the lead. `api/lead.js` will gain a second side
effect (trigger the voice-agent call) after the Slack post. Vendor TBD.
