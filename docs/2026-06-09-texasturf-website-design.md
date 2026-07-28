# TexasTurf showpiece website — design spec

Date: 2026-06-09
Status: v2 implemented (see "v2 redesign" below). v1 (dark luxe + WebGL grass) superseded by Stefan's feedback: match texasturfusa.com branding, modern/clean/easy to navigate, real photography instead of stylized grass.

## v2 redesign — "Clean Pro" (current)

Brand extracted from live texasturfusa.com (page-builder CSS + screenshots):
- Palette: white + #f7f8f6 sections, charcoal #2d2d2d text, lime green accent family (#6bb00b primary, #87e71a highlight), deep green-black dark sections/header/footer
- Font: Montserrat (the site's actual brand font), 700/800 headings
- Hero: real project photo (DSC04679 — wide sunlit lawn) with dark overlay, not WebGL
- Photo casting from their own /wp-content/uploads (hotlinked for prototype; self-host at deploy):
  hero=DSC04679-transformed · lawns=down-net…100 · pet=down-net…141 (dog) · putting=58bce7fc (sunset green) · pool=d9730d70 (dusk pool panorama) · commercial=DJI_0412 (park aerial) · builders=DJI_0493 (neighborhood aerial) · gallery adds: ce602aeb, 2a9089b3, Zw-4, down-net…124, 57726d60
- Structure: sticky white header → photo hero → trust strip → services (6 photo cards) → why no-infill (split + clean exploded layer diagram kept, restyled light) → stats (dark band) → process 4-step → gallery strip → service area (Texas SVG + chips) → CTA band → dark footer
- Motion: restrained — fade-up reveals, hero photo slow zoom, card hover lift, counters; preloader/custom cursor/marquees/3D tilt/WebGL all removed
- Keeps: LocalBusiness JSON-LD, ?nopreload + ?capture hooks, reduced-motion support, same real NAP/contact facts

## v1 spec (superseded)

## Purpose

A public marketing site for TexasTurf (texasturfusa.com) that sells the premium story: AGL Grass certified installer, no-infill turf engineered for Texas heat. Single page, maximal design quality, deployable as static files anywhere (Vercel/Netlify/S3).

This is separate from `texasturf-os` (internal ops app — untouched).

## Content sources (all from the vault + SEO folder; nothing invented)

- Brand: dark green primary, Barlow Condensed primary font (`03-Marketing/Brand-Identity.md`)
- Product: AGL Grass — no-infill thatch-zone construction, cool yarn, 15-year limited warranty, no crumb rubber, pet urine drains through, powerwash friendly (`TexasTurf-SEO/pillar-pages/agl-grass-installer.md`, `no-infill-artificial-turf.md`)
- Company: since 2012; owners Stefan & Troy Fulks, AGL Grass certified; sister company to AGL Grass Texas; HQ 15416 Stroup Circle, Lakeway TX 78734; ~80-mile Austin service radius; multi-brand installer
- Contact: (512) 890-2354, texasturfusa.com
- Financing: Wisetack up to $25,000, prequalify without affecting credit
- Services: backyard lawns, pet turf, putting greens, pool surrounds, commercial/HOA, builder partnerships (`01-Services/Service-Catalog.md`)
- Service area: Austin metro (Austin, Round Rock, Buda, Pflugerville, Lakeway, Lago Vista, Manor, Jonestown, Burnet), Hill Country (Horseshoe Bay, Spicewood, Marble Falls), San Marcos/Kyle

Excluded deliberately: pricing numbers, client/builder names, payment terms, anything operational/confidential per vault security policy.

## Aesthetic direction: "Engineered Nature" — dark luxury × organic

Cinematic dark site: deep green-black (dense turf at dusk) with vivid turf-green accent and warm Texas-sun gold. Massive uppercase Barlow Condensed display type (brand font), Barlow for body, Instrument Serif italic as an editorial accent for eyebrows/keywords. Grain overlay, atmospheric gradients, generous negative space with grid-breaking moments.

The unforgettable thing: a full-viewport WebGL field of ~70k instanced grass blades swaying in shader-driven wind that reacts to the cursor, under a huge headline.

## Approaches considered

1. **Static single-page site (chosen)** — index.html + CSS + JS modules, Three.js via CDN import map. No build step, instantly previewable/deployable, perfect for a showpiece one-pager. Risk: CDN dependency → mitigated with WebGL feature-detect + full CSS fallback hero.
2. Vite + TS + npm Three.js — better long-term tooling, but adds build step and node_modules for no visual gain on a one-pager.
3. Next.js + React Three Fiber — matches texasturf-os stack, but heavyweight for a static marketing page; SSR adds nothing since content is inline.

## Sections

1. **Preloader** — brand wordmark + percentage sweep, ~1s, skipped under reduced-motion
2. **Hero** — WebGL grass field, staggered masked-line headline ("THE LAWN / TEXAS / COULDN'T KILL"), CTA pair, marquee trust ticker
3. **Manifesto** — editorial statement with per-word scroll reveal
4. **The System** — no-infill explainer with scroll-driven 3D exploded layer diagram (turf → thatch zone → base → drainage), spec readouts
5. **Services** — six 3D tilt cards with glare sheen (lawns, pet, putting greens, pools, commercial/HOA, builders)
6. **Stats band** — animated counters: est. 2012, 15-yr warranty, 80-mi radius, $25K financing, 0 infill
7. **Process** — 4 steps with animated progress line
8. **Service area** — SVG Texas outline with glowing Austin marker + city list marquee
9. **CTA** — giant headline, tel: and mailto: actions (no fake form/backend)
10. **Footer** — address, AGL Grass Texas sister-company note, certifications

## Motion & 3D inventory

- Three.js instanced grass: custom vertex shader (wind noise + cursor gust), color gradient root→tip, fog; paused when off-screen/hidden tab; blade count scales down on mobile
- Scroll-driven exploded 3D layer stack (CSS 3D transforms + scroll progress)
- 3D perspective tilt cards with specular glare following cursor
- IntersectionObserver staggered reveals, masked line/word splits
- Animated counters, marquees, magnetic buttons, custom cursor (dot + lagging ring)
- `prefers-reduced-motion`: kills preloader/parallax/marquees/cursor/WebGL sway; all content remains fully accessible

## Files

- `index.html` — all content, semantic landmarks, schema.org LocalBusiness JSON-LD
- `css/styles.css` — design tokens + full system
- `js/grass.js` — WebGL hero (ES module, imports three from CDN import map)
- `js/main.js` — interactions (cursor, reveals, tilt, counters, exploded diagram, preloader)
