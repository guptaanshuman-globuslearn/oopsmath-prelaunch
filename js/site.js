/*
  The page: text from config, the waitlist forms, scroll-to-road mapping, and each zone's interactions.
  All content is plain HTML; the 3D world (js/world3d.js) is an enhancement on top.
*/
(function () {
  "use strict";
  const CFG = window.OPS_CONFIG || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- text from config ---------- */
  $$("[data-brand]").forEach(e => { e.textContent = CFG.name || e.textContent; });
  $$("[data-contact]").forEach(e => { e.textContent = CFG.contactEmail || e.textContent; });
  $$("[data-disclaimer]").forEach(e => { e.textContent = CFG.disclaimer || e.textContent; });
  const yr = $("#year"); if (yr) yr.textContent = String(new Date().getFullYear());

  let world = null; // set once the 3D world is up

  /* ---------- waitlist ---------- */
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const refIn = (new URLSearchParams(location.search).get("ref") || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
  function check(inp, err) {
    const v = inp.value.trim(), bad = v && !emailRe.test(v);
    inp.setAttribute("aria-invalid", bad ? "true" : "false");
    err.textContent = bad ? "That email looks incomplete. Check for a typo." : "";
    return !bad && !!v;
  }
  $$("form.waitlist").forEach(f => {
    const inp = $("input", f), err = $(".ferr", f), btn = $("button[type=submit]", f);
    inp.addEventListener("blur", () => check(inp, err));
    inp.addEventListener("input", () => { if (inp.getAttribute("aria-invalid") === "true") check(inp, err); });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      if (!inp.value.trim()) { inp.setAttribute("aria-invalid", "true"); err.textContent = "Enter your email to join."; inp.focus(); return; }
      if (!check(inp, err)) { inp.focus(); return; }
      const source = f.dataset.source;
      let result = { preview: true };
      if (CFG.waitlistEndpoint) {
        btn.disabled = true; const label = btn.textContent; btn.textContent = "Joining…";
        try {
          const r = await fetch(CFG.waitlistEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: inp.value.trim(), ref: refIn || undefined, source }) });
          const data = await r.json().catch(() => ({}));
          if (r.ok || r.status === 409) result = { position: data.position, code: data.referralCode, already: r.status === 409 };
          else throw new Error("status " + r.status);
        } catch (_) {
          btn.disabled = false; btn.textContent = label; err.textContent = "Couldn't join just now. Please try again."; return;
        }
      }
      showJoined(f, result);
      if (world) celebrate(source);
    });
  });
  function showJoined(f, res) {
    const box = $("#joined-tpl").content.firstElementChild.cloneNode(true);
    const pos = Number(res.position);
    $(".jt", box).textContent = res.preview ? "You're on the list." : res.already ? (pos ? `You're already in line at #${pos.toLocaleString("en-US")}.` : "You're already on the list.") : (pos ? `You're #${pos.toLocaleString("en-US")} in line.` : "You're on the list.");
    const code = (res.code || "").replace(/[^a-zA-Z0-9_-]/g, "");
    const link = "https://" + (CFG.domain || location.host) + "/" + (code ? "?ref=" + code : "");
    $("code", box).textContent = link;
    if (!code) $(".ref", box).hidden = true;
    $(".jn", box).textContent = res.preview ? "Preview: the waitlist isn't connected yet, so this email wasn't saved." : "Each friend who joins with your link moves you up the line.";
    $("[data-copy]", box).addEventListener("click", ev => { const b = ev.currentTarget; try { navigator.clipboard.writeText(link).then(() => { b.textContent = "Copied"; }, () => { b.textContent = "Copy failed"; }); } catch (_) { b.textContent = "Copy failed"; } });
    $$("[data-role]", box).forEach(b => b.addEventListener("click", () => {
      $$("[data-role]", box).forEach(x => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true");
      if (CFG.waitlistEndpoint && !res.preview) fetch(CFG.waitlistEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: $("input", f) ? $("input", f).value.trim() : undefined, role: b.dataset.role }) }).catch(() => {});
    }));
    f.replaceWith(box); box.focus();
  }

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
    answered = true; clearInterval(timerId);
    const btns = $$(".ans"); btns.forEach(b => b.disabled = true);
    const right = btns.find(b => b.dataset.ans === "B");
    right.classList.add("right"); right.insertAdjacentHTML("beforeend", '<span class="st">✓ Correct</span>');
    if (choice && choice !== right) { choice.classList.add("wrong"); choice.insertAdjacentHTML("beforeend", '<span class="st">✕ Not this</span>'); }
    verdict.textContent = !choice ? "Time. Here's how to get it in about 10 seconds." : choice === right ? "Correct. Here's the 10-second way." : "Missed it. Here's the trick that gets it in about 10 seconds.";
    ways.hidden = false;
  }
  $$(".ans").forEach(b => b.addEventListener("click", () => {
    if (answered) return;
    const label = b.dataset.ans;
    finishTrick(b);
    if (!world || !atZone("trick")) return;
    const pad = blockCell("trick", label);
    world.detour([pad], { 0: () => {
      world.fx.padColor("trick", "B", 0x2FA36B);
      if (label !== "B") world.fx.padColor("trick", label, 0xE0554A);
      setTimeout(() => world.fx.flipCard(), reduce ? 0 : 300);
    } });
  }));

  /* ---------- snap, flow, builders, faq ---------- */
  function lightSteps(listId) { const lis = $$("#" + listId + " li"); lis.forEach(l => l.classList.remove("on")); return k => { lis.forEach((l, n) => l.classList.toggle("on", n === k)); }; }
  $("#snap-run").addEventListener("click", () => {
    const on = lightSteps("snap-steps");
    if (!world || !atZone("snap")) { on(2); return; }
    world.fx.scanner(true);
    world.detour([L("snap", [4, 1]), L("snap", [5, 1]), L("snap", [5, 3]), L("snap", [5, 5])], { 1: () => on(0), 2: () => on(1), 3: () => { on(2); world.fx.scanner(false); } });
  });
  $("#flow-run").addEventListener("click", () => {
    const on = lightSteps("flow-steps");
    if (!world || !atZone("flow")) { on(3); return; }
    world.detour([L("flow", [2, 1]), L("flow", [2, 5]), L("flow", [4, 5]), L("flow", [4, 1]), L("flow", [2, 3])], { 0: () => on(0), 1: () => on(1), 2: () => { on(2); world.fx.bounce("flow", "3 Mistake book"); }, 3: () => on(3) });
  });
  const pedestals = ["Founder pedestal", "Co-founder pedestal", "Math reviewer pedestal"];
  $$(".person").forEach(p => p.addEventListener("click", () => {
    if (!world || !atZone("builders")) return;
    const label = pedestals[Number(p.dataset.pedestal)];
    world.detour([standFor(blockCell("builders", label))], { 0: () => world.fx.turnCard(label) });
  }));
  const cubes = ["Q: Launch date", "Q: Price", "Q: College Board", "Q: Devices", "Q: Email use"];
  $$(".faq details").forEach(d => d.addEventListener("toggle", () => {
    if (!d.open || !world || !atZone("faq")) return;
    const label = cubes[Number(d.dataset.cube)];
    world.detour([standFor(blockCell("faq", label))], { 0: () => world.fx.bounce("faq", label) });
  }));
  function celebrate(source) {
    if (source === "hero" && atZone("hero")) world.detour([L("hero", [3, 4])], { 0: () => { world.fx.consoleOn(); world.fx.hop(); } });
    else if (source === "footer" && atZone("footer")) world.detour([L("footer", [2, 3])], { 0: () => { world.fx.raiseFlag(); world.fx.hop(); } });
    else world.fx.hop();
  }

  /* ---------- helpers on the layout ---------- */
  const zoneOrder = (window.WORLD ? window.WORLD.zones : []).map(z => z.id);
  const L = (zoneId, c) => world.local(zoneId, c);
  function blockCell(zoneId, label) { const g = world.objects[zoneId] && world.objects[zoneId][label]; const b = g.userData.block; return [b.gi, b.gj]; }
  function standFor(cell) {
    // the free tile next to an object, preferring the side facing the camera
    for (const [di, dj] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const c = [cell[0] + di, cell[1] + dj]; if (world.walkable(c)) return c; }
    return cell;
  }
  function atZone(id) { const k = zoneOrder.indexOf(id); return world && Math.abs(world.progress - world.roadStops[k]) < 1.5; }

  /* ---------- scroll drives the ball ---------- */
  const sections = $$(".zone");
  let anchors = [];
  function measure() {
    const vh = innerHeight, max = document.documentElement.scrollHeight - vh;
    anchors = sections.map((s, k) => {
      if (k === 0) return 0;
      if (k === sections.length - 1) return Math.max(0, max);
      return Math.min(max, Math.max(0, s.offsetTop + (s.offsetHeight - vh) / 2));
    });
  }
  function progressAt(y) {
    if (!world) return 0;
    const st = world.roadStops, dwell = innerHeight * .16;
    if (y <= anchors[0] + dwell) return st[0];
    for (let k = 0; k < anchors.length - 1; k++) {
      const a = anchors[k] + dwell, b = anchors[k + 1] - dwell;
      if (y <= anchors[k + 1]) {
        if (y <= a) return st[k];
        if (y >= b) return st[k + 1];
        const t = (y - a) / Math.max(1, b - a);
        return st[k] + (st[k + 1] - st[k]) * (t * t * (3 - 2 * t));
      }
    }
    return st[st.length - 1];
  }
  let activeZone = -1;
  const navLinks = $$(".nav nav a");
  function onScroll() {
    const y = scrollY;
    if (world) world.setProgress(progressAt(y));
    // which section is closest
    let k = 0, best = Infinity; anchors.forEach((a, n) => { const d = Math.abs(a - y); if (d < best) { best = d; k = n; } });
    if (k !== activeZone) { activeZone = k; enterZone(sections[k].dataset.zone); }
  }
  function enterZone(id) {
    navLinks.forEach(a => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + (sections[activeZone] && sections[activeZone].id))));
    if (id === "trick") startTimer();
    if (id === "parents" && world) world.fx.pillars();
    setAnchor();
  }
  function setAnchor() {
    if (!world) return;
    const wide = innerWidth >= 900, id = sections[Math.max(0, activeZone)].dataset.zone;
    if (wide) world.setAnchor(id === "hero" ? .68 : .66, .52);
    else world.setAnchor(.5, id === "hero" ? .76 : .28);
  }

  /* ---------- start the 3D world ---------- */
  async function boot() {
    measure();
    let ok = false;
    try {
      if (window.THREE && window.OpsWorldModel && window.OpsWorld3D) {
        const test = document.createElement("canvas");
        if (test.getContext("webgl2") || test.getContext("webgl")) {
          if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
          const model = window.OpsWorldModel.buildModel(window.WORLD);
          const w = window.OpsWorld3D.create($("#world"), model, { reduceMotion: reduce, brandName: CFG.name, startProgress: 0 });
          w.walkable = c => model.cells.has(c[0] + "," + c[1]) && !model.blocked.has(c[0] + "," + c[1]);
          world = w; ok = true;
          document.addEventListener("visibilitychange", () => world.setRunning(!document.hidden));
        }
      }
    } catch (e) { ok = false; world = null; }
    if (!ok) document.documentElement.classList.add("no3d");
    measure(); onScroll(); setAnchor();
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { measure(); onScroll(); setAnchor(); });
  addEventListener("load", () => { measure(); onScroll(); });
  boot();
})();
