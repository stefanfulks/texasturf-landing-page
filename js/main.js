/* TexasTurf — interactions. No dependencies, intentionally light. */

const docEl = document.documentElement;
docEl.classList.remove("no-js");

const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/* ?capture — pin viewport-sized sections for full-page screenshots.
   ?nopreload — kept for URL compatibility (no preloader in this design). */
const PARAMS = new URLSearchParams(location.search);
if (PARAMS.has("capture")) docEl.classList.add("capture-mode");

/* ------------------------------------------------------------
   Header state + mobile menu
   ------------------------------------------------------------ */
(function header() {
  const header = document.getElementById("header");
  const onScroll = () => header.classList.toggle("is-scrolled", scrollY > 12);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const burger = header.querySelector(".header__burger");
  const menu = document.getElementById("mobile-menu");
  const setOpen = (open) => {
    burger.classList.toggle("is-open", open);
    menu.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
  };
  burger.addEventListener("click", () => setOpen(!menu.classList.contains("is-open")));
  menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
})();

/* ------------------------------------------------------------
   Scroll reveals, staggered within their parent
   ------------------------------------------------------------ */
(function reveals() {
  const els = document.querySelectorAll(".reveal");
  if (REDUCED) return; // everything is already visible by default

  const vh = innerHeight;
  const below = [];
  const groups = new Map();
  els.forEach((el) => {
    // anything on the first screen stays visible — no entrance animation
    if (el.getBoundingClientRect().top < vh * 0.92) { el.classList.add("is-in"); return; }
    const parent = el.parentElement;
    const i = groups.get(parent) || 0;
    el.style.setProperty("--d", `${Math.min(i * 0.07, 0.42)}s`);
    groups.set(parent, i + 1);
    below.push(el);
  });

  if (!below.length) return;
  docEl.classList.add("js-anim"); // arm hidden state only for below-the-fold elements

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });

  below.forEach((el) => io.observe(el));
})();

/* ------------------------------------------------------------
   Counters
   ------------------------------------------------------------ */
