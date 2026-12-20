/*
  The home page: scroll drives the character along the road, and every zone's interaction lives here.
  One action table serves three inputs, so they always stay in sync:
    - HTML controls (data-action="name:arg", answer buttons, FAQ <details>)
    - clicks/taps on objects in the 3D world (action in src/world/layout.js)
    - keyboard "drive mode" (Enter next to an object)
  All content is plain HTML; the 3D world is an enhancement and every action works without it.
*/
import { brand } from "../brand.js";
import { $, $$, reduceMotion } from "./dom.js";

export function initHome({ getWorld }) {
  const reduce = reduceMotion();
  const W = () => getWorld();
  const sections = $$(".zone");
  const zoneOrder = sections.map(s => s.dataset.zone);
  const sectionOf = id => sections.find(s => s.dataset.zone === id);
  const later = (fn, ms) => setTimeout(fn, reduce ? 0 : ms);

  /* ---------- helpers on the world ---------- */
  function atZone(id) { const w = W(); const k = zoneOrder.indexOf(id); return !!w && k >= 0 && Math.abs(w.progress - w.roadStops[k]) < 1.5; }
  const L = (zone, c) => W().local(zone, c);
  const label = (zone, k) => { const w = W(); return w && Object.keys(w.objects[zone] || {})[k]; };
  function objectFor(zone, action) {
    const w = W(); if (!w) return null;
    return Object.values(w.objects[zone] || {}).find(g => g.userData.block.action === action) || null;
  }
  // roll to an object (onto it if it's a floor pad, else beside it), then run fn
  function goTo(zone, objLabel, fn) {
    const w = W();
    if (!w || !atZone(zone)) { fn && fn(); return; }
    const g = w.objects[zone][objLabel]; if (!g) { fn && fn(); return; }
    const cell = w.blockCell(zone, objLabel);
    w.fx.lookAt(zone, objLabel);
    w.detour([g.userData.block.walk ? cell : w.standFor(cell)], { 0: () => { fn && fn(); } });
  }
  function scrollToZone(id, focusSel) {
    const s = sectionOf(id); if (!s) return;
    const y = targets[sections.indexOf(s)];
    scrollTo({ top: y != null ? y : s.offsetTop, behavior: reduce ? "auto" : "smooth" });
    if (focusSel) later(() => { const el = $(focusSel, s); el && el.focus({ preventScroll: true }); }, 600);
  }
  function lightSteps(listSel) { const lis = $$(listSel); lis.forEach(l => l.classList.remove("on")); return k => { lis.forEach((l, n) => l.classList.toggle("on", n === k)); }; }

  /* ---------- try a trick ---------- */
  const timerEl = $("#timer"), verdict = $("#verdict"), ways = $("#ways");
  let left = 95, timerId = 0, answered = false;
  const fmt = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  function startTimer() {
    if (timerId || answered) return;
    timerId = setInterval(() => {
      left = Math.max(0, left - 1); timerEl.textContent = fmt(left); timerEl.classList.toggle("low", left <= 20);
      if (!left) { clearInterval(timerId); if (!answered) finishTrick(null); }
    }, 1000);
  }
  function finishTrick(choice) {
    if (answered) return; answered = true; clearInterval(timerId);
    const btns = $$(".ans"); btns.forEach(b => b.disabled = true);
    const right = btns.find(b => b.dataset.ans === "B");
    right.classList.add("right"); right.insertAdjacentHTML("beforeend", '<span class="st">✓ Correct</span>');
    if (choice && choice !== "reveal" && choice !== right) { choice.classList.add("wrong"); choice.insertAdjacentHTML("beforeend", '<span class="st">✕ Not this</span>'); }
    const used = 95 - left;
    verdict.textContent = choice === "reveal" ? "Here's the trick. It gets this in about 10 seconds."
      : !choice ? "Time. Here's how to get it in about 10 seconds."
      : choice === right ? `Correct, in ${used} seconds. Here's the 10-second way.`
      : "Missed it. Here's the trick that gets it in about 10 seconds.";
    ways.hidden = false; ways.classList.add("in");
  }
  function answer(letter) {
    if (answered) return;
    const b = $(`.ans[data-ans="${letter}"]`); if (!b) return;
    finishTrick(b);
    const w = W(); if (!w || !atZone("trick")) return;
    w.detour([w.blockCell("trick", letter)], { 0: () => {
      w.fx.padColor("trick", "B", "correct");
      if (letter !== "B") { w.fx.padColor("trick", letter, "wrong"); w.fx.shake(); w.fx.mood("sad", 1.4); }
      else { w.fx.mood("happy", 1.6); w.fx.hop(); }
      later(() => { w.fx.flipCard(); w.detour([w.standFor(w.blockCell("trick", "Trick card (flips)"))]); }, 450);
    } });
  }
  $$(".ans").forEach(b => b.addEventListener("click", () => answer(b.dataset.ans)));

  /* ---------- actions ---------- */
  const actions = {
    "hero.try": () => scrollToZone("trick"),
    "hero.join": () => { scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); const i = $("#hero .wl-email"); i && i.focus({ preventScroll: true }); },
    "goto": id => scrollToZone(id),
    "goto-page": path => { location.href = path; },
    "contact": () => { location.href = "mailto:" + brand.contactEmail; },

    "trick.answer": answer,
    "trick.reveal": () => { goTo("trick", "Trick card (flips)", () => { const w = W(); w && w.fx.flipCard(); }); finishTrick("reveal"); },

    "why.clock": () => {
      const w = W();
      goTo("why", "Stopwatch", () => { w && w.fx.stopwatch(); w && w.fx.mood("surprised", 1.2); });
      $$("#why .stats li").forEach((li, n) => later(() => li.classList.add("on"), n * 250));
    },
    "why.stat": k => {
      k = Number(k); const l = label("why", k + 1);
      $$("#why .stats li").forEach((li, n) => li.classList.toggle("on", n === k));
      goTo("why", l, () => { const w = W(); w && w.fx.grow("why", l); w && w.fx.bounce("why", l); });
    },

    "snap.run": () => {
      const on = lightSteps("#snap-steps li"); const w = W();
      if (!w || !atZone("snap")) { on(2); return; }
      w.fx.scanner(true);
      w.detour([L("snap", [4, 1]), L("snap", [5, 1]), L("snap", [5, 3]), L("snap", [5, 5])], { 1: () => on(0), 2: () => on(1), 3: () => { on(2); w.fx.scanner(false); w.fx.mood("happy"); } });
    },
    "snap.step": k => { k = Number(k); lightSteps("#snap-steps li")(k); goTo("snap", label("snap", k + 2), () => { const w = W(); w && w.fx.hop(); }); },

    "flow.run": () => {
      const on = lightSteps("#flow-steps li"); const w = W();
      if (!w || !atZone("flow")) { on(3); return; }
      w.detour([L("flow", [2, 1]), L("flow", [2, 5]), L("flow", [4, 5]), L("flow", [4, 1]), L("flow", [2, 3])], {
        0: () => on(0), 1: () => on(1), 2: () => { on(2); w.fx.openBook("flow", "3 Mistake book"); w.fx.mood("sad", 1); }, 3: () => { on(3); w.fx.mood("happy"); w.fx.hop(); }
      });
    },
    "flow.step": k => { k = Number(k); lightSteps("#flow-steps li")(k); goTo("flow", label("flow", k), () => { const w = W(); w && w.fx.bounce("flow", label("flow", k)); }); },

    "mistakes.run": () => {
      const rows = $$("#mistake-rows .mrow"); const on = k => rows.forEach((r, n) => r.classList.toggle("on", n === k));
      const w = W();
      if (!w || !atZone("mistakes")) { on(2); return; }
      w.fx.openBook("mistakes", "Mistake book");
      w.detour([w.blockCell("mistakes", "Row: missed"), w.blockCell("mistakes", "Row: practicing"), w.blockCell("mistakes", "Row: fixed")], {
        0: () => { on(0); w.fx.mood("sad", 1); }, 1: () => on(1), 2: () => { on(2); w.fx.mood("happy", 1.6); w.fx.hop(); }
      });
    },
    "mistakes.row": k => {
      k = Number(k); $$("#mistake-rows .mrow").forEach((r, n) => r.classList.toggle("on", n === k));
      goTo("mistakes", label("mistakes", k + 1), () => { const w = W(); w && w.fx.mood(["sad", "normal", "happy"][k], 1.2); });
    },

    "parents.card": k => {
      k = Number(k); $$("#parents .c").forEach((c, n) => c.classList.toggle("on", n === k));
      const l = label("parents", k + 1); goTo("parents", l, () => { const w = W(); w && w.fx.grow("parents", l); w && w.fx.bounce("parents", l); });
    },
    "builders.person": k => { k = Number(k); const l = label("builders", k); goTo("builders", l, () => { const w = W(); w && w.fx.turnCard(l); }); },
    "faq.open": k => { const d = $(`.faq details[data-faq="${k}"]`); if (d) { d.open = true; d.querySelector("summary").focus({ preventScroll: true }); } },
    "footer.join": () => { const i = $("#join .wl-email"); i && i.focus(); goTo("footer", "Waitlist flag"); }
  };
  function run(spec, src) {
    const [name, arg] = String(spec).split(/:(.*)/s);
    const fn = actions[name]; if (fn) fn(arg, src);
  }

  // HTML controls
  $$("[data-action]").forEach(el => el.addEventListener("click", e => {
    if (el.tagName === "A") e.preventDefault();
    run(el.dataset.action, "html");
  }));
  $$(".faq details").forEach(d => d.addEventListener("toggle", () => {
    if (!d.open) return;
    const w = W(); const l = label("faq", Number(d.dataset.faq));
    if (w && l) goTo("faq", l, () => w.fx.bounce("faq", l));
  }));

  /* ---------- clicks and keys in the 3D world ---------- */
  function onPick(p) {
    const w = W(); if (!w) return;
    const active = zoneOrder[activeZone];
    if (p.type === "ball") { w.fx.spin(); w.fx.mood("happy", 1.4); w.fx.hop(); return; }
    if (p.zone && p.zone !== active) { scrollToZone(p.zone); return; }
    if (p.type === "object") {
      const b = p.block;
      if (b.action) run(b.action, "world");
      else goTo(b.zone, b.label, () => w.fx.mood("happy"));
      return;
    }
    if (p.type === "tile" && p.zone === active && w.walkable(p.cell)) w.detour([p.cell]);
  }
  function onDrive(d) {
    const w = W(); if (!w || w.busy) return;
    const cur = w.ballCell(); if (!cur) return;
    const active = zoneOrder[activeZone];
    if (d.step) {
      const next = [cur[0] + d.step[0], cur[1] + d.step[1]];
      if (w.walkable(next) && w.zoneOf(next) === active) w.detour([next]);
      else w.fx.shake();
      return;
    }
    if (d.use) {
      // the object under or next to the character
      const near = Object.values(w.objects[active] || {}).find(g => {
        const b = g.userData.block; if (!b.action) return false;
        for (let a = 0; a < b.w; a++) for (let c = 0; c < b.d; c++) { const di = Math.abs(b.gi + a - cur[0]), dj = Math.abs(b.gj + c - cur[1]); if (di + dj <= 1) return true; }
        return false;
      });
      if (near) run(near.userData.block.action, "drive"); else w.fx.mood("surprised", .8);
    }
  }

  /* ---------- the waitlist moment ---------- */
  function celebrate(source) {
    const w = W(); if (!w) return;
    if (source === "hero" && atZone("hero")) w.detour([w.standFor(w.blockCell("hero", "Waitlist console"))], { 0: () => { w.fx.consoleOn(); w.fx.hop(); w.fx.mood("happy", 2); } });
    else if (source === "footer" && atZone("footer")) w.detour([L("footer", [2, 3])], { 0: () => { w.fx.raiseFlag(); w.fx.hop(); w.fx.mood("happy", 2); } });
    else { w.fx.hop(); w.fx.mood("happy", 2); }
  }

  /* ---------- scroll drives the character ----------
     Each zone has a hold interval of scroll positions where the character stays at its stop; between two
     holds it rolls the road. Desktop: the panel is sticky beside the world, so a short hold around the
     section's middle. Phone: the panel scrolls over the world, so the hold lasts from "panel top at ~70% of
     the screen" until the panel has been read through; the gap between panels is the journey. */
  const PHONE = 900;
  const isPhone = () => innerWidth < PHONE;
  // a steady viewport height: mobile browsers change innerHeight as the address bar shows and hides
  let stableVh = innerHeight, vhWidth = innerWidth;
  const VH = () => { if (innerWidth !== vhWidth) { vhWidth = innerWidth; stableVh = innerHeight; } else stableVh = Math.max(stableVh, innerHeight); return stableVh; };
  const docTop = el => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
  let holds = [], targets = [];
  function measure() {
    const vh = VH(), max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const clamp = v => Math.min(max, Math.max(0, v));
    if (!isPhone()) {
      const dwell = vh * .16;
      holds = sections.map((s, k) => {
        const a = k === 0 ? 0 : k === sections.length - 1 ? max : clamp(s.offsetTop + (s.offsetHeight - vh) / 2);
        return [k === 0 ? 0 : clamp(a - dwell), k === sections.length - 1 ? max : clamp(a + dwell)];
      });
      targets = holds.map(h => (h[0] + h[1]) / 2);
    } else {
      holds = sections.map((s, k) => {
        const panel = $(".panel", s), top = docTop(panel), bottom = top + panel.offsetHeight;
        const a = k === 0 ? 0 : clamp(top - vh * .72);
        const b = k === sections.length - 1 ? max : clamp(Math.max(a + vh * .1, bottom - vh * .5));
        return [a, b];
      });
      targets = holds.map((h, k) => k === 0 ? 0 : Math.min(h[1], h[0] + vh * .12));
    }
  }
  function progressAt(y) {
    const w = W(); if (!w) return 0;
    const st = w.roadStops;
    for (let k = 0; k < holds.length; k++) {
      if (y <= holds[k][1]) {
        if (k === 0 || y >= holds[k][0]) return st[k];
        const a = holds[k - 1][1], b = holds[k][0];
        const t = (y - a) / Math.max(1, b - a);
        return st[k - 1] + (st[k] - st[k - 1]) * (t * t * (3 - 2 * t));
      }
    }
    return st[st.length - 1];
  }
  let activeZone = -1;
  const navLinks = $$(".nav nav a");
  function onScroll() {
    const y = scrollY, w = W();
    if (w) w.setProgress(progressAt(y));
    // the active zone: the hold we're in, else the nearest one
    let k = 0, best = Infinity;
    holds.forEach((h, n) => { const d = y < h[0] ? h[0] - y : y > h[1] ? y - h[1] : 0; if (d < best) { best = d; k = n; } });
    if (k !== activeZone) { activeZone = k; enterZone(zoneOrder[k]); }
    else if (isPhone()) setAnchor();
  }
  function enterZone(id) {
    const sid = sections[activeZone].id;
    navLinks.forEach(a => a.setAttribute("aria-current", String(a.getAttribute("href") === "/#" + sid)));
    const w = W();
    if (w) w.setActiveZone(id);
    if (id === "trick") startTimer();
    if (id === "parents" && w) w.fx.grow("parents");
    if (id === "why" && w) w.fx.grow("why");
    setAnchor();
  }
  // where on screen the character sits. Phone: in the middle of the biggest free gap above or below
  // the zone's panel, so it never hides behind the text; it follows the gap as the panel scrolls.
  const NAV = 64;
  function setAnchor() {
    const w = W(); if (!w) return;
    const id = zoneOrder[Math.max(0, activeZone)];
    if (!isPhone()) { w.setAnchor(id === "hero" ? .7 : .68, .5); return; }
    const H = innerHeight, CH = (w.canvasHeight && w.canvasHeight()) || H;
    const p = $(".panel", sections[Math.max(0, activeZone)]).getBoundingClientRect();
    const aTop = NAV, aBot = Math.min(Math.max(p.top, NAV), H), bTop = Math.min(Math.max(p.bottom, NAV), H), bBot = H;
    const gapA = aBot - aTop, gapB = bBot - bTop, MIN = 130;
    let y;
    if (gapA >= gapB) y = gapA > MIN ? (aTop + aBot) / 2 + 10 : Math.max(NAV + 40, aBot - 50);
    else y = gapB > MIN ? (bTop + bBot) / 2 : Math.min(H - 40, bTop + 50);
    w.setAnchor(.5, y / CH);
  }
  // timer starts when the question is on screen even without 3D
  if ("IntersectionObserver" in window) new IntersectionObserver(es => es.forEach(e => e.isIntersecting && startTimer()), { threshold: .5 }).observe($(".qbox"));

  addEventListener("scroll", onScroll, { passive: true });
  let lastW = innerWidth;
  addEventListener("resize", () => {
    // the address bar showing/hiding only changes the height: don't re-plan the whole page for that
    if (isPhone() && innerWidth === lastW) { setAnchor(); return; }
    lastW = innerWidth; measure(); onScroll(); setAnchor();
  });
  addEventListener("load", () => { measure(); onScroll(); });
  measure(); onScroll();

  return {
    onPick, onDrive, celebrate,
    worldReady() { measure(); activeZone = -1; onScroll(); setAnchor(); },
    get activeZone() { return zoneOrder[activeZone]; }
  };
}
