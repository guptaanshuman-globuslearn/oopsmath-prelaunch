/*
  Waitlist forms (brand kit, "Waitlist form states"): idle, invalid (checked when the field is left),
  empty submit, sending, joined, already on the list, error. Then the thank-you panel: place in line,
  referral link (copy, share, text), referral rewards, and optional one-tap student/parent + grad year.
  API contract: server/ (POST /api/waitlist, POST /api/waitlist/profile, GET /api/waitlist/stats).
*/
import { brand, waitlist as WL } from "../brand.js";
import { $, $$, nextId } from "./dom.js";

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const refIn = (new URLSearchParams(location.search).get("ref") || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
if (refIn) try { sessionStorage.setItem("om-ref", refIn); } catch { /* private mode */ }
const ref = () => { try { return refIn || sessionStorage.getItem("om-ref") || undefined; } catch { return refIn || undefined; } };

async function api(path, body) {
  const r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  const data = await r.json().catch(() => ({}));
  return { status: r.status, ok: r.ok, data };
}

function check(inp, err) {
  const v = inp.value.trim(), bad = v && !emailRe.test(v);
  inp.setAttribute("aria-invalid", bad ? "true" : "false");
  err.textContent = bad ? "That email looks incomplete. Check for a typo." : "";
  return !bad && !!v;
}

export function initWaitlist({ onJoined } = {}) {
  $$("form.waitlist").forEach(f => {
    const inp = $(".wl-email", f), err = $(".ferr", f), btn = $("button[type=submit]", f), hp = $(".hp", f);
    const id = nextId("email"); inp.id = id; $(".wl-label", f).htmlFor = id;
    err.id = id + "-err"; inp.setAttribute("aria-describedby", err.id);
    const source = f.dataset.source || (f.closest("[data-zone]") && f.closest("[data-zone]").dataset.zone) || document.body.dataset.page || "page";
    inp.addEventListener("blur", () => check(inp, err));
    inp.addEventListener("input", () => { if (inp.getAttribute("aria-invalid") === "true") check(inp, err); });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      if (!inp.value.trim()) { inp.setAttribute("aria-invalid", "true"); err.textContent = "Enter your email to join."; inp.focus(); return; }
      if (!check(inp, err)) { inp.focus(); return; }
      btn.disabled = true; const label = btn.textContent; btn.textContent = "Joining…"; err.textContent = "";
      let res;
      try {
        const r = await api(WL.endpoint, { email: inp.value.trim(), ref: ref(), source, website: hp.value || undefined });
        if (r.status === 201 || r.status === 200) res = { ...r.data, already: false };
        else if (r.status === 409) res = { ...r.data, already: true };
        else if (r.status === 400) throw new Error(r.data.error === "disposable_email" ? "Please use a personal or school email, not a temporary one." : "That email looks incomplete. Check for a typo.");
        else if (r.status === 429) throw new Error("Too many tries. Wait a minute and try again.");
        else throw new Error("Couldn't join just now. Please try again.");
      } catch (ex) {
        btn.disabled = false; btn.textContent = label;
        err.textContent = ex instanceof TypeError ? "Couldn't reach the waitlist. Check your connection and try again." : ex.message;
        return;
      }
      showJoined(f, res);
      onJoined && onJoined(source, res);
    });
  });
  loadCount();
}

function tierList(ol, tiers, referrals) {
  ol.textContent = "";
  (tiers || WL.tiers).forEach(t => {
    const li = document.createElement("li"); const done = t.unlocked || (referrals || 0) >= t.at;
    li.className = done ? "done" : "";
    li.innerHTML = `<span class="ti" aria-hidden="true">${done ? "✓" : t.at}</span><span><b></b> <small></small></span>`;
    li.querySelector("b").textContent = t.reward;
    li.querySelector("small").textContent = done ? "Unlocked" : `${t.at} ${t.at === 1 ? "friend" : "friends"}`;
    ol.appendChild(li);
  });
}

function showJoined(f, res) {
  const box = $("#joined-tpl").content.firstElementChild.cloneNode(true);
  const pos = Number(res.position);
  $(".jt", box).textContent = res.already
    ? (pos ? `You're already in line at #${pos.toLocaleString("en-US")}.` : "You're already on the list.")
    : (pos ? `You're #${pos.toLocaleString("en-US")} in line.` : "You're on the list.");
  $(".jc", box).textContent = res.already ? "" : "Check your inbox and confirm your email. Friends you refer count once they confirm too.";
  const code = String(res.referralCode || "").replace(/[^a-zA-Z0-9_-]/g, "");
  const link = `${location.origin}/${code ? "?ref=" + code : ""}`;
  $("code", box).textContent = link;
  if (!code) $(".ref", box).hidden = true;
  const msg = `I'm learning the fastest way to every SAT Math question type. Join me: ${link}`;
  $("[data-sms]", box).href = `sms:?&body=${encodeURIComponent(msg)}`;
  if (navigator.share) { const s = $("[data-share]", box); s.hidden = false; s.addEventListener("click", () => navigator.share({ title: brand.name, text: msg, url: link }).catch(() => {})); }
  $("[data-copy]", box).addEventListener("click", ev => {
    const b = ev.currentTarget;
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => { b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy link"; }, 2000); }, () => { b.textContent = "Copy failed"; });
  });
  tierList($(".tiers", box), res.tiers, res.referrals);
  $(".jn", box).textContent = "Each friend who joins with your link moves you up the line.";

  // optional profile: only for a new signup (the manage token proves it's this visitor)
  const token = res.manageToken;
  if (!token) $(".profile", box).hidden = true;
  const profile = {};
  const save = () => token && api(WL.endpoint + "/profile", { manageToken: token, ...profile }).catch(() => {});
  $$("[data-role]", box).forEach(b => b.addEventListener("click", () => {
    $$("[data-role]", box).forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    profile.role = b.dataset.role; save();
    const g = $(".grad", box); g.hidden = false;
    $(".jq", g).textContent = b.dataset.role === "parent" ? "Your teen's graduating class" : "Your graduating class";
  }));
  const gy = $("[data-grad]", box), y0 = new Date().getFullYear();
  for (let y = y0; y <= y0 + 3; y++) {
    const b = document.createElement("button"); b.type = "button"; b.className = "btn sec sm"; b.textContent = String(y); b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => { $$("button", gy).forEach(x => x.setAttribute("aria-pressed", String(x === b))); profile.gradYear = y; save(); });
    gy.appendChild(b);
  }
  f.replaceWith(box); box.focus();
}

async function loadCount() {
  const el = $(".wl-count"); if (!el) return;
  try {
    const r = await api(WL.endpoint + "/stats");
    if (r.ok && r.data.count && r.data.count >= WL.showCountFrom) { el.textContent = `${r.data.count.toLocaleString("en-US")} students and parents are on the waitlist.`; el.hidden = false; }
  } catch { /* no count without the API */ }
}