(function counters() {
  const els = document.querySelectorAll("[data-count]");
  if (!els.length) return;

  const run = (el) => {
    const end = parseInt(el.dataset.count, 10);
    const start = parseInt(el.dataset.start || "0", 10);
    if (REDUCED) { el.textContent = end; return; }
    const DUR = 1500;
    const t0 = performance.now();
    (function tick(now) {
      const p = Math.min((now - t0) / DUR, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(start + (end - start) * eased);
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  };

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { run(entry.target); io.unobserve(entry.target); }
    });
  }, { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
})();

/* ------------------------------------------------------------
   Lead capture — project type unlocks the matching offer,
   then name + phone posts to /api/lead
   ------------------------------------------------------------ */

/* The 3D design comes with every qualifying project. These are the bonus
   that stacks on top, revealed the moment they pick a tile. */
const OFFERS = {
  "Residential Lawn / Landscape": {
    headline: "3D Luxury Landscape Design — a $2,500 value",
    fine: "Plus the TexasTurf Home Care Package. With a qualifying residential installation of $7,500+. Contents may vary.",
    imgs: [
      { src: "assets/offers/rendering.jpg", alt: "3D luxury landscape design rendering" },
      { src: "assets/offers/groomer.png", alt: "Power-grooming turf vacuum" },
    ],
  },
  "Pet Turf": {
    headline: "Complimentary ProVetLogic Pet Turf Care Package",
    fine: "With a qualifying pet-turf installation of $7,500+. Contents may vary.",
    imgs: [{ src: "assets/offers/provetlogic.png", alt: "ProVetLogic turf cleaner and sprayer" }],
  },
  "Putting Green": {
    headline: "Up to a $1,000 Golf Galaxy gift card",
    fine: "$500 on qualifying projects $7,500–$14,999 · $1,000 on $15,000+. Based on signed contract amount; provided after the required project payment is collected.",
    imgs: [{ src: "assets/offers/giftcard.png", alt: "Golf Galaxy gift cards" }],
  },
  "Other / Not sure yet": {
    headline: "We’ll confirm your bonus package on the call",
    fine: "Tell us about the space and we’ll match your project to the right package.",
    imgs: [],
  },
};

(function leadForms() {
  const cards = document.querySelectorAll("[data-lead-card]");
  if (!cards.length) return;

  cards.forEach((card) => {
    const form = card.querySelector(".lead-form");
    if (!form) return;
    const btn = form.querySelector(".lead-form__submit");
    const status = form.querySelector(".lead-form__status");
    const reward = form.querySelector("[data-reward]");
    const rHeadline = form.querySelector("[data-reward-headline]");
    const rFine = form.querySelector("[data-reward-fine]");
    const rMedia = form.querySelector("[data-reward-media]");

    const setStatus = (msg, kind) => {
      status.textContent = msg || "";
      status.classList.toggle("is-error", kind === "error");
      status.classList.toggle("is-ok", kind === "ok");
    };

    form.querySelectorAll("input").forEach((el) =>
      el.addEventListener("input", () => {
        if (el.classList.contains("is-bad")) {
          el.classList.remove("is-bad");
          el.removeAttribute("aria-invalid");
          el.removeAttribute("aria-describedby");
          setStatus("", null);
        }
      })
    );

    /* reveal the matching offer on selection */
    form.querySelectorAll('input[name="projectType"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        const offer = OFFERS[radio.value];
        if (!offer || !reward) return;
        rHeadline.textContent = offer.headline;
        rFine.textContent = offer.fine;
        if (rMedia) {
          rMedia.innerHTML = "";
          const pics = offer.imgs || [];
          pics.forEach((pic, i) => {
            if (i) {
              const plus = document.createElement("span");
              plus.className = "reward__plus";
              plus.setAttribute("aria-hidden", "true");
              plus.textContent = "+";
              rMedia.appendChild(plus);
            }
            const im = document.createElement("img");
            im.className = "reward__img";
            im.src = pic.src;
            im.alt = pic.alt || "";
            im.loading = "lazy";
            im.decoding = "async";
            rMedia.appendChild(im);
          });
          rMedia.hidden = pics.length === 0;
          rMedia.classList.toggle("reward__media--duo", pics.length > 1);
        }
        reward.hidden = false;
        if (!REDUCED) {
          reward.style.animation = "none";
          void reward.offsetWidth; // restart the entrance animation
          reward.style.animation = "";
        }
        setStatus("", null);
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setStatus("", null);

      const picked = form.querySelector('input[name="projectType"]:checked');
      const path = form.querySelector('input[name="path"]:checked');
      const data = {
        name: form.name.value.trim(),
        phone: form.phone.value.trim(),
        email: form.email.value.trim(), // optional
        projectType: picked ? picked.value : "",
        path: path ? path.value : "",
        stage: "new",
        company: form.company.value.trim(), // honeypot
      };

      // Nothing is labelled required up front — we only say so if it's missing.
      form.querySelectorAll(".is-bad").forEach((el) => el.classList.remove("is-bad"));
      const flag = (field, msg) => {
        field.classList.add("is-bad");
        field.setAttribute("aria-invalid", "true");
        if (status.id) field.setAttribute("aria-describedby", status.id);
        field.focus({ preventScroll: true });
        setStatus(msg, "error");
      };

      if (!data.projectType) { setStatus("Pick your project above.", "error"); return; }
      if (!data.name) { flag(form.name, "Please add your name."); return; }
      if (data.phone.replace(/\D/g, "").length < 7) {
        flag(form.phone, "Please add a phone number we can reach you on."); return;
      }
      if (data.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)) {
        flag(form.email, "That email doesn’t look right — or leave it blank."); return;
      }
      if (!data.path) { setStatus("Pick how you’d like to start.", "error"); return; }

      const label = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Sending…";

      try {
        const res = await fetch("/api/lead", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          // lead is captured — now continue into booking / qualifying
          if (typeof card.startFlow === "function") {
            card.startFlow(data);
          } else {
            const done = document.createElement("div");
            done.className = "lead__done";
            done.innerHTML =
              '<div class="lead__done-mark" aria-hidden="true">✓</div>' +
              '<p class="lead__done-title">You’re on the list.</p>' +
              '<p class="lead__done-sub">We’ll call you today.</p>';
            done.setAttribute("tabindex", "-1");
            card.appendChild(done);
            card.classList.add("is-done");
            done.focus({ preventScroll: true });
          }
        } else {
          setStatus(json.error || "Something went wrong. Please call (512) 714-2243.", "error");
          btn.disabled = false;
          btn.textContent = label;
        }
      } catch (err) {
        setStatus("Network error. Please call (512) 714-2243.", "error");
        btn.disabled = false;
        btn.textContent = label;
      }
    });
  });
})();

/* ------------------------------------------------------------
   Qualifying questions for the free-estimate path.
   Every required question has an "I'm not sure" escape that routes the
   visitor to the discovery call instead of dead-ending them.
   ------------------------------------------------------------ */
const QUESTIONS = [
  {
    key: "size",
    label: "Roughly how big is the area?",
    hint: "A rough guess is fine — we measure it for you.",
    options: [
      "Under 500 sq ft",
      "500 – 1,000 sq ft",
      "1,000 – 2,500 sq ft",
      "2,500 – 5,000 sq ft",
      "Over 5,000 sq ft",
    ],
    unsure: "I'm not sure",
  },
  {
    key: "timeline",
    label: "When are you hoping to start?",
    options: [
      "As soon as possible",
      "Within 1 month",
      "1 – 3 months",
      "3 – 6 months",
      "Just planning ahead",
    ],
    unsure: "I'm not sure",
  },
  {
    key: "budget",
    label: "Do you have a budget in mind?",
    hint: "Optional — skip it if you'd rather not say.",
    optional: true,
    options: [
      "Under $7,500",
      "$7,500 – $15,000",
      "$15,000 – $30,000",
      "$30,000+",
    ],
    skip: "Prefer not to say",
  },
  {
    key: "address",
    label: "What's the project address?",
    hint: "So we know how far out you are and can bring the right crew.",
    input: { placeholder: "Street, city, ZIP", autocomplete: "street-address" },
    unsure: "I'd rather discuss it on a call",
  },
];


