# Cowork prompt — finish the TexasTurf booking flow

Paste everything between the lines into a Cowork session.

---

TASK: Create two Google Calendar appointment schedules for TexasTurf, then wire
them (and two env vars) into the live landing page.

## Background
The landing page https://texasturf-site.vercel.app already has a working 3-step
lead form. After someone enters name/phone/email they choose one of two paths,
and the page then shows a booking calendar embedded in the card:

  • "Free on-site estimate" → they answer 4 quick questions (size, timeline,
    budget, address) → then book an ESTIMATE appointment
  • "Quick 5-min call" → they book a DISCOVERY CALL immediately, or click
    "Call me as soon as possible" which fires an urgent Slack alert instead

Right now BOTH calendars are missing, so the page falls back to
"We'll call you today to lock in a time." Nothing is broken — it just needs the
two links. Local repo: /Users/stefanfulks/texasturf-claude/texasturf-site

## STEP 1 — Create the two appointment schedules (browser, uses my Google login)

Go to https://calendar.google.com on the TexasTurf Google account
(team@texasturfusa.com). Click **Create → Appointment schedule** for each:

### A. "Discovery Call — TexasTurf" (5 minutes)
- Appointment duration: **5 minutes**
- General availability: weekdays, roughly 8:00am–6:00pm Central
- Buffer time between appointments: 5 minutes
- Maximum bookings per day: leave default
- Minimum notice: 1 hour (so people can book same-day)
- Booking form: ask for **Name, Email, Phone number** (phone is important)
- Booking page title: "Book your 5-minute call"
- Confirm the timezone is **Central Time (America/Chicago)**
- Save, then click **Share → Copy link**. It looks like
  `https://calendar.app.google/XXXXXXXXXXXX`

### B. "Free On-Site Estimate — TexasTurf" (60 minutes)
- Appointment duration: **60 minutes**
- General availability: weekdays 8:00am–5:00pm Central
- Buffer time: **30 minutes** (drive time between yards)
- Minimum notice: **24 hours**
- Booking form: ask for **Name, Email, Phone number**, and add a custom question
  "Project address" if the form allows it
- Booking page title: "Book your free on-site estimate"
- Timezone: **Central Time**
- Save, then **Share → Copy link**

IMPORTANT: appointment schedules only produce a public booking link if the
calendar's sharing allows it. If the link 404s in an incognito window, open the
schedule settings and make sure booking is open to anyone with the link.
Test BOTH links in an incognito window before continuing.

## STEP 2 — Put the two links in the page

Edit /Users/stefanfulks/texasturf-claude/texasturf-site/index.html.
Near the top, the `<body>` tag has two empty attributes:

```html
<body
  data-cal-discovery=""
  data-cal-estimate="">
```

Fill them in exactly like this (keep the quotes):

```html
<body
  data-cal-discovery="https://calendar.app.google/DISCOVERY_LINK_HERE"
  data-cal-estimate="https://calendar.app.google/ESTIMATE_LINK_HERE">
```

Then bump BOTH cache-busters in the same file (the site sends year-long
immutable cache headers, so stale files stick without this). Find:
`css/styles.css?v=7` and `js/main.js?v=7` → change both `7` to `8`.

## STEP 3 — Add two environment variables in Vercel

From /Users/stefanfulks/texasturf-claude/texasturf-site run:

```
vercel env add GOOGLE_MAPS_API_KEY production
vercel env add WAREHOUSE_ADDRESS production
```

- **GOOGLE_MAPS_API_KEY** — makes the Slack alert say how far each lead is from
  the warehouse ("12.4 mi · ~22 mins drive"). Without it the Slack message still
  shows the address as a clickable Google Maps link, just no mileage.
  Get one at https://console.cloud.google.com/ → create/select a project →
  APIs & Services → **Enable "Distance Matrix API"** → Credentials → Create API
  key. Restrict the key to the Distance Matrix API.
- **WAREHOUSE_ADDRESS** — the address distances are measured FROM. Ask Stefan
  for the actual crew yard/warehouse address. If he doesn't answer, use
  `15416 Stroup Circle, Lakeway, TX 78734` (the address already on the site).

There is also an optional **SLACK_URGENT_MENTION** var. The "call me ASAP"
button currently posts `<!here>` to #leads, which pings everyone currently
online. If that's too noisy, set it to a specific user like `<@U01234567>`, or
to a single space to disable pinging.

## STEP 4 — Deploy and verify

```
vercel --prod --yes
```

Then verify ALL of these and report the results:

1. Open https://texasturf-site.vercel.app, fill the hero form
   (any name + phone), choose **"Quick 5-min call"**, click Continue.
   → The discovery calendar should appear EMBEDDED in the card (not a fallback
   message), showing real available times.
2. Go back, choose **"Free on-site estimate"**, answer the 4 questions
   (use a real Austin address). → The estimate calendar should embed.
3. Book one test appointment on each calendar. Confirm both land on the
   TexasTurf Google Calendar.
4. Check Slack **#leads** — you should see a "Lead qualified" message that
   includes Size, Timeline, Budget, and the **Address with mileage from the
   warehouse** (mileage only appears if the Maps key is working).
5. Test the urgent path: choose "Quick 5-min call" → click **"Call me as soon
   as possible"**. → Slack should get a 🚨 ASAP CALLBACK message.
6. Run this and confirm HTTP 200:

```
curl -s -X POST https://texasturf-site.vercel.app/api/lead -H 'Content-Type: application/json' -d '{"name":"Cowork Verify","phone":"5127142243","projectType":"Pet Turf","path":"Free estimate","stage":"qualified","size":"1,000 – 2,500 sq ft","timeline":"Within 1 month","address":"1200 Barton Springs Rd, Austin, TX 78704"}' -w '\n[HTTP %{http_code}]\n'
```

REPORT BACK: both calendar links, whether mileage showed up in Slack, and the
curl status code. Then delete the test bookings from the calendar and ask
Stefan to delete the test messages from #leads (deleting Slack messages is
blocked for agents).

## Notes
- Do NOT commit the Maps API key anywhere — it goes in Vercel env only.
- Don't change anything else in the repo; only index.html + the env vars.
- If Google Calendar appointment schedules aren't available on this account
  (they need a personal Google account or Workspace Business Standard+), STOP
  and tell Stefan — the alternative is a free Cal.com account, and the same two
  `data-cal-*` attributes accept a Cal.com link without any code change.

---
