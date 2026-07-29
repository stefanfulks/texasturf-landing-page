# TexasTurf — lead-capture landing page

Live: **https://texasturf-site.vercel.app**

A single-page, zero-dependency landing page for paid traffic. Static HTML/CSS/JS
plus two Vercel serverless functions. No build step, no framework.

## What it does

1. **Capture** — a 3-step form (project type → name/phone/email → free estimate
   or 5-minute call). The lead posts to Slack the moment step 3 is submitted, so
   an abandoned booking is still a captured lead.
2. **Qualify** — the estimate path asks size, timeline, budget and address. Every
   required question has an "I'm not sure" escape that reroutes to a discovery
   call rather than dead-ending.
3. **Book** — an embedded Google Calendar appointment schedule. On completion the
   calendar is replaced by a confirmation card with add-to-calendar links.
4. **Price** — a ballpark calculator gated behind contact details, with the
   price-match guarantee and a "not a quote" disclosure alongside the figure.

## Layout

```
index.html          the whole page
css/styles.css      all styles (light theme, brand tokens in :root)
js/main.js          all behaviour, plain ES module, no dependencies
api/lead.js         POST → validates, escapes, posts to Slack
api/quote-email.js  POST → emails the ballpark quote
assets/compare/     three before/after pairs for the sliders
assets/offers/      product shots for the bonus packages
assets/photos/      self-hosted project photography
```

## Configuration

Booking calendars are two attributes on `<body>` in `index.html`:

```html
data-cal-discovery="https://calendar.app.google/..."
data-cal-estimate="https://calendar.app.google/..."
```

Server-side settings are environment variables in Vercel — never committed:

| Variable | Purpose | Required |
|---|---|---|
| `SLACK_LEAD_WEBHOOK_URL` | posts every lead to Slack | yes |
| `GOOGLE_MAPS_API_KEY` | driving distance from the warehouse in Slack alerts | no |
| `WAREHOUSE_ADDRESS` | origin for that distance | no |
| `SLACK_URGENT_MENTION` | who gets pinged on an ASAP request (default `<!here>`) | no |
| `RESEND_API_KEY` | sends the quote email | no |

## Conventions

- **Bump the cache-buster on every CSS/JS change.** Assets are served
  `immutable` for a year, so `?v=N` in `index.html` is the only thing that
  invalidates them. Stale files otherwise.
- **Graceful degradation is deliberate.** Missing calendar links fall back to
  "we'll call you to schedule"; a before/after pair that fails to load removes
  itself; the whole slider section hides if none load. Nothing half-built ships.
- **Claims on this page are customer-facing promises.** Pricing, warranties and
  the guarantees are real commitments — check with Stefan before editing them.

## Local development

```bash
vercel dev
```

Serves the static files and the API routes together on `localhost:3000`.
Without `SLACK_LEAD_WEBHOOK_URL` set, form submissions return 500 and the
booking flow will not advance — export it first when testing the funnel.