/* ------------------------------------------------------------
   Add-to-calendar helpers. The booking calendar is a Google iframe,
   so the page cannot see when a booking completes (cross-origin) —
   Google emails the invite itself. These links let the visitor drop a
   reminder on their own calendar for the callback we promised.
   ------------------------------------------------------------ */
function calDates(start, mins) {
  const z = (n) => String(n).padStart(2, "0");
  const fmt = (d) =>
    d.getUTCFullYear() + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + "T" +
    z(d.getUTCHours()) + z(d.getUTCMinutes()) + "00Z";
  return { s: fmt(start), e: fmt(new Date(start.getTime() + mins * 60000)) };
}
function googleCalUrl({ title, details, start, mins }) {
  const d = calDates(start, mins);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    details: details,
    dates: d.s + "/" + d.e,
    location: "TexasTurf · (512) 714-2243",
  });
  return "https://calendar.google.com/calendar/render?" + p.toString();
}
function icsDataUrl({ title, details, start, mins }) {
  const d = calDates(start, mins);
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TexasTurf//EN", "BEGIN:VEVENT",
    "UID:" + d.s + "-texasturf",
    "DTSTAMP:" + d.s, "DTSTART:" + d.s, "DTEND:" + d.e,
    "SUMMARY:" + title,
    "DESCRIPTION:" + details.replace(/\n/g, "\\n"),
    "LOCATION:TexasTurf (512) 714-2243",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);
}

(function bookingFlow() {
  const cards = document.querySelectorAll("[data-lead-card]");
  if (!cards.length) return;

  const CAL = {
    "Discovery call": document.body.dataset.calDiscovery || "",
    "Free estimate": document.body.dataset.calEstimate || "",
  };

  const post = (payload) =>
    fetch("/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => r.json().catch(() => ({})))
      .catch(() => ({}));

  cards.forEach((card) => {
    const form = card.querySelector(".lead-form");
    if (!form) return;
    const qual = card.querySelector("[data-qual]");
    const book = card.querySelector("[data-book]");
    if (!qual || !book) return;

    const qBody = qual.querySelector("[data-qual-body]");
    const qStep = qual.querySelector("[data-qual-step]");
    const qBack = qual.querySelector("[data-qual-back]");
    const bTitle = book.querySelector("[data-book-title]");
    const bSub = book.querySelector("[data-book-sub]");
    const bFrame = book.querySelector("[data-book-frame]");
    const bAlt = book.querySelector("[data-book-alt]");
    const bAsap = book.querySelector("[data-book-asap]");
    const bDone = book.querySelector("[data-book-done]");
    const bConfirmBtn = book.querySelector("[data-book-confirm]");
    const confirmed = book.querySelector("[data-confirmed]");
    const cTitle = book.querySelector("[data-confirmed-title]");
    const cSub = book.querySelector("[data-confirmed-sub]");
    const cGoogle = book.querySelector("[data-cal-google]");
    const cIcs = book.querySelector("[data-cal-ics]");
    const bNext = book.querySelector("[data-book-next]");

    function showConfirmed(title, sub, ev) {
      if (!confirmed) return;
      cTitle.textContent = title;
      cSub.textContent = sub || "";
      if (ev && cGoogle && cIcs) {
        cGoogle.href = googleCalUrl(ev);
        cIcs.href = icsDataUrl(ev);
        confirmed.querySelector(".confirmed__cal").hidden = false;
      } else if (confirmed.querySelector(".confirmed__cal")) {
        confirmed.querySelector(".confirmed__cal").hidden = true;
      }
      confirmed.hidden = false;
      if (bConfirmBtn) bConfirmBtn.hidden = true;
      if (bNext) bNext.hidden = true;
      confirmed.setAttribute("tabindex", "-1");
      confirmed.focus({ preventScroll: true });
      confirmed.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "center" });
    }

    let lead = null; // {name, phone, email, projectType, path}
    let lastKind = "";
    let answers = {};
    let idx = 0;

    const show = (pane) => {
      form.hidden = pane !== "form";
      qual.hidden = pane !== "qual";
      book.hidden = pane !== "book";
      card.classList.toggle("is-flow", pane !== "form");
    };

    /* ---------- booking ---------- */
    function openBooking(kind, note) {
      const url = CAL[kind];
      bTitle.textContent =
        kind === "Discovery call" ? "Pick a time for your 5-minute call" : "Pick a time for your free estimate";
      bSub.textContent = note || "";
      bFrame.innerHTML = "";
      if (url) {
        const f = document.createElement("iframe");
        f.src = url + (url.includes("?") ? "&" : "?") + "gv=true";
        f.title = kind + " booking calendar";
        f.loading = "lazy";
        bFrame.appendChild(f);
      } else {
        // no calendar configured yet — never dead-end the visitor
        bFrame.innerHTML =
          '<p class="book__fallback">You\'re all set — we\'ll call you today to lock in a time that works.</p>';
      }
      bAlt.hidden = kind !== "Discovery call";
      // only offer the manual confirm when a real calendar is embedded —
      // with the fallback there is nothing for them to have booked
      if (bConfirmBtn) bConfirmBtn.hidden = !url;
      if (confirmed) confirmed.hidden = true;
      if (bNext) bNext.hidden = false;
      lastKind = kind;
      show("book");
      book.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "center" });
    }

    if (bConfirmBtn) {
      bConfirmBtn.addEventListener("click", () => {
        showConfirmed(
          "You’re booked.",
          "Google just emailed you the invite and it’s on your calendar. We’ll text you a " +
            "reminder beforehand, and a TexasTurf specialist will be ready at your time."
        );
      });
    }

    if (bAsap) {
      bAsap.addEventListener("click", async () => {
        bAsap.disabled = true;
        bAsap.textContent = "Sending…";
        await post({ ...lead, stage: "asap", urgent: true });
        bFrame.innerHTML = "";
        bAlt.hidden = true;
        bTitle.textContent = "We're on it.";
        bSub.textContent = "";
        bDone.hidden = true;
        const when = new Date(Date.now() + 30 * 60000);
        showConfirmed(
          "We’re on it.",
          "Your request just hit our team’s phones — expect a call in the next few minutes. " +
            "Add a reminder so you know to pick up.",
          {
            title: "TexasTurf is calling you",
            details:
              "You asked TexasTurf to call you as soon as possible.\n" +
              "If you miss us, call back on (512) 714-2243.",
            start: when,
            mins: 15,
          }
        );
      });
    }

    /* ---------- qualifying wizard ---------- */
    function renderQuestion() {
      const q = QUESTIONS[idx];
      qStep.textContent = String(idx + 1);
      qBack.hidden = idx === 0;
      qBody.innerHTML = "";

      const h = document.createElement("p");
      h.className = "qual__q";
      h.textContent = q.label;
      qBody.appendChild(h);
      if (q.hint) {
        const hint = document.createElement("p");
        hint.className = "qual__hint";
        hint.textContent = q.hint;
        qBody.appendChild(hint);
      }

      if (q.input) {
        const wrap = document.createElement("div");
        wrap.className = "qual__inputrow";
        const input = document.createElement("input");
        input.type = "text";
        input.className = "qual__input";
        input.placeholder = q.input.placeholder;
        input.autocomplete = q.input.autocomplete;
        const go = document.createElement("button");
        go.type = "button";
        go.className = "btn btn--solid qual__go";
        go.textContent = "Continue";
        go.addEventListener("click", () => {
          const v = input.value.trim();
          if (!v) { input.classList.add("is-bad"); input.focus(); return; }
          answers[q.key] = v;
          next();
        });
        input.addEventListener("input", () => input.classList.remove("is-bad"));
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go.click(); } });
        wrap.append(input, go);
        qBody.appendChild(wrap);
        setTimeout(() => input.focus({ preventScroll: true }), 60);
      } else {
        const list = document.createElement("div");
        list.className = "qual__opts";
        q.options.forEach((opt) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "qual__opt";
          b.textContent = opt;
          b.addEventListener("click", () => { answers[q.key] = opt; next(); });
          list.appendChild(b);
        });
        qBody.appendChild(list);
      }

      const escape = document.createElement("button");
      escape.type = "button";
      escape.className = "qual__escape";
      if (q.optional) {
        escape.textContent = q.skip;
        escape.addEventListener("click", () => { answers[q.key] = "Prefer not to say"; next(); });
      } else {
        escape.textContent = q.unsure;
        escape.addEventListener("click", () => bailToCall(q.key));
      }
      qBody.appendChild(escape);
    }

    async function bailToCall(onKey) {
      // Can't answer a required question → hand them the call instead of a dead end.
      lead = { ...lead, path: "Discovery call" };
      await post({ ...lead, ...answers, stage: "qualified", switchedFrom: "Free estimate", stuckOn: onKey });
      openBooking(
        "Discovery call",
        "No problem — let's sort it out together on a quick 5-minute call."
      );
    }

    async function next() {
      idx += 1;
      if (idx < QUESTIONS.length) { renderQuestion(); return; }
      await post({ ...lead, ...answers, stage: "qualified" });
      openBooking("Free estimate", "Last step — choose a time that suits you.");
    }

    if (qBack) {
      qBack.addEventListener("click", () => {
        if (idx > 0) { idx -= 1; renderQuestion(); }
      });
    }

    /* ---------- entry point, called by the lead form ---------- */
    card.startFlow = (leadData) => {
      lead = leadData;
      answers = {};
      idx = 0;
      if (leadData.path === "Free estimate") { renderQuestion(); show("qual"); qual.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "center" }); }
      else { openBooking("Discovery call", "Five minutes, no pressure — just answers."); }
    };
  });
})();

/* ------------------------------------------------------------
   Scroll-to-form links + sticky mobile CTA
   ------------------------------------------------------------ */
(function stickyCta() {
  const heroCard = document.querySelector(".lead__card--hero");

  document.querySelectorAll("[data-scroll-form]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (!heroCard) return;
      e.preventDefault();
      heroCard.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "center" });
      const first = heroCard.querySelector('input[name="projectType"]');
      if (first) setTimeout(() => first.focus({ preventScroll: true }), REDUCED ? 0 : 500);
    });
  });

  const bar = document.getElementById("sticky-cta");
  if (!bar) return;
  bar.hidden = false;

  /* Show once the visitor is past the hero, hide whenever a form is on screen. */
  const cards = document.querySelectorAll("[data-lead-card]");
  let formVisible = true;
  const sync = () => bar.classList.toggle("is-in", !formVisible && scrollY > 320);

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.toggleAttribute("data-onscreen", entry.isIntersecting);
    });
    formVisible = !!document.querySelector("[data-lead-card][data-onscreen]");
    sync();
  }, { threshold: 0.25 });
  cards.forEach((c) => io.observe(c));

  addEventListener("scroll", sync, { passive: true });
  sync();
})();

/* ------------------------------------------------------------
   Before / after comparison slider.
   Accepts either image pair; stays hidden unless one fully loads,
   so a missing pair never ships a broken section.
   ------------------------------------------------------------ */
(function compareSlider() {
  const section = document.getElementById("compare");
  if (!section) return;
  const frame = section.querySelector("[data-compare]");
  const handle = section.querySelector("[data-compare-handle]");
  const imgA = section.querySelector("[data-compare-a]");
  const imgB = section.querySelector("[data-compare-b]");
  const tabs = [...section.querySelectorAll("[data-cmp-tab]")];

  const PROJECTS = {
    lawn: { before: "assets/compare/lawn-before.jpg", after: "assets/compare/lawn-after.jpg",
            alt: "a patchy, half-dead Texas lawn" },
    play: { before: "assets/compare/play-before.jpg", after: "assets/compare/play-after.jpg",
            alt: "a bare dirt play area under a swing set" },
    lot:  { before: "assets/compare/lot-before.jpg",  after: "assets/compare/lot-after.jpg",
            alt: "a bare rocky lot behind a new build" },
  };

  const canLoad = (src) =>
    new Promise((resolve) => {
      const t = new Image();
      t.onload = () => resolve(t.naturalWidth > 0);
      t.onerror = () => resolve(false);
      t.src = src;
    });

  let pos = 50;
  const apply = () => {
    frame.style.setProperty("--pos", pos + "%");
    handle.setAttribute("aria-valuenow", Math.round(pos));
    handle.setAttribute("aria-valuetext", Math.round(pos) + "% before");
  };

  function load(key) {
    const p = PROJECTS[key];
    if (!p) return;
    imgA.src = p.before;
    imgA.alt = "Before: " + p.alt;
    imgB.src = p.after;
    imgB.alt = "After: the same yard finished with TexasTurf";
    tabs.forEach((t) => {
      const on = t.dataset.cmpTab === key;
      t.classList.toggle("is-on", on);
      t.setAttribute("aria-selected", String(on));
    });
    pos = 50;
    apply();
  }

  (async () => {
    // only show the section for projects whose pair actually loads
    const usable = [];
    for (const key of Object.keys(PROJECTS)) {
      const [okA, okB] = await Promise.all([canLoad(PROJECTS[key].before), canLoad(PROJECTS[key].after)]);
      if (okA && okB) usable.push(key);
    }
    if (!usable.length) return; // nothing to show — stay hidden
    tabs.forEach((t) => { if (!usable.includes(t.dataset.cmpTab)) t.remove(); });
    if (usable.length < 2) section.querySelector(".cmp-tabs")?.remove();
    load(usable[0]);
    section.hidden = false;

    tabs.forEach((t) =>
      t.addEventListener("click", () => load(t.dataset.cmpTab))
    );

    const setFromX = (clientX) => {
      const r = frame.getBoundingClientRect();
      if (!r.width) return; // never divide by zero — would set --pos to NaN
      pos = Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100));
      apply();
    };

    let dragging = false;
    frame.addEventListener("pointerdown", (e) => {
      dragging = true;
      frame.classList.add("is-dragging");
      setFromX(e.clientX);
      frame.setPointerCapture?.(e.pointerId);
    });
    frame.addEventListener("pointermove", (e) => { if (dragging) setFromX(e.clientX); });
    const end = () => { dragging = false; frame.classList.remove("is-dragging"); };
    addEventListener("pointerup", end);
    frame.addEventListener("pointercancel", end);

    handle.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 10 : 3;
      if (e.key === "ArrowLeft") { pos = Math.max(0, pos - step); apply(); e.preventDefault(); }
      if (e.key === "ArrowRight") { pos = Math.min(100, pos + step); apply(); e.preventDefault(); }
      if (e.key === "Home") { pos = 0; apply(); e.preventDefault(); }
      if (e.key === "End") { pos = 100; apply(); e.preventDefault(); }
    });
  })();
})();

/* ------------------------------------------------------------
   Pricing calculator — ballpark only, gated behind contact details.
   Ranges confirmed by Stefan: traditional (infill) $6.50–$9.00/sq ft
   installed, AGL zero-infill $8.50–$12.50/sq ft installed.
   ------------------------------------------------------------ */
const TURF_TYPES = {
  traditional: {
    id: "traditional",
    name: "Traditional turf",
    blurb: "Infill-based systems. Proven and budget friendly.",
    low: 6.5,
    high: 9.0,
    warranty: "15-year residential product warranty (pro-rated)",
  },
  agl: {
    id: "agl",
    name: "AGL zero-infill",
    blurb: "AGL Grass — infill-free, 60 in/hr drainage. No crumb rubber, no sand, ever.",
    low: 8.5,
    high: 12.5,
    warranty: "15-year residential product warranty (NON pro-rated)",
    badge: "Most popular",
  },
};

/* Recommended products per application — everything below is stocked on
   turfcasa.com (our sister company). AGL line = infill-free premium
   (Kent / Majestic / Royal / Saratoga), verified infill-free on aglgrass.com.
   Texas line = infill products. Final product confirmed on the walkthrough. */
const PRODUCTS = {
  lawn: {
    label: "Backyard lawn",
    icon: "🏡",
    agl: ["Majestic 70 · 2½″ pile", "Saratoga 60 · 1¾″"],
    traditional: ["TexasLush", "TexasNatura", "TexasDeluxe"],
  },
  pet: {
    label: "Pet turf / dog run",
    icon: "🐾",
    agl: ["Kent 44 · 1³⁄₁₆″ pile", "Royal 40 · 1¾″", "Saratoga 40 · 1¾″"],
    traditional: ["TexasPet"],
  },
  putting: {
    label: "Putting green",
    icon: "⛳",
    agl: ["Golf Pro", "Kent 44 · 1³⁄₁₆″ (fringe collar)"],
    traditional: ["TexasPutt"],
  },
  pool: {
    label: "Pool surround",
    icon: "🏊",
    agl: ["Saratoga 60 · 1¾″ pile", "Royal 40 · 1¾″"],
    traditional: ["TexasSun", "TexasAbsolute"],
  },
  play: {
    label: "Play area",
    icon: "🛝",
    agl: ["Kent 44 · 1³⁄₁₆″ pile", "Saratoga 60 · 1¾″"],
    traditional: ["TexasPlay", "TexasHaven"],
  },
  sport: {
    label: "Sports / commercial",
    icon: "🏟️",
    agl: ["Kent 44 · 1³⁄₁₆″ pile", "Majestic 70 · 2½″"],
    traditional: ["TexasSport", "TexasAltitude"],
  },
};

const SIZE_BANDS = [
  { label: "Under 500 sq ft", mid: 375 },
  { label: "500 – 1,000 sq ft", mid: 750 },
  { label: "1,000 – 2,500 sq ft", mid: 1750 },
  { label: "2,500 – 5,000 sq ft", mid: 3750 },
  { label: "Over 5,000 sq ft", mid: 6500 },
];

(function calculator() {
  const root = document.querySelector("[data-calc]");
  if (!root) return;
  const body = root.querySelector("[data-calc-body]");
  const fill = root.querySelector("[data-calc-fill]");
  const stepEl = root.querySelector("[data-calc-step]");
  const backBtn = root.querySelector("[data-calc-back]");

  const TOTAL = 5;
  let step = 1;
  const pick = { type: null, app: null, sqft: null, sqftLabel: "", contact: null };

  // round to the nearest $50 so the range reads as an estimate, not a quote
  const money = (n) => "$" + (Math.round(n / 50) * 50).toLocaleString("en-US");

  const setChrome = () => {
    stepEl.textContent = String(step);
    fill.style.width = (step / TOTAL) * 100 + "%";
    backBtn.hidden = step === 1 || step === TOTAL;
  };

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  function render() {
    body.innerHTML = "";
    setChrome();
    if (step === 1) return renderType();
    if (step === 2) return renderApp();
    if (step === 3) return renderSize();
    if (step === 4) return renderContact();
    return renderResult();
  }

  function renderType() {
    body.appendChild(el("p", "calc__q", "Which turf system are you considering?"));
    body.appendChild(el("p", "calc__hint", "Not sure? Pick either — we'll compare both on your walkthrough."));
    const grid = el("div", "calc__cards");
    Object.values(TURF_TYPES).forEach((t) => {
      const b = el("button", "calc__card-opt");
      b.type = "button";
      if (t.badge) b.appendChild(el("span", "calc__badge", t.badge));
      b.appendChild(el("span", "calc__card-name", t.name));
      b.appendChild(el("span", "calc__card-blurb", t.blurb));
      b.appendChild(el("span", "calc__card-price", `$${t.low.toFixed(2)} – $${t.high.toFixed(2)} / sq ft installed`));
      b.addEventListener("click", () => { pick.type = t.id; step = 2; render(); });
      grid.appendChild(b);
    });
    body.appendChild(grid);
  }

  function renderApp() {
    body.appendChild(el("p", "calc__q", "What are we installing?"));
    const grid = el("div", "calc__apps");
    Object.entries(PRODUCTS).forEach(([key, p]) => {
      const b = el("button", "calc__app");
      b.type = "button";
      b.appendChild(el("span", "calc__app-ico", p.icon));
      b.appendChild(el("span", "calc__app-txt", p.label));
      b.addEventListener("click", () => { pick.app = key; step = 3; render(); });
      grid.appendChild(b);
    });
    body.appendChild(grid);
  }

  function renderSize() {
    body.appendChild(el("p", "calc__q", "How many square feet?"));
    body.appendChild(el("p", "calc__hint", "A rough number is fine — we measure it for you."));
    const row = el("div", "calc__sqrow");
    const input = el("input", "calc__input");
    input.type = "number";
    input.min = "50";
    input.placeholder = "e.g. 1200";
    input.setAttribute("aria-label", "Square feet");
    const go = el("button", "btn btn--solid calc__go", "Continue");
    go.type = "button";
    go.addEventListener("click", () => {
      const v = parseInt(input.value, 10);
      if (!v || v < 50) { input.classList.add("is-bad"); input.focus(); return; }
      pick.sqft = v; pick.sqftLabel = v.toLocaleString("en-US") + " sq ft";
      step = 4; render();
    });
    input.addEventListener("input", () => input.classList.remove("is-bad"));
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go.click(); } });
    row.append(input, go);
    body.appendChild(row);

    body.appendChild(el("p", "calc__or", "or pick a range"));
    const bands = el("div", "calc__bands");
    SIZE_BANDS.forEach((b) => {
      const btn = el("button", "calc__band", b.label);
      btn.type = "button";
      btn.addEventListener("click", () => {
        pick.sqft = b.mid; pick.sqftLabel = b.label;
        step = 4; render();
      });
      bands.appendChild(btn);
    });
    body.appendChild(bands);
    setTimeout(() => input.focus({ preventScroll: true }), 60);
  }

  function renderContact() {
    body.appendChild(el("p", "calc__q", "Where should we send your estimate?"));
    body.appendChild(el("p", "calc__hint", "We'll show your ballpark range on the next screen and can email you a PDF copy."));
    const form = el("form", "calc__form");
    const fields = [
      { name: "name", label: "Name", type: "text", ac: "name", ph: "Your name" },
      { name: "phone", label: "Phone", type: "tel", ac: "tel", ph: "(512) 000-0000" },
      { name: "email", label: "Email", type: "email", ac: "email", ph: "you@email.com" },
      { name: "address", label: "Project address", type: "text", ac: "street-address", ph: "Street, city, ZIP" },
    ];
    fields.forEach((f) => {
      const lab = el("label", "calc__field");
      lab.appendChild(el("span", "calc__label", f.label));
      const i = el("input", "calc__input");
      i.type = f.type; i.name = f.name; i.autocomplete = f.ac; i.placeholder = f.ph;
      i.addEventListener("input", () => i.classList.remove("is-bad"));
      lab.appendChild(i);
      form.appendChild(lab);
    });
    const status = el("p", "calc__status");
    status.setAttribute("role", "status");
    const submit = el("button", "btn btn--solid calc__go", "Show my ballpark estimate");
    submit.type = "submit";
    form.append(submit, status);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = (n) => form.elements[n].value.trim();
      const bad = (n, msg) => { form.elements[n].classList.add("is-bad"); form.elements[n].focus(); status.textContent = msg; };
      status.textContent = "";
      if (!v("name")) return bad("name", "Please add your name.");
      if (v("phone").replace(/\D/g, "").length < 7) return bad("phone", "Please add a phone number.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email"))) return bad("email", "Please add a valid email — that's where the PDF goes.");
      if (!v("address")) return bad("address", "Please add the project address.");

      pick.contact = { name: v("name"), phone: v("phone"), email: v("email"), address: v("address") };
      submit.disabled = true; submit.textContent = "Calculating…";
      const t = TURF_TYPES[pick.type];
      await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...pick.contact,
          projectType: "Other / Not sure yet",
          path: "Pricing calculator",
          stage: "quote",
          size: pick.sqftLabel,
          turfType: t.name,
          // send the SAME rounded figures the visitor saw, so the rep quotes the same number
          quoteLow: Math.round((pick.sqft * t.low) / 50) * 50,
          quoteHigh: Math.round((pick.sqft * t.high) / 50) * 50,
          application: PRODUCTS[pick.app].label,
        }),
      }).catch(() => {});
      step = 5; render();
    });
    body.appendChild(form);
  }

  function renderResult() {
    const t = TURF_TYPES[pick.type];
    const p = PRODUCTS[pick.app];
    const low = pick.sqft * t.low;
    const high = pick.sqft * t.high;

    const wrap = el("div", "quote");
    const got = el("div", "quote__got");
    got.innerHTML =
      "<b>Got it — your details are with our team.</b> We'll reach out shortly to turn this " +
      "into an exact quote. Keep an eye on your email and phone.";
    wrap.appendChild(got);
    wrap.appendChild(el("p", "quote__eyebrow", "Your ballpark estimate"));
    const range = el("p", "quote__range");
    range.innerHTML = `${money(low)} <span>–</span> ${money(high)}`;
    wrap.appendChild(range);
    wrap.appendChild(el("p", "quote__meta",
      `${p.label} · ${pick.sqftLabel} · ${t.name} · $${t.low.toFixed(2)}–$${t.high.toFixed(2)} per sq ft installed`));

    // price-match reassurance, right where they're judging the number
    const pm = el("div", "quote__pm");
    pm.innerHTML = "<b>Found it cheaper?</b> We’ll beat any written quote for a comparable product and the same scope of work from a reputable artificial-turf installer.";
    wrap.appendChild(pm);

    const inc = el("div", "quote__inc");
    inc.appendChild(el("p", "quote__inc-title", "What that includes"));
    const ul = el("ul", "quote__list");
    const includes = [
      t.warranty,
      "5-year workmanship warranty on our labor",
      "We’ll beat any written quote",
      "On time, or we pay you $250 a day",
      "Love it or we fix it free — for 5 years",
      "Installed by our own manufacturer-certified crews",
      "5.0-star rated · 150+ reviews · thousands of yards installed",
    ];
    includes.forEach((x) => ul.appendChild(el("li", null, x)));
    inc.appendChild(ul);
    wrap.appendChild(inc);

    const rec = el("div", "quote__rec");
    rec.appendChild(el("p", "quote__inc-title", "Products we'd look at for you"));
    const chips = el("div", "quote__chips");
    (p[pick.type] || []).forEach((n) => chips.appendChild(el("span", "quote__chip", n)));
    rec.appendChild(chips);
    rec.appendChild(el("p", "quote__recnote", "Final product is chosen together on your free on-site walkthrough."));
    wrap.appendChild(rec);

    const acts = el("div", "quote__acts");
    const dl = el("button", "btn btn--solid quote__dl", "Download this estimate (PDF)");
    dl.type = "button";
    dl.addEventListener("click", () => window.print());

    // Email the same estimate as a PDF. If the mail service isn't configured
    // the endpoint answers {sent:false} and we say so rather than lying.
    const mailStatus = el("p", "quote__mailstatus");
    mailStatus.setAttribute("role", "status");
    const mail = el("button", "btn btn--outline-dark quote__mail", "Email me this estimate");
    mail.type = "button";
    if (!pick.contact || !pick.contact.email) mail.hidden = true;
    mail.addEventListener("click", async () => {
      mail.disabled = true;
      mail.textContent = "Sending…";
      try {
        const r = await fetch("/api/quote-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: pick.contact.name,
            email: pick.contact.email,
            application: p.label,
            size: pick.sqftLabel,
            turfType: t.name,
            // same rounded figures shown on screen and sent to Slack
            quoteLow: Math.round(low / 50) * 50,
            quoteHigh: Math.round(high / 50) * 50,
            includes,
            products: p[pick.type] || [],
          }),
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.sent) {
          mail.textContent = "Sent ✓";
          mailStatus.textContent = `On its way to ${pick.contact.email}.`;
        } else if (r.ok) {
          mail.hidden = true;
          mailStatus.textContent = "Email isn’t switched on yet — use Download above and we’ll send a copy when we call.";
        } else {
          mail.disabled = false;
          mail.textContent = "Email me this estimate";
          mailStatus.textContent = j.error || "Couldn’t send just now — please use Download above.";
        }
      } catch {
        mail.disabled = false;
        mail.textContent = "Email me this estimate";
        mailStatus.textContent = "Couldn’t send just now — please use Download above.";
      }
    });

    const book = el("a", "btn btn--outline-dark quote__book", "Book my free on-site estimate");
    book.href = "#top";
    book.setAttribute("data-scroll-form", "");
    book.addEventListener("click", (e) => {
      e.preventDefault();
      const hero = document.querySelector(".lead__card--hero");
      if (hero) hero.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "center" });
    });
    acts.append(dl, mail, book);
    wrap.appendChild(acts);
    wrap.appendChild(mailStatus);

    wrap.appendChild(el("p", "quote__legal",
      "Ballpark only — not a quote. Actual pricing depends on site conditions, base prep, access, demolition and the product selected, and is confirmed after a free on-site measure."));

    const again = el("button", "calc__restart", "Start over");
    again.type = "button";
    again.addEventListener("click", () => {
      step = 1; pick.type = pick.app = pick.sqft = pick.contact = null; render();
    });
    wrap.appendChild(again);

    body.appendChild(wrap);
    root.classList.add("is-quoted");
  }

  backBtn.addEventListener("click", () => { if (step > 1) { step -= 1; render(); } });
  render();
})();

/* ------------------------------------------------------------
   Paired offer images: show "rendering + groomer" only when a real
   rendering exists at assets/offers/rendering.jpg. Until then the
   groomer stands alone — no broken image, no stray plus sign.
   ------------------------------------------------------------ */
(function duoPrize() {
  const stage = document.querySelector("[data-duo]");
  if (!stage) return;
  const render = stage.querySelector("[data-duo-render]");
  const plus = stage.querySelector("[data-duo-plus]");
  if (!render || !plus) return;
  const probe = new Image();
  probe.onload = () => {
    if (!probe.naturalWidth) return;
    render.hidden = false;
    plus.hidden = false;
    stage.classList.add("is-duo");
  };
  probe.onerror = () => {}; // stay single-image
  probe.src = render.getAttribute("src");
})();
