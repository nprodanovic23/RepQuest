import { sidesOf, teamScores, mixOf, cleanMix, unitFor, UNITS, cleanUnit, isWhole, timed, ICONS, COLORS, EARN, SHOP, SABOTAGE, sabotageText, HUES, FLAMES, SECRET, flamePrice, PLAY, EXERCISES, OFFERED, LEVELS, EFFORT, XP, TIERS, PALETTE, BANNERS, FRAMES, bannerOf, frameOf, bonusOn, iconName, ACHIEVEMENTS, addDays, monday, isRest, goalOn, changesFrom, effort, level, boost, BOOST_DAYS, THEMES, DIALS, tokenRules, playRules, priceOf, BREAKS, breakRules, pauseOn, nextPause, breaksLeft, breakClash, OWN, perDay, cleanTokens, swapUnit, inUnits, bonusList, bonusRules, BONUS_IDEAS, NONE,
  WEAR, PARTS, RETIRED, readyMade, charOf, charText, slotsOf, lockedGear, PERMS, SETUPS, VOTES, FIND, permsOf, roleOf, can, isEvent, maySkip, surprise as surpriseOn, shareOf, sharedXp, YEAR_FLAME } from "./rules.js";
import { PRESETS, GROUPS, presetOf } from "./presets.js";
import { received, original, myList, theirList, mine as inMine } from "./units.js";
import { logo, icon, coin, gauge, lapColor, emblem, confetti, glyph, ring, banner } from "./art.js";
import { flame } from "./flames.js";
import { person as figure, TONES } from "./people.js";
import { drawRecap } from "./recap.js";
import { stopwatch, counter, isFull } from "./timers.js";
import { passKeys, newChatKey, openVault, lockAgain, seal, unseal, safetyNumber } from "./secret.js";

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const app = $("#app"), sheet = $("#sheet"), menu = $("#menu");
let token = store.get("token"), state = null, tab = "today", installPrompt = null, pushOn = false;
let board = null, period = "week", only = 0, rival = 0, pickedDay = null, back = 0, rankBack = 0, dayBack = 0, boardFrom = ""; // Ranks tab. How many weeks ago the week card and the ranking are, and days for the daily ranking
const profiles = new Map(), photos = new Map(); // fetched once, then kept
const start = new URLSearchParams(location.search);
if (Object.hasOwn({ ranks: 1, friends: 1, profile: 1 }, start.get("tab"))) tab = start.get("tab");
if (start.get("join")) store.set("join", start.get("join")); // kept until it's opened, also while someone signs up
let invite = start.get("add"), openChat = Number(start.get("chat")) || 0, openRoom = Number(start.get("room")) || 0, openBell = start.has("bell");
if (location.search) history.replaceState(null, "", "/");
const buzz = (p) => navigator.vibrate?.(p);

// ---- Talking to the server ----
let lost = false; // the last try didn't get through
async function api(name, body = {}) {
  let res;
  try {
    res = await fetch(`/api/${name}`, {
      method: "POST", body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", "X-Timezone": Intl.DateTimeFormat().resolvedOptions().timeZone, ...(token && { Authorization: `Bearer ${token}` }) },
    });
  } catch { lost = true; throw Object.assign(new Error("No connection. Check your internet and try again."), { offline: true }); }
  lost = false;
  const data = await res.json().catch(() => ({ error: "The server didn't answer properly. Try again in a minute." }));
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return received(name, data, data.me?.units ?? state?.me.units ?? "metric");
}
let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.hidePopover?.(); t.textContent = msg; t.showPopover?.();
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidePopover?.(), 3500);
}
async function attempt(button, work) {
  if (button) button.disabled = true;
  try { await work(); return true; } catch (e) { toast(e.message); return false; } finally { if (button) button.disabled = false; }
}
let sentNr = 0, shownNr = 0;
async function refresh() {
  if (waitingNow().length) await sendLater();
  await arranging; // otherwise an old order could come back while a new one is being saved
  const nr = ++sentNr, fresh = await api("state");
  if (fresh.token) { keep(fresh.token); delete fresh.token; } // this phone had lost its login and the cookie brought it back
  if (nr < shownNr) return; // a slow answer from before something newer, which would bring back old numbers
  shownNr = nr; state = fresh;
  if (store.get("who") !== state.me.code) { // another account on this phone: what was kept for the last one goes by numbers that mean something else now
    try { for (const k of Object.keys(localStorage)) if (/^(pub\d+|dials|skipChar|bragged|seen|queue|later|recap)$/.test(k)) store.set(k, null); } catch { /* private mode */ }
    store.set("who", state.me.code);
  }
  const hello = state.hello; delete state.hello;
  for (const q of waitingNow()) if (q.day === state.today) putAmount(q.id, q.amount); // still waiting for internet
  store.set("state7", JSON.stringify(state));
  render(); noticeLevel(); showNew(); if (sheet.open && here?.do === "bell") bell();
  if (hello) loadProfile(state.me.id).catch(() => {}); // last week's results may have earned something to wear
  if (hello) toast(`+${hello.xp} XP for showing up${hello.boost > 1 ? `, ${show(hello.boost)}× streak` : ""}${hello.achievements.length ? `. New: ${hello.achievements.map((a) => a.name).join(", ")}` : ""}`);
}
async function refreshBoard() { board = await api("board", boardFrom ? { from: boardFrom } : {}); if (!board.challenges.some((c) => c.id === only)) only = 0; if (tab === "ranks" || tab === "profile") render(); }
async function loadProfile(id) { const p = await api("profile", { id }); profiles.set(id, p); if (p.gear && id === state?.me.id) { noticeGear(p.gear); showNew(); } return p; }

// ---- Without internet: what's logged waits on this phone and is sent as soon as there's a connection ----
const waitingNow = () => { try { const q = JSON.parse(store.get("queue")); return Array.isArray(q) ? q : []; } catch { return []; } };
// Changes a challenge the way the server keeps it, and then shows it in my own units again.
function reshape(id, change) {
  for (const k of ["challenges", "upcoming"]) state[k] = state[k].map((c) => { if (c.id !== Number(id)) return c; const raw = structuredClone(c.was ?? c); change(raw, raw.people.find((p) => p.id === state.me.id)); return inMine(raw, state.me.units); });
}
function putAmount(id, amount) {
  reshape(id, (c, me) => { const was = me.done, old = me.amount; me.amount = amount; me.done = amount >= me.goal - 1e-6; c.queued = true; if (c.daily && !c.shared && me.done !== was) me.streak = Math.max(0, me.streak + (me.done ? 1 : -1)); if (c.shared) { const by = amount - old; c.total += by; me.sum += by; } });
}
function keepForLater(c, amount, day) {
  store.set("queue", JSON.stringify([...waitingNow().filter((q) => q.id !== c.id || q.day !== day), { id: c.id, day, amount }]));
  if (day === state.today) putAmount(c.id, amount);
  store.set("state7", JSON.stringify(state)); render();
}
let sending = null;
const sendLater = () => (sending ??= (async () => {
  const got = { xp: 0, achievements: [], medals: [] }; let sent = 0;
  for (const q of waitingNow()) {
    try {
      const res = await api("log", { id: q.id, day: q.day, amount: q.amount, queued: true });
      sent++; got.xp += res.xp; got.achievements.push(...res.achievements); got.medals.push(...(res.medals ?? []));
    } catch (e) {
      if (e.offline || e.status >= 500 || e.status === 429) throw e; // try again later
      if (e.status === 401) break;
      toast(`Something you logged without internet couldn't be saved. ${e.message}`);
    }
    store.set("queue", JSON.stringify(waitingNow().filter((x) => x.id !== q.id || x.day !== q.day || x.amount !== q.amount)));
  }
  if (sent) { earnedMedals(got.medals); toast(`Back online. Everything is saved${got.xp ? `, +${got.xp} XP` : ""}${got.achievements.length ? `. New: ${got.achievements.map((a) => a.name).join(", ")}` : ""}`); }
})().finally(() => { sending = null; }));
// A new day began without internet. The phone knows the rules, so it can set up today by itself until the server says how it really is.
const phoneDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function newDay() {
  const now = phoneDay(); if (!state || state.today >= now || days(state.today, now) > 14) return;
  for (let d = addDays(state.today, 1); d <= now; d = addDays(d, 1)) {
    const all = [...state.challenges, ...state.upcoming].map((c) => structuredClone(c.was ?? c)).filter((c) => (c.daily ? !c.ends || c.ends >= d : c.day === d));
    for (const c of all) {
      const rule = { ...c, target: c.base }, off = c.daily && isRest(rule, d), x = c.random ? surpriseOn(rule, d) : null, goal = goalOn(rule, d);
      if (x) Object.assign(c, { exercise: x.name, unit: x.unit, icon: x.icon });
      Object.assign(c, { target: goal, rest: off, bets: [], queued: false });
      for (const p of c.people) { if (c.day < d && !p.done && !p.rest && !p.skip && !c.stack_days) p.streak = 0; Object.assign(p, { amount: 0, done: false, goal, rest: off, skip: !!p.skipTomorrow, skipTomorrow: false, light: false, bonus: false, week: d === monday(d) ? 0 : p.week }, p.hits && { hits: [], rescue: null }); }
    }
    Object.assign(state, { today: d, challenges: all.map((c) => inMine(c, state.me.units)), upcoming: [] });
  }
  for (const q of waitingNow()) if (q.day === now) putAmount(q.id, q.amount);
  store.set("state7", JSON.stringify(state));
}
const offlineNote = () => { const n = waitingNow().length; return lost || n ? `<div class="offline" role="status">${icon.cloud}<p><b>${lost ? "No internet" : "Sending"}</b><br><span class="soft small">${n ? `${many(n, "entry").replace("entrys", "entries")} saved on this phone. ${n === 1 ? "It's" : "They're"} sent as soon as you're back online.` : "You can still log. It's saved on this phone and sent later."}</span></p></div>` : ""; };
addEventListener("online", () => { if (token && state) refresh().then(refreshBoard).catch(() => {}); });
addEventListener("offline", () => { lost = true; if (state) render(); });

// ---- Small pieces ----
const show = (n) => Number(n).toLocaleString("en", { maximumFractionDigits: 2 });
const show_2 = show;
const many = (n, word) => `${show(n)} ${word}${n === 1 ? "" : "s"}`;
const many2 = (n, unit) => { const [x, u] = inUnits(n, unit, state.me.units); return `${show(x)} ${unitFor(x, u)}`; }; // an amount in my own units
const person = (id) => (id === state.me.id ? state.me : state.friends.find((f) => f.id === id) ?? state.others.find((f) => f.id === id));
const isFriend = (id) => state.friends.some((f) => f.id === id);
const nameOf = (id) => (id === state.me.id ? "You" : person(id)?.name ?? "Someone");
const mineIn = (c) => c.people.find((p) => p.id === state.me.id);
const othersIn = (c) => c.people.filter((p) => p.id !== state.me.id);
const face = (c) => glyph(c.random && !c.exercise ? "dice" : c.icon);
const findC = (id) => [...state.challenges, ...state.upcoming].find((c) => c.id === Number(id));
// The small round picture: their photo if they have one, otherwise their character.
function avatar(p, cls = "", flair = true) {
  const photo = p.avatar?.[0] === "p", pic = photo && photos.get(`${p.id}:${p.avatar}`);
  if (photo && pic === undefined) fetchPhoto(p.id, p.avatar);
  const titan = flair && level(p.xp ?? 0).i === TIERS.length - 1;
  return `<span class="av ${cls} ${titan ? "titan" : ""}"><span>${pic ? `<img src="${esc(pic)}" alt="" decoding="sync">` : figure(p.char)}</span>${ring(frameOf(p))}${flair && p.crown?.length ? `<i class="flair crown">${glyph("crown")}</i>` : ""}</span>`;
}
function fetchPhoto(id, version) {
  const key = `${id}:${version}`;
  photos.set(key, "");
  api("photo", { id, code: store.get("join") || "" }).then(({ data }) => { photos.set(key, data); render(); }).catch(() => photos.delete(key));
}
// A tiny "i" that explains what something is. It's a span, because a button inside a label would steal the label's taps. Tapping it shows the text in a bubble, and any other tap hides it.
const tip = (words) => (words ? `<span class="i" role="button" tabindex="0" data-say="${esc(words)}" aria-label="What is this?">i</span>` : "");
const bubble = Object.assign(document.createElement("div"), { id: "tip", popover: "manual" });
bubble.setAttribute("role", "status"); document.body.append(bubble);
let asked_ = null;
const hush = () => { if (asked_) { asked_ = null; bubble.hidePopover?.(); } };
document.addEventListener("click", (e) => {
  const b = e.target.closest?.(".i"), again = b && b === asked_;
  hush();
  if (!b) return;
  e.preventDefault(); e.stopPropagation(); // it can sit inside a label or a fold, which shouldn't react
  if (again) return;
  asked_ = b; bubble.textContent = b.dataset.say; bubble.showPopover?.();
  const at = b.getBoundingClientRect(), w = bubble.offsetWidth, h = bubble.offsetHeight, below = at.bottom + 10 + h < innerHeight - 8;
  bubble.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, at.left + at.width / 2 - w / 2))}px`; bubble.style.top = `${below ? at.bottom + 10 : at.top - h - 10}px`;
}, true);
document.addEventListener("keydown", (e) => { if (e.target.matches?.(".i") && ["Enter", " "].includes(e.key)) { e.preventDefault(); e.target.click(); } });
document.addEventListener("scroll", hush, true);
const segment = (what, now, options) => `<div class="seg" role="group">${options.map(([v, t]) => `<button type="button" data-do="${what}" data-v="${v}" data-key="${what}-${v}" aria-pressed="${v === now}">${t}</button>`).join("")}</div>`;
const header = (title, line, extra = "") => `<header class="top"><div class="inner"><div class="row"><div class="grow"><h1>${title}</h1><p>${line}</p></div>${extra}
  <button class="menu-btn bellbtn" data-do="bell" data-key="bell" aria-label="${asksNow().length ? `Notifications, ${asksNow().length} waiting for you` : "Notifications"}">${icon.bell}${asksNow().length ? `<span class="dot">${asksNow().length}</span>` : state.news ? `<span class="dot tinydot"></span>` : ""}</button><button class="menu-btn" data-do="menu" data-key="menu" aria-label="Menu">${icon.dots}</button></div></div></header>`;
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayName = (d) => weekdays[new Date(d + "T00:00:00Z").getUTCDay()];

// ---- Screens ----
let checking = !token; // no login stored here, so ask the server if it still knows this phone
let keepAt = null; // where the page was before a reload, until someone scrolls
let lastHtml = "", lastNav = "", lastTab = "", levels = {};
const TABS = ["today", "ranks", "friends", "profile"], tabNames = { today: "Today", ranks: "Ranks", friends: "Friends", profile: "Profile" };
function render() {
  if (drag || slide || turn) return; // never redraw under someone's finger. Letting go draws again
  if (!token && !checking) { lastHtml = lastNav = ""; return welcome(); }
  if (!state) { app.innerHTML = `<div class="splash">${logo(88)}<p role="status">Loading…</p></div>`; return; }
  if (!$("#page", app)) { app.innerHTML = `<div id="page" class="page"></div><nav aria-label="Main"><i class="pill"></i><div></div></nav>`; lastHtml = lastNav = lastTab = ""; }
  const focused = document.activeElement?.dataset?.key, page = $("#page", app);
  const dots = { friends: [state.friends.reduce((n, f) => n + f.unread, 0) + state.requests.length, "waiting for you"], today: [asksNow().filter((x) => x.tab === "today" && !isLater(x.key)).length + state.challenges.reduce((n, c) => n + openBets(c).length, 0), "waiting for you"] };
  const bar = TABS.map((k) => `<button data-tab="${k}" data-key="tab-${k}" ${k === tab ? `aria-current="page"` : ""}>${icon[k]}${tabNames[k]}${dots[k]?.[0] ? `<span class="dot" aria-label="${dots[k].join(" ")}">${dots[k][0]}</span>` : ""}</button>`).join("");
  if (bar !== lastNav) { $("nav div", app).innerHTML = lastNav = bar; pill(0); }
  const html = screens[tab]();
  if (html !== lastHtml) { // if nothing changed, leave the animations alone
    lastHtml = html;
    const at = scrollY, moved = lastTab !== tab;
    page.innerHTML = html;
    if (moved) levels = {};
    if (!lastTab) { const m = $("main", page); m.classList.add("enter"); setTimeout(() => m.classList.remove("enter"), 1100); }
    lastTab = tab;
    scrollTo(0, keepAt ?? (moved ? 0 : at));
    window.applyTheme(); // the phone's own bar takes the header's color
    // Gauges fill from where they were to where they are now.
    const fills = $$("[data-gauge]", page);
    for (const g of fills) g.style.strokeDasharray = `${levels[g.dataset.gauge] ?? 0} 200`;
    if (fills.length) fills[0].getBoundingClientRect();
    for (const g of fills) { const p = Number(g.dataset.pct); g.style.strokeDasharray = `${p} 200`; g.style.opacity = p ? 1 : 0; levels[g.dataset.gauge] = p; }
  }
  if (focused && document.activeElement?.dataset?.key !== focused) $(`[data-key="${CSS.escape(focused)}"]`, app)?.focus({ preventScroll: true });
}

// ---- Moving between tabs: swipe, or tap the bar. The next page is drawn beside this one and both move together ----
let slide = null, swipe = null, swiped = 0;
const pill = (by) => { const el = $("nav .pill", app); if (el) el.style.transform = `translateX(${(TABS.indexOf(tab) + by) * 100}%)`; };
function beside(to) {
  const el = document.createElement("div");
  const html = screens[to]();
  el.className = "page beside"; el.inert = true; el.innerHTML = html; el.html = html;
  for (const g of $$("[data-gauge]", el)) { const p = Number(g.dataset.pct); g.style.strokeDasharray = `${p} 200`; g.style.opacity = p ? 1 : 0; }
  $("nav", app).before(el);
  return el;
}
const place = (el, x) => { el.style.transform = `translate3d(${x}px, 0, 0)`; };
function startSlide(to) {
  const way = TABS.indexOf(to) - TABS.indexOf(tab);
  slide = { to, way: Math.sign(way), jump: way, w: innerWidth, page: $("#page", app), next: to ? beside(to) : null };
  slide.page.classList.add("moving"); $("nav .pill", app).classList.add("held");
  if (slide.next) place(slide.next, slide.way * slide.w);
}
function moveSlide(x) {
  const s = slide; s.x = x;
  place(s.page, x); if (s.next) place(s.next, x + s.way * s.w);
  pill((-x / s.w) * Math.abs(s.jump || 0));
}
function endSlide(commit, speed = 0) {
  const s = slide, goal = commit ? -s.way * s.w : 0, ms = calm.matches ? 0 : Math.max(140, Math.min(320, Math.abs(goal - s.x) / Math.max(0.9, Math.abs(speed))));
  const ease = `cubic-bezier(.22, .8, .3, 1)`, bar = $("nav .pill", app);
  for (const el of [s.page, s.next, bar]) if (el) el.style.transition = `transform ${ms}ms ${ease}`;
  s.page.getBoundingClientRect(); moveSlide(goal);
  setTimeout(() => {
    for (const el of [s.page, s.next, bar]) if (el) el.style.transition = "";
    slide = null; s.page.classList.remove("moving"); s.page.style.transform = ""; bar.classList.remove("held");
    if (!commit) { s.next?.remove(); pill(0); return render(); }
    // The page that slid in becomes the page. Drawing it again would restart every dial and flame.
    s.page.remove(); s.next.id = "page"; s.next.className = "page"; s.next.inert = false; s.next.style.transform = "";
    tab = lastTab = s.to; lastNav = ""; lastHtml = s.next.html; levels = Object.fromEntries($$("[data-gauge]", s.next).map((g) => [g.dataset.gauge, Number(g.dataset.pct)]));
    scrollTo(0, 0); window.applyTheme(); render(); loadTab();
  }, ms);
}
function go(to) {
  if (slide || to === tab) return;
  if (!state || !$("#page", app)) { tab = to; return render(); }
  startSlide(to); slide.x = 0; endSlide(true, 1.6);
}
function loadTab() {
  if (tab === "ranks" || tab === "profile") refreshBoard().catch((e) => { if (!board) toast(e.message); });
  if (tab === "profile") { loadProfile(state.me.id).then(render).catch((e) => toast(e.message)); loadCal(state.me.id).then(render).catch(() => {}); }
}
app.addEventListener("pointerdown", (e) => {
  swipe = null;
  if (e.pointerType === "mouse" || !e.isPrimary || slide || turn || drag || !e.target.closest("#page") || e.target.closest(".handle, select, input, .ideas")) return;
  swipe = { weeks: e.target.closest("[data-weeks]"), id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientX, at: e.timeStamp, speed: 0 };
});
app.addEventListener("pointermove", (e) => {
  if (!swipe || swipe.id !== e.pointerId || drag) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (!swipe.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { swipe = null; return; }
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.3 || slide) return;
    swipe.on = true; swipe.x = e.clientX; swipe.way = dx < 0 ? 1 : -1;
    app.setPointerCapture(e.pointerId);
    if (swipe.weeks && canStep("week", -swipe.way)) { swipe.turning = true; startTurn(-swipe.way); }
    else { startSlide(TABS[TABS.indexOf(tab) + swipe.way] ?? ""); if (!slide.to) slide.way = swipe.way, slide.jump = 1; }
  }
  const dt = e.timeStamp - swipe.at;
  if (dt > 0) { swipe.speed = 0.6 * ((e.clientX - swipe.last) / dt) + 0.4 * swipe.speed; swipe.last = e.clientX; swipe.at = e.timeStamp; }
  let x = e.clientX - swipe.x;
  if (swipe.turning) { if (turn) moveTurn(Math.sign(x) === swipe.way ? 0 : Math.max(-turn.w, Math.min(turn.w, x))); return; }
  if (Math.sign(x) === swipe.way) x = 0; // the page on the other side isn't drawn
  if (!slide.to) x /= 5; // nothing further this way
  moveSlide(x);
});
const letGo = (e, cancelled) => {
  const s = swipe; swipe = null;
  if (s?.turning) {
    swiped = Date.now();
    if (turn) endTurn(!cancelled && s.speed * s.way < 0.35 && (Math.abs(turn.x) > turn.w * 0.3 || (-s.speed * s.way > 0.35 && Math.abs(turn.x) > 20)), s.speed);
    return;
  }
  if (!s?.on || !slide) return;
  swiped = Date.now();
  const far = Math.abs(slide.x) > slide.w * 0.3, fast = -s.speed * s.way > 0.35 && Math.abs(slide.x) > 20 && e.timeStamp - s.at < 80, back = s.speed * s.way > 0.35;
  endSlide(!cancelled && !!slide.to && (far || fast) && !back, s.speed);
};
app.addEventListener("pointerup", (e) => { if (swipe?.id === e.pointerId) letGo(e, false); });
app.addEventListener("pointercancel", (e) => { if (swipe?.id === e.pointerId) letGo(e, true); });
document.addEventListener("click", (e) => { if (Date.now() - swiped < 60) { e.stopPropagation(); e.preventDefault(); } }, true); // the end of a swipe isn't a tap

let joining = !store.get("known"); // a phone that has logged in before starts on Log in
const secret = (label, auto, hint = "") => `<label class="field">${label}<span class="secret"><input name="password" type="password" minlength="8" maxlength="100" required autocomplete="${auto}" autocapitalize="none" spellcheck="false"><button type="button" data-do="peek">Show</button></span>${hint ? `<small>${hint}</small>` : ""}</label>`;
const loginField = (auto, hint = "") => `<label class="field">Username<input name="login" minlength="3" maxlength="20" pattern="\\s*[A-Za-z0-9_.]{3,20}\\s*" title="3 to 20 letters, numbers, dots or underscores" required autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false">${hint ? `<small>${hint}</small>` : ""}</label>`;
const nickField = (now = "") => `<label class="field">Nickname<input name="nick" data-nick="${esc(now)}" value="${esc(now)}" minlength="3" maxlength="16" required autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"><small data-free role="status">Everyone sees this one. Only one person can have it.</small></label>`;
let nickTimer;
document.addEventListener("input", (e) => {
  if (e.target.name !== "nick") return;
  clearTimeout(nickTimer);
  const i = e.target, say = $("[data-free]", i.parentElement), nick = i.value.trim(), put = (t, ok) => { say.textContent = t; say.className = ok === undefined ? "" : ok ? "good" : "bad"; };
  if (nick.length < 3 || nick.toLowerCase() === i.dataset.nick.toLowerCase()) return put("Everyone sees this one. Only one person can have it.");
  nickTimer = setTimeout(() => api("nick", { nick }).then(({ free }) => { if (i.value.trim() === nick) put(free ? `${nick} is free` : `${nick} is taken`, free); }).catch((err) => { if (i.value.trim() === nick) put(err.message, false); }), 350);
});
function welcome() {
  app.innerHTML = `<div class="welcome"><form class="inner" data-form="${joining ? "join" : "login"}">
    ${logo(76)}<div><h1>RepQuest</h1><p>${store.get("join") ? `Someone wants you in their challenge. ${joining ? "Sign up" : "Log in"} and you go straight there.` : invite ? `A friend invited you. ${joining ? "Sign up" : "Log in"} and send them a friend request.` : "Daily workout challenges with your friends."}</p></div>
    ${segment("auth", joining ? "join" : "login", [["join", "Sign up"], ["login", "Log in"]])}
    ${joining ? `<label class="field">Your name<input name="name" maxlength="24" required autocomplete="given-name"><small>Shown on your profile, to friends only.</small></label>${nickField()}` : ""}
    ${loginField("username", joining ? "Only for logging in. Nobody else sees it." : "")}
    ${secret("Password", joining ? "new-password" : "current-password", joining ? "At least 8 characters. It also locks your chats, so save it somewhere safe." : "")}
    <button class="main wide">${joining ? "Create account" : "Log in"}</button></form></div>`;
}
function keep(t) { token = t; store.set("token", t); store.set("known", "1"); }

// ---- Chat keys on this phone ----
const chatKey = () => { try { const k = JSON.parse(store.get("chatkey")); return k && k.pub === state.me.pub ? k : null; } catch { return null; } };
const keepKey = (mine) => { talks.clear(); store.set("chatkey", JSON.stringify(mine)); };
// Opens the locked key that came from the server, or makes the first one.
async function setUpChat({ key, lock }, pub, vault) {
  if (pub) try { return keepKey(await openVault(pub, vault, lock)); } catch { /* locked with something else, so start over with a new key */ }
  const fresh = await newChatKey(lock), now = await api("chat/keys", { key, pub: fresh.mine.pub, vault: fresh.vault, replace: !!pub });
  keepKey(now.pub === fresh.mine.pub ? fresh.mine : await openVault(now.pub, now.vault, lock)); // another phone may have been first
}
function unlockSheet(then) {
  openSheet(`<form data-form="unlock">${heading(state.me.pub ? "Unlock your chats" : "Turn on private chats")}
    <p class="soft">Messages are now locked on your phone, so only you and your friend can read them. Your password is needed once on this phone.</p>
    <input type="text" name="login" value="${esc(state.me.login)}" autocomplete="username" readonly hidden>${secret("Password", "current-password")}
    <div class="pair">${cancel}<button class="main">${state.me.pub ? "Unlock" : "Turn on"}</button></div></form>`);
  afterUnlock = then;
}
let afterUnlock = null;
function account() {
  const login = state.me.login, lose = state.me.pub && !chatKey();
  openSheet(`<form data-form="account">${heading("Change password")}<p class="soft">You're logged in as <b>${esc(login)}</b>. Your other phones will be logged out.</p>
    ${lose ? `<div class="note"><b>Your chats aren't unlocked on this phone.</b><p class="soft">Change the password now and your old messages can't be opened any more. If you still know the old password, unlock them first.</p><button type="button" class="plain wide" data-do="unlock">Unlock chats first</button></div>` : ""}
    <input type="text" name="login" value="${esc(login)}" autocomplete="username" readonly hidden>
    ${secret("New password", "new-password", "At least 8 characters. There's no reset email, so save it in your phone's password manager.")}
    <div class="pair">${cancel}<button class="main">Save</button></div></form>`);
}
// ---- Times and units, the way this person likes them ----
const clockOf = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return state.me.clock === 12 ? `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; };
const clockAt = (ms) => { const d = new Date(ms); return clockOf(`${d.getHours()}:${d.getMinutes()}`); };
// The browser's own time field always follows the phone's language, so this one is two lists. The hidden field holds the time as 17:05.
const minuteList = (m) => [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), m])].sort((a, b) => a - b).map((x) => `<option value="${x}" ${x === m ? "selected" : ""}>${String(x).padStart(2, "0")}</option>`).join("");
const timeField = (name, label, value) => { const [h, m] = value.split(":").map(Number); return `<div class="field"><span>${label}</span><span class="clockset"><input type="hidden" name="${name}" value="${value}"><select data-hour aria-label="Hour">${Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${i === h ? "selected" : ""}>${state.me.clock === 12 ? `${i % 12 || 12} ${i < 12 ? "AM" : "PM"}` : String(i).padStart(2, "0")}</option>`).join("")}</select><select data-minute aria-label="Minutes">${minuteList(m)}</select></span></div>`; };
const setTime = (input, hhmm) => { const [h, m] = hhmm.split(":").map(Number), box = input.parentElement; input.value = hhmm; $("[data-hour]", box).value = h; $("[data-minute]", box).innerHTML = minuteList(m); };
document.addEventListener("change", (e) => { const box = e.target.matches?.("[data-hour], [data-minute]") && e.target.parentElement; if (box) $("input", box).value = [$("[data-hour]", box), $("[data-minute]", box)].map((x) => x.value.padStart(2, "0")).join(":"); }, true); // before the form looks at it
const datePart = (day, part) => new Date(day + "T12:00:00Z").toLocaleDateString("en", { ...part, timeZone: "UTC" });
const logText = (unit) => (timed(unit) ? "Log time" : UNITS.Distance.includes(unit) ? "Log distance" : `Log ${unit}`);

const screens = {
  today() {
    const list = arranged(), open = list.filter((c) => !c.rest && !mineIn(c).skip), left = open.filter((c) => !mineIn(c).done).length;
    const line = !list.length ? "Nothing set for today" : !open.length ? "Rest day. You've earned it." : left ? `${left} of ${open.length} left` : "All done today";
    return `${header(datePart(state.today, { weekday: "long" }), `${datePart(state.today, { day: "numeric", month: "long" })} · ${line}`, `<div class="bigflame" role="img" aria-label="${state.me.streak}-day streak overall">${flame(state.me.streak, "orange", 46)}<span class="num">${state.me.streak}</span></div>`)}<main>
      <button class="${list.length ? "plain" : "main"} wide newone" data-do="new" data-key="new">${icon.plus}New challenge</button>
      ${offlineNote()}${setupCard()}${!state.event || state.event.joined || store.get("event-off") === String(state.event.id) ? "" : eventCard("today")}${recapCard()}${asksNow().filter((x) => x.tab === "today" && !isLater(x.key)).map((x) => x.html()).join("")}${state.challenges.map((c) => openBets(c).map((b) => betCard(c, b)).join("")).join("")}${list.length ? `<div class="quests">${list.map(quest).join("")}</div>` : ""}
      ${list.length ? "" : `<button type="button" class="plain wide" data-do="new" data-key="more-presets">See ready-made challenges</button>`}${charCard()}
      ${state.upcoming.length ? `<div class="card"><h2>Tomorrow</h2>${state.upcoming.map((c) => `<div class="row">${face(c)}<p class="grow">${esc(c.title)}, ${c.random ? "a surprise" : `${c.shared ? asksFor(c) : `${show(c.target)} ${unitFor(c.target, c.unit)}`}`}</p>
        <button class="icon" data-do="details" data-id="${c.id}" aria-label="Details of ${esc(c.title)}">${icon.dots}</button></div>`).join("")}</div>` : ""}</main>`;
  },

  ranks() {
    const top = header("Ranks", period === "all" ? "All time" : period === "day" ? datePart(addDays(state.today, -dayBack), { weekday: "long", day: "numeric", month: "long" }) : weekName(rankBack));
    if (!board) return `${top}<main><div class="card"><p class="soft">Loading…</p></div></main>`;
    const c = board.challenges.find((x) => x.id === only), unit = c && (c.random ? "goals" : c.unit);
    const ids = [state.me.id, ...state.friends.map((f) => f.id), ...(c ? state.others.map((f) => f.id) : [])].filter((id) => !c || id === state.me.id || board.totals.some((t) => t.user === id && t.challenge === only));
    const rows = ids.map((id) => ({ id, ...score(id, period, rankBack) })).sort((a, b) => b.points - a.points || b.finishes - a.finishes);
    const label = { day: dayBack ? "that day" : "today", week: rankBack ? "that week" : "this week", all: "all time" }[period];
    let place = 0;
    return `${top}<main><div class="card">${segment("period", period, [["day", "Daily"], ["week", "Weekly"], ["all", "All time"]])}
      ${period === "all" ? "" : stepper(period === "week" ? "rank" : "day")}
      <label class="field"><span class="small soft">Rank by</span><select data-change="only" data-key="only"><option value="0">XP</option>${board.challenges.map((x) => `<option value="${x.id}" ${x.id === only ? "selected" : ""}>${esc(x.title)}</option>`).join("")}</select></label>
      <div class="ranklist">${rows.map((r, i) => {
        if (!i || r.points !== rows[i - 1].points) place = i + 1;
        const p = person(r.id), l = p.xp === undefined ? null : level(p.xp);
        return `<button class="rank ${place === 1 && r.points ? "top" : ""} ${r.id === state.me.id ? "mine" : ""}" data-do="${r.id === state.me.id ? "me-tab" : "person"}" data-id="${r.id}" data-key="rank-${r.id}">
          <span class="num place">${place}</span>${avatar(p)}<span><span class="nm">${esc(nameOf(r.id))}</span><span class="tagline soft">${l ? `${emblem(l.i)} ${l.tier}, level ${l.n}` : "Not a friend yet"}${c?.tokens ? ` ${coin} ${purse(r.id)}` : ""}</span></span>
          <span class="pts"><span class="num">${show(r.points)}</span><br><span class="small soft">${unit ?? "XP"}</span></span></button>`;
      }).join("")}</div>
      <p class="small soft">${c ? `${c.random ? "Surprise quests finished" : `Total ${c.unit} logged`} ${label}.` : `XP ${label}.${tip("You get XP for showing up, your hardest quest of the day, the daily bonus and achievements.")}`}</p></div>
      ${c && state.event?.joined && c.id === state.event.id ? `<button type="button" class="plain wide icontext" data-do="event-ranks" data-id="${c.id}" data-key="evr-tab">${glyph("globe")}See everyone's ranking</button>` : ""}${weekStats(unit ?? "XP")}</main>`;
  },

  friends() {
    const n = state.friends.length;
    return `${header("Friends", n ? many(n, "friend") : "Invite someone to get started")}<main>
      ${state.requests.map(askedCard).join("")}
      <div class="card"><div class="row"><h2 class="grow">Add a friend</h2><p class="mycode"><span class="soft small">Your code</span><b class="num">${state.me.code}</b></p></div>
      <div class="pair"><button class="plain" data-do="add-friend">Find someone</button><button class="main" data-do="invite">Send invite</button></div>
      ${state.sent.map((r) => `<div class="row">${avatar(r, "small")}<p class="grow"><b>${esc(r.name)}</b> <span class="soft">hasn't answered yet</span></p><button class="link" data-do="friend-cancel" data-id="${r.id}" data-key="fc-${r.id}">Cancel</button></div>`).join("")}</div>
      ${[...state.friends].sort((a, b) => b.unread - a.unread || b.streak - a.streak).map(friendCard).join("")}</main>`;
  },

  profile() {
    return `${header("Profile", many(state.me.streak, "day") + " in a row")}<main>${profileView(state.me)}${oldQuests()}</main>`;
  },
};

// ---- The bell: everything that waits for an answer, and what friends have been up to ----
// Later moves a card from Today to the bell. It's only for this phone.
const laters = () => { try { return JSON.parse(store.get("later")) ?? []; } catch { return []; } }, isLater = (key) => laters().includes(key);
const laterBtn = (key) => (isLater(key) ? "" : `<button type="button" class="link soft small later" data-do="later" data-v="${key}" data-key="later-${key}">Later</button>`);
const askedCard = (r) => `<div class="card"><div class="row">${avatar(r)}<div class="grow"><h2>${esc(r.name)}</h2><p class="soft">wants to be friends</p></div></div>
  <div class="pair"><button class="plain" data-do="friend-no" data-id="${r.id}" data-key="fno-${r.id}">Decline</button><button class="main" data-do="friend-yes" data-id="${r.id}" data-key="fyes-${r.id}">Accept</button></div></div>`;
const asksNow = () => [
  ...state.requests.map((r) => ({ tab: "friends", key: `f${r.id}`, html: () => askedCard(r) })), ...state.invites.map((c) => ({ tab: "today", key: `i${c.id}`, html: () => inviteCard(c) })),
  ...state.challenges.flatMap((c) => c.waits.map((w) => ({ tab: "today", key: `w${c.id}-${w.id}`, html: () => waitCard(c, w) }))), ...state.challenges.filter(needsMe).map((c) => ({ tab: "today", key: `e${c.edit.id}`, html: () => editCard(c) })),
  ...state.challenges.flatMap((c) => toAnswer(c).map((w) => ({ tab: "today", key: `b${w.id}`, html: () => breakCard(c, w) }))),
];
let bellTab = "", feed = null;
const CLAPS = ["💪", "🔥", "👏", "😮", "😂"];
const agoText = (at) => { const m = Math.round((Date.now() - at) / 6e4); return m < 1 ? "now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 2880 ? "yesterday" : `${Math.round(m / 1440)} days ago`; };
const monthName = (m) => datePart(`${m}-01`, { month: "long", year: "numeric" });
// What happened, in a few words. You did it yourself, or someone else did.
function newsLine(e) {
  const me = e.user === state.me.id, who = me ? "You" : `<b>${esc(nameOf(e.user))}</b>`, t = `<b>${esc(e.title ?? "")}</b>`;
  return { done: () => ["check", `${who} finished ${e.name ? `${esc(e.name)} in ` : ""}${t}`, `${show(e.n)} ${unitFor(e.n, e.unit)}${e.streak > 1 ? `, ${e.streak} days in a row` : ""}`], level: () => ["star", `${who} reached level ${e.n}`, `${level(state.me.id === e.user ? state.me.xp : person(e.user)?.xp ?? 0).tier}`],
    in: () => ["users", `${who} joined ${t}`, ""], bet: () => ["swords", `${who} ${e.tie ? "tied for" : "won"} a bet in ${t}`, e.n ? `${many(e.n, "token")} in the pot` : ""], week: () => ["trophy", `${who} won the week in ${t}`, ""], lost: () => ["sad", `${who} lost a ${e.n}-day flame in ${t}`, ""],
    goal: () => ["layers", `You all reached ${t}`, `${show(e.n)} ${unitFor(e.n, e.unit)} together${e.xp ? `, +${e.xp} XP` : ""}`], medal: () => ["medal", e.month.length === 4 ? `${who} didn't miss a single day in ${e.month}` : `${who} got the medal for ${monthName(e.month)}`, t],
    late: () => ["swap", `Your change to ${t} ran out of time`, `No answer from ${e.names.map(esc).join(", ")}${e.more ? ` and ${e.more} more` : ""}. It stays as it is.`] }[e.kind]?.();
}
function newsRow(e, i) {
  const [pic, words, more] = newsLine(e) ?? [], who = person(e.user), me = e.user === state.me.id || e.kind === "goal" || e.kind === "late", mine_ = e.claps.find((c) => c.user === state.me.id)?.x, sums = CLAPS.map((x) => [x, e.claps.filter((c) => c.x === x)]).filter(([, l]) => l.length);
  if (!words || !who) return "";
  return `<div class="newsrow ${e.id > feed.seen && !(e.user === state.me.id && !["goal", "late"].includes(e.kind)) ? "fresh" : ""}"><span class="newsface">${avatar(who, "small", false)}<i>${glyph(pic)}</i></span><div class="grow"><p>${words}</p><p class="soft small">${[more, agoText(e.at)].filter(Boolean).join(" · ")}</p>
    ${sums.length ? `<p class="claps">${sums.map(([x, l]) => `<span class="chip" title="${l.map((c) => esc(nameOf(c.user))).join(", ")}">${x}${l.length > 1 ? l.length : ""}</span>`).join("")}</p>` : ""}</div>
    ${me ? "" : `<button type="button" class="icon clapbtn ${mine_ ? "on" : ""}" data-do="clap-open" data-id="${e.id}" data-key="cl-${e.id}" aria-label="React" aria-expanded="false">${mine_ ?? icon.smile}</button>`}</div>`;
}
function bell(b) {
  const list = asksNow(), again = !!$("[data-bell]", sheet), top = sheet.scrollTop; if (!again) { bellTab = list.length ? "asks" : "news"; feed = null; }
  if (b?.dataset.v) bellTab = b.dataset.v;
  openSheet(`<div class="stack" data-bell>${heading("Notifications")}${segment("bell", bellTab, [["asks", `Requests${list.length ? ` (${list.length})` : ""}`], ["news", "Activity"]])}
    ${bellTab === "asks" ? list.map((x) => x.html()).join("") || `<div class="nothing">${icon.bell}<p><b>Nothing waiting for you</b></p><p class="soft small">Friend requests, invitations and votes show up here.</p></div>`
      : !feed ? `<p class="soft center">Loading…</p>` : feed.list.length ? `<div class="newslist">${feed.list.map(newsRow).join("")}</div><p class="soft small center">Only friends see this, and only from challenges you're both in.</p>` : `<div class="nothing">${icon.friends}<p><b>Quiet so far</b></p><p class="soft small">When friends finish, win or lose a flame in a challenge you share, it shows up here.</p></div>`}</div>`);
  if (again) sheet.scrollTop = top;
  if (bellTab === "news" && !feed) attempt(null, async () => { feed = await api("news"); state.news = 0; render(); if (here?.do === "bell" && bellTab === "news" && sheet.open) bell(); });
}
const settledAsk = () => { if (here?.do === "bell") bell(); else sheet.close(); };

// ---- Last week in one card, to look at and to share ----
function recapData() {
  const me = state.me.id, now = board.today[me] ?? state.today, from = addDays(monday(now), -7), list = Array.from({ length: 7 }, (_, i) => addDays(from, i)), xp = (d) => board.xpDays.filter((r) => r.user === me && r.day === d).reduce((n, r) => n + r.points, 0);
  const rows = board.days.filter((r) => r.user === me && r.day >= from && r.day <= list[6]), total = list.reduce((n, d) => n + xp(d), 0), before = Array.from({ length: 7 }, (_, i) => xp(addDays(from, i - 7))).reduce((n, x) => n + x, 0), by = new Map();
  for (const r of rows) { const o = by.get(r.challenge) ?? { amount: 0, finishes: 0 }; o.amount += r.amount; o.finishes += r.finishes; by.set(r.challenge, o); }
  const top = [...by].map(([id, o]) => ({ ...o, c: board.challenges.find((c) => c.id === id) })).filter((o) => o.c && o.amount).sort((a, b) => b.finishes - a.finishes || b.amount - a.amount).slice(0, 4).map((o) => [o.c.title, o.c.random ? many(o.finishes, "quest") : `${show(o.amount)} ${unitFor(o.amount, o.c.unit)}`]);
  return { from, name: state.me.name, title: weekName(1) === "Last week" ? `${datePart(from, { day: "numeric", month: "short" })} to ${datePart(list[6], { day: "numeric", month: "short" })}` : weekName(1), xp: total, before, done: rows.reduce((n, r) => n + r.finishes, 0), active: new Set(rows.filter((r) => r.amount > 0).map((r) => r.day)).size, streak: state.me.streak, bars: list.map((d) => [dayName(d)[0], xp(d)]), top };
}
const recapFrom = () => addDays(monday(state.today), -7);
const hasRecap = () => !!board && board.from <= recapFrom() && board.days.some((r) => r.user === state.me.id && r.day >= recapFrom() && r.day < monday(state.today) && r.amount > 0);
const recapCard = () => (days(monday(state.today), state.today) < 2 && store.get("recap") !== recapFrom() && hasRecap() ? `<div class="card"><div class="row"><span class="mark" aria-hidden="true">${glyph("calendar")}</span><div class="grow"><h2>Your last week</h2><p class="soft">See how it went.</p></div><button class="icon" data-do="recap-off" data-key="recap-off" aria-label="Hide it">${icon.close}</button></div><button class="main wide" data-do="recap" data-key="recap">Open</button></div>` : "");
function recapSheet() {
  if (!hasRecap()) return openSheet(`<div class="stack">${heading("Last week")}<p class="soft">You didn't log anything last week, so there's nothing to show. This one is still yours.</p><button class="plain" data-do="close">OK</button></div>`);
  const r = recapData(), more = Math.round(r.xp - r.before); store.set("recap", r.from); lastHtml = "";
  openSheet(`<div class="stack">${heading("Last week")}<canvas class="recap" width="1080" height="1350" role="img" aria-label="${esc(`${r.title}: ${show(r.xp)} XP, ${r.done} goals finished, ${r.active} of 7 days active`)}"></canvas>
    <p class="soft center">${!r.before ? "Your first full week. Keep going." : more > 0 ? `${show(more)} XP more than the week before.` : more < 0 ? `${show(-more)} XP less than the week before.` : "Exactly as much XP as the week before."}</p>
    <button class="main wide" data-send>${navigator.canShare ? "Share" : "Save the picture"}</button></div>`);
  const canvas = $("canvas", sheet), css = getComputedStyle(document.documentElement).getPropertyValue("--brand").trim();
  document.fonts.ready.then(() => drawRecap(canvas, r, css || "#37d67a"));
  $("[data-send]", sheet).onclick = (e) => attempt(e.currentTarget, async () => {
    const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png")), file = new File([blob], "my-week.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch((err) => { if (err.name !== "AbortError") throw new Error("Sharing didn't work. Take a screenshot instead."); });
    const a = Object.assign(document.createElement("a"), { href: canvas.toDataURL("image/png"), download: "my-week.png" }); a.click(); toast("Picture saved");
  });
}

// ---- The calendar: a month at a glance, one color for each challenge ----
const cals = new Map(), calAt = new Map(); // what was fetched, and which month and day each person's calendar shows
const calView = (id) => calAt.get(id) ?? { month: state.today.slice(0, 7), day: "" };
const monthBy = (m, n) => { const [y, k] = m.split("-").map(Number); return new Date(Date.UTC(y, k - 1 + n, 15)).toISOString().slice(0, 7); };
const shade = (cal, id) => cal.all.map((c) => c.id).sort((a, b) => a - b).indexOf(id) % 8;
async function loadCal(id) { const { month } = calView(id), got = await api("calendar", { id, month }); cals.set(`${id}:${month}`, got); return got; }
const redrawCal = (id) => { const box = $(`[data-cal="${id}"]`, sheet.open ? sheet : app); if (box) box.outerHTML = calCard(person(id)); if (!sheet.open) lastHtml = ""; };
const stepCal = (id, more) => { const was = calView(id); calAt.set(id, { ...was, ...more }); redrawCal(id); if (!cals.has(`${id}:${calView(id).month}`)) loadCal(id).then(() => redrawCal(id)).catch((e) => toast(e.message)); };
function calCard(p) {
  const mine = p.id === state.me.id, { month, day } = calView(p.id), cal = cals.get(`${p.id}:${month}`);
  if (mine && state.me.cal === "off") return `<button class="plain wide icontext" data-cal="${p.id}" data-do="cal-on" data-key="cal-on">${glyph("calendar")}Show my calendar</button>`;
  if (cal?.off) return `<div hidden data-cal="${p.id}"></div>`;
  const hide = cal?.hide ?? [], list = (cal?.days ?? []).filter((d) => !hide.includes(d.challenge)), first = `${month}-01`, lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7, n = new Date(Date.UTC(...month.split("-").map(Number), 0)).getUTCDate(), shown = new Set(list.map((d) => d.challenge)), on = list.filter((d) => d.day === day);
  const cell = (i) => { const d = `${month}-${String(i + 1).padStart(2, "0")}`, here_ = list.filter((x) => x.day === d); return `<button type="button" data-do="cal-day" data-id="${p.id}" data-v="${d}" data-key="cal-${p.id}-${d}" class="${d === state.today ? "now" : ""}" aria-pressed="${d === day}" ${d > state.today ? "disabled" : ""} aria-label="${datePart(d, { day: "numeric", month: "long" })}: ${here_.filter((x) => x.done).length} finished"><b>${i + 1}</b><span class="caldots">${here_.slice(0, 6).map((x) => `<i class="s${shade(cal, x.challenge)} ${x.done ? "" : "part"}"></i>`).join("")}</span></button>`; };
  return `<div class="card calcard" data-cal="${p.id}"><div class="row"><h2 class="grow">Calendar${tip(mine ? "A filled dot is a finished goal, a hollow one is a start. Friends only see challenges they're in too." : "Only challenges you're both in.")}</h2>${mine ? `<button type="button" class="link" data-do="cal-set" data-key="cal-set">What shows</button>` : ""}</div>
    <div class="stepper"><button type="button" class="icon" data-do="cal-step" data-id="${p.id}" data-by="-1" data-key="calb-${p.id}" aria-label="Earlier" ${month <= "2024-01" ? "disabled" : ""}>${icon.back}</button><b aria-live="polite">${monthName(month)}</b><button type="button" class="icon" data-do="cal-step" data-id="${p.id}" data-by="1" data-key="caln-${p.id}" aria-label="Later" ${month >= state.today.slice(0, 7) ? "disabled" : ""}>${icon.next}</button></div>
    <div class="calgrid">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<span>${d[0]}</span>`).join("")}${"<span></span>".repeat(lead)}${Array.from({ length: n }, (_, i) => cell(i)).join("")}</div>
    ${!cal ? `<p class="soft small">Loading…</p>` : day ? `<div class="note callist"><b>${datePart(day, { weekday: "long", day: "numeric", month: "long" })}</b>${on.map((d) => { const c = cal.all.find((x) => x.id === d.challenge); return `<div class="row"><i class="s${shade(cal, d.challenge)} ${d.done ? "" : "part"}"></i><span class="grow">${esc(d.name ? `${c.title}: ${d.name}` : c.title)}${d.bonus ? ` <span class="soft small">+ bonus</span>` : ""}</span><b class="num">${show(d.amount)} <span class="soft small">of ${show(d.goal)} ${unitFor(d.goal, d.unit)}</span></b></div>`; }).join("") || `<p class="soft small">Nothing logged that day.</p>`}</div>`
      : shown.size ? `<div class="legend callegend">${cal.all.filter((c) => shown.has(c.id)).map((c) => `<span><i class="s${shade(cal, c.id)}"></i>${esc(c.title)}</span>`).join("")}</div>` : `<p class="soft small">Nothing logged ${month === state.today.slice(0, 7) ? "this month yet" : "that month"}.</p>`}</div>`;
}
function calSet() {
  const cal = cals.get(`${state.me.id}:${calView(state.me.id).month}`); if (!cal) return;
  openSheet(`<form data-calset>${heading("What shows")}<p class="soft">Pick what's in your calendar. Friends never see more than this.</p><div class="setbox">
    ${[...cal.all].map((c) => `<label class="setrow switch"><i class="calkey s${shade(cal, c.id)}"></i><span class="grow"><b>${esc(c.title)}</b></span><input type="checkbox" role="switch" name="c${c.id}" ${cal.hide.includes(c.id) ? "" : "checked"}></label>`).join("") || `<p class="setnote">Nothing logged yet.</p>`}</div>
    <button type="button" class="plain wide" data-hide>Hide the calendar</button><p class="soft small center">Hidden, it's gone from your profile for friends too.</p></form>`);
  const f = $("form", sheet), put = async (body) => { await api("calendar/set", body); state.me.cal = body.off ? "off" : body.hide.length ? `,${body.hide.join(",")},` : ""; cals.clear(); await loadCal(state.me.id); lastHtml = ""; render(); };
  f.onsubmit = (e) => e.preventDefault();
  f.onchange = () => attempt(null, async () => { await put({ hide: $$("input", f).filter((x) => !x.checked).map((x) => Number(x.name.slice(1))) }); toast("Saved"); });
  $("[data-hide]", f).onclick = (e) => attempt(e.currentTarget, async () => { await put({ off: true }); sheet.close(); toast("Calendar hidden"); });
}

// ---- Shared goals: one big number that everyone fills together ----
const crew = (c) => [...c.people].sort((a, b) => a.id - b.id).map((p, i) => ({ ...p, i: i % 8 })), pctOf = (c, n) => Math.min(100, (n / c.base) * 100);
const daysLeft = (c) => days(state.today > c.day ? state.today : c.day, c.ends) + 1;
function goalBar(c) {
  const list = crew(c), gone = tidy(c.total - list.reduce((n, p) => n + p.sum, 0)), pct = Math.floor(pctOf(c, c.total)), all = Math.max(c.base, c.total);
  return `<div class="goalnum"><span class="num">${show(tidy(c.total))}</span><span class="soft">of ${show(c.base)} ${unitFor(c.base, c.unit)}</span></div>
    <div class="goalbar" role="img" aria-label="${pct}% done">${list.filter((p) => p.sum > 0).map((p) => `<i class="s${p.i}" style="width:${(p.sum / all) * 100}%"></i>`).join("")}${gone > 0 ? `<i class="sx" style="width:${(gone / all) * 100}%"></i>` : ""}</div>
    <p class="row between small soft"><span>${pct}%</span><span>${c.won ? "Reached" : daysLeft(c) === 1 ? "Last day" : `${many(daysLeft(c), "day")} left`}</span></p>`;
}
const goalPace = (c) => { const left = c.base - c.total, n = c.people.length * daysLeft(c); return left > 0 ? tidy(left / n) : 0; };
const goalCrew = (c) => `<div class="goalcrew">${crew(c).sort((a, b) => b.sum - a.sum).map((p) => `<div class="row"><i class="s${p.i}"></i>${avatar(person(p.id), "small")}<span class="grow">${esc(nameOf(p.id))}</span><span class="small soft">${p.amount ? `+${show(p.amount)} today` : ""}</span><b class="num">${show(tidy(p.sum))}</b></div>`).join("")}</div>`;
function goalCard(c, top) {
  const me = mineIn(c), need = goalPace(c), alone = c.people.length === 1, share = isWhole(c.unit, c.base) ? Math.ceil(need) : need;
  return `<article class="card quest together" data-card="${c.id}" ${accent(c)}>${top}${goalBar(c)}
    ${c.won ? `<div class="note center"><b>${glyph("trophy")} You did it${alone ? "" : " together"}</b><p class="soft small">${datePart(c.won, { weekday: "long", day: "numeric", month: "long" })}. You can keep adding until the last day.</p></div>` : `<p class="soft small">About ${show(share)} ${unitFor(share, c.unit)} a day ${alone ? "" : "each "}gets you there.${me.amount ? ` You did ${show(me.amount)} today.` : ""}</p>`}
    <div class="act one ${canTime(c) ? "timed" : ""}"><button class="${me.done ? "plain" : "main"}" data-do="log" data-id="${c.id}" data-key="log-${c.id}">${me.amount ? "Add more today" : logText(c.unit)}</button>${timerButton(c)}</div>
    ${c.queued ? queuedChip : ""}${alone ? (may(c, "invite") ? `<p class="soft small">It's more fun together.</p><button class="plain wide" data-do="ask" data-id="${c.id}" data-key="ask-${c.id}">Invite people</button>` : "") : goalCrew(c)}${roomLine(c)}${c.asked.length ? `<p class="soft small">Waiting for ${listNames(c.asked)} to answer</p>` : ""}${c.edit && !needsMe(c) && waiting(c).length ? `<p class="soft small">A change is waiting for ${listNames(waiting(c))}</p>` : ""}</article>`;
}
const queuedChip = `<p class="signs"><span class="chip">${icon.cloud}Waiting for internet</span></p>`;
const roomLine = (c) => (c.room ? `<button type="button" class="plain wide icontext roomline" data-do="room" data-id="${c.id}" data-key="room-${c.id}">${icon.chat}${many(c.room, "new message")}</button>` : "");
// Making one, or changing one that runs.
function sharedForm(c = {}, edit = false) {
  const from = edit && state.today > c.day ? state.today : c.day, n = c.ends ? days(edit ? from : c.day, c.ends) + 1 : 30, free = !edit || othersIn(c).length === 0 || (may(c, "edit") && may(c, "look") && permsOf(c).vote === "now");
  const pick = [7, 14, 30, 60, 90], known = !edit && pick.includes(n);
  openSheet(`<form data-form="${edit ? "shared-edit" : "shared"}" ${edit ? `data-from="${from}"` : ""}>${unitList()}${edit ? `<input type="hidden" name="id" value="${c.id}">` : ""}${heading(edit ? (free ? "Change shared goal" : "Suggest a change") : "Shared goal")}
    ${edit ? "" : `<p class="soft">One big number that you fill together. Everyone who does at least a small part gets XP when you reach it.</p>`}
    <label class="field"><span>Name</span><input name="title" maxlength="40" required placeholder="Run to the sea" value="${esc(c.title ?? "")}" autocomplete="off"></label>
    ${edit ? box("target", `Goal for everyone together (${c.unit})`, tidy(c.base), `required ${c.won ? "readonly" : ""}`) : `<div class="pair">${box("target", "Goal for everyone together", c.base ? tidy(c.base) : "", `required placeholder="500"`)}${unitField(c.unit ?? "km")}</div>${ownUnit(c.unit ?? "km").replace(`data-show="!random"`, "")}`}
    ${edit ? "" : radios("goalDays", "How long?", [...pick.map((x) => [String(x), `${x} days`]), ["own", "Until a date"]], known ? String(n) : "own")}
    <label class="field" ${edit ? "" : `data-show="goalDays=own"`}>Last day<input type="date" name="lastDate" min="${addDays(from ?? state.today, 1)}" max="${addDays(c.day && edit ? c.day : state.today, 365)}" value="${edit ? c.ends : addDays(state.today, (known ? 30 : Math.max(2, n)) - 1)}" required></label>
    ${edit ? "" : `<p class="note small" data-each></p>`}
    <label class="field">What's at stake (optional)<input name="stake" maxlength="60" value="${esc(c.stake ?? "")}" placeholder="Pizza for everyone" autocomplete="off"></label>
    <div class="advanced">${lookFold(c)}</div>
    ${edit ? saveBar(free ? "Save" : "Send") : `${state.friends.length ? guestList(state.friends, "Who do you want to ask?") : `<p class="note soft">No friends added yet. You can invite them later.</p>`}<div class="savebar on">${cancel}<button class="main" data-go></button></div>`}</form>`, c.color);
  const f = $("form", sheet);
  for (const s of $$(".tinted", f)) s.dataset.color = c.color || "green";
  if (edit) return guard(f);
  wireGuests(f, (x) => (x ? `Add and invite ${x}` : "Add shared goal"));
  const draw = () => {
    const d = new FormData(f), own = d.get("unit") === "custom", oneDate = d.get("goalDays") === "own";
    for (const el of $$("[data-show]", f)) { const [k, v] = el.dataset.show.split("="); el.hidden = d.get(k) !== v && !el.closest(".advanced"); }
    f.elements.ownUnit.disabled = !own; f.elements.lastDate.disabled = !oneDate;
    const total = number(d.get("target")), span = goalLength(f), heads = chosen(f).length + 1, unit = (own ? d.get("ownUnit") : d.get("unit")) || "", each = total && span > 0 ? shareOf({ target: total, unit, day: state.today, ends: addDays(state.today, span - 1), members: ",".concat(chosen(f).join(","), ",") }) : 0;
    $("[data-each]", f).textContent = each ? `${heads > 1 ? `With ${heads} of you that's` : "That's"} about ${show(each)} ${unitFor(each, unit)} a day${heads > 1 ? " each" : ""}. ${sharedXp({ day: state.today, ends: addDays(state.today, span - 1) })} XP for everyone when you reach it${heads > 1 ? "" : ", once at least one friend is in"}.` : "Type a goal to see what it takes.";
    for (const s of $$(".tinted", f)) s.dataset.color = d.get("color") || "green";
  };
  f.addEventListener("input", draw); f.addEventListener("change", draw); draw();
  const was = JSON.stringify([...new FormData(f)]); dirty = () => f.isConnected && JSON.stringify([...new FormData(f)]) !== was;
}
const goalLength = (f) => { const v = f.elements.goalDays?.value; return v && v !== "own" ? Number(v) : days(f.dataset.from || state.today, f.elements.lastDate.value) + 1; };

// ---- The chat of a challenge. Only friends read each other here, so each message is locked once for every friend in it ----
const rooms = new Map();
function room(c) {
  const mine = chatKey(), friends = othersIn(c).filter((p) => isFriend(p.id)).map((p) => person(p.id)), ready = friends.filter((f) => f.pub), others = othersIn(c).length - friends.length;
  if (!ready.length) return openSheet(`<div class="stack">${heading("Chat")}<p class="soft">${friends.length ? `${listNames(friends.map((f) => f.id))} ${friends.length > 1 ? "haven't" : "hasn't"} turned on private chats yet.` : "Chats are only for friends, and none of yours are in this challenge yet."}</p><button class="plain" data-do="close">OK</button></div>`, tint(c));
  if (!mine) return unlockSheet(() => view({ dataset: { do: "room", id: String(c.id) } }));
  if (!rooms.has(c.id)) rooms.set(c.id, { list: [], last: 0, draft: "" });
  const t = rooms.get(c.id), off = c.pref?.chat === false; let busy = false, loaded = t.last > 0, drawn = "", open_ = 0;
  openSheet(`<div class="chat"><div class="row">${backButton()}<div class="grow"><h2>${esc(c.title)}</h2><p class="lock">${icon.lock}<span>Only ${listNames(ready.map((f) => f.id))} can read you</span></p></div><button type="button" class="icon" data-mute aria-pressed="${off}" aria-label="${off ? "Turn notifications on" : "Mute this chat"}">${off ? icon.bellOff : icon.bell}</button><button class="icon" data-do="close" aria-label="Close">${icon.close}</button></div>
    <div class="log" role="log" aria-live="polite"></div>
    <div class="under">${others ? `<p class="soft small center">${others === 1 ? "1 person" : `${others} people`} here ${others === 1 ? "isn't" : "aren't"} your friend, so you don't see each other's messages.</p>` : ""}<form><textarea name="text" rows="1" maxlength="500" required placeholder="Message" aria-label="Message" enterkeyhint="send"></textarea><button class="main" aria-label="Send">${icon.send}</button></form></div></div>`, tint(c));
  const log = $(".log", sheet), form = $("form", sheet), field = form.elements.text, date = (m) => new Date(m.at).toDateString();
  const draw = () => {
    let html = "";
    t.list.forEach((m, i) => {
      const before = t.list[i - 1], me = m.user === state.me.id, same = before && before.user === m.user && date(before) === date(m) && m.at - before.at < 3e5;
      if (!before || date(before) !== date(m)) html += `<p class="soft small center">${date(m) === new Date().toDateString() ? "Today" : new Date(m.at).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short" })}</p>`;
      html += `${me || same ? "" : `<p class="from small soft">${avatar(person(m.user) ?? { id: m.user, char: readyMade[0] }, "tinyav", false)}${esc(nameOf(m.user))}</p>`}<div class="msg ${me ? "mine" : ""} ${m.text === null ? "shut" : onlyEmoji(m.text) ? "big" : ""} ${same ? "cont" : ""}" ${me ? `data-own="${m.id}" tabindex="0" role="button" aria-label="Your message. Tap for more"` : ""}><span class="words">${m.text === null ? "This one can't be opened any more" : rich(m.text)}</span><time>${clockAt(m.at)}</time></div>${open_ === m.id ? `<button type="button" class="link danger small gonebtn" data-gone="${m.id}">Delete for everyone</button>` : ""}`;
    });
    if (!t.list.length) html = loaded ? `<div class="hello"><p><b>Say hi</b></p><p class="soft small">Everyone here who's your friend gets it.</p></div>` : `<p class="soft center">Loading…</p>`;
    if (html !== drawn) { const top = log.scrollTop; log.innerHTML = drawn = html; log.scrollTop = top; }
  };
  const down = () => { log.scrollTop = log.scrollHeight; }, keys = () => new Map(state.friends.map((f) => [f.id, f.pub]));
  const pull = async () => {
    if (busy || document.hidden) return; busy = true;
    try {
      const got = await api("room", { id: c.id, after: t.last }), pubs = keys(), gone = new Set(got.gone), have = new Set(t.list.map((m) => m.id));
      const texts = await Promise.all(got.messages.map((m) => unseal(mine, m.user === state.me.id ? mine.pub : pubs.get(m.user), m.user === state.me.id, m.text).catch(() => null)));
      t.list = [...t.list, ...got.messages.map((m, i) => ({ ...m, text: texts[i] })).filter((m) => !have.has(m.id))].filter((m) => !gone.has(m.id)).slice(-300);
      if (got.messages.length) t.last = got.messages.at(-1).id;
      const now = findC(c.id); if (now?.room) { now.room = 0; if (now.was) now.was.room = 0; render(); }
      if (!log.isConnected) return;
      const low = !loaded || log.scrollHeight - log.scrollTop - log.clientHeight < 80; loaded = true; draw(); if (low && got.messages.length) down();
    } finally { busy = false; }
  };
  const fresh = async () => { while (busy) await new Promise((r) => setTimeout(r, 40)); await pull(); };
  const post = async (words) => {
    const now = findC(c.id) ?? c, to = [...othersIn(now).filter((p) => isFriend(p.id)).map((p) => person(p.id)).filter((f) => f.pub), { id: state.me.id, pub: mine.pub }];
    await api("room/send", { id: c.id, to: Object.fromEntries(await Promise.all(to.map(async (p) => [p.id, { pub: p.pub, text: await seal(mine, p.pub, words) }]))) });
  };
  const grow = () => { field.style.height = "auto"; field.style.height = `${Math.min(120, field.scrollHeight + 3)}px`; };
  field.oninput = () => { t.draft = field.value; grow(); };
  field.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = (e) => { e.preventDefault(); const words = field.value; attempt(e.submitter ?? $("button", form), async () => {
    if (!words.trim()) return;
    try { await post(words.trim()); } catch (err) { if (err.status !== 409) throw err; await refresh(); await post(words.trim()); } // someone joined or has a new key
    if (field.value === words) { field.value = t.draft = ""; grow(); } await fresh(); draw(); down();
  }); };
  const more = (e) => { const own = e.target.closest("[data-own]"), b = e.target.closest("[data-gone]");
    if (b) attempt(b, async () => { const id = Number(b.dataset.gone); await api("room/delete", { id }); t.list = t.list.filter((m) => m.id !== id); draw(); });
    else if (own && !e.target.closest("a")) { const id = Number(own.dataset.own); open_ = open_ === id ? 0 : id; draw(); } };
  log.onclick = more; log.onkeydown = (e) => { if (["Enter", " "].includes(e.key) && e.target.matches("[data-own]")) { e.preventDefault(); more(e); } };
  $("[data-mute]", sheet).onclick = (e) => { const b = e.currentTarget; attempt(b, async () => { const on = b.getAttribute("aria-pressed") === "true", now = findC(c.id) ?? c, pref = { friend: true, play: true, week: true, streak: true, remind: "", ...now.pref, chat: on }; await api("challenge/notify", { id: c.id, ...pref }); for (const x of [c, now]) { x.pref = pref; if (x.was) x.was.pref = pref; } b.setAttribute("aria-pressed", !on); b.innerHTML = on ? icon.bell : icon.bellOff; toast(on ? "Notifications on" : "Muted"); }); };
  field.value = t.draft; draw(); down(); if (t.draft) grow();
  attempt(null, pull);
  const timer = setInterval(() => pull().catch(() => {}), 4000);
  onClose = () => clearInterval(timer);
}

// ---- Blocking ----
function blockedSheet() {
  openSheet(`<div class="stack">${heading("Blocked people")}<p class="soft">They can't find you, send you requests or invite you. They don't know that you blocked them.</p>
    ${state.blocked.map((p) => `<div class="row">${avatar(p, "small", false)}<b class="grow">${esc(p.name)}</b><button type="button" class="plain" data-do="unblock" data-id="${p.id}">Unblock</button></div>`).join("") || `<p class="note soft">Nobody is blocked.</p>`}</div>`);
}

// ---- Today ----
const isPinned = (id) => state.me.pins.includes(id);
// Pinned first, then the chosen order. New challenges go last.
function arranged() {
  const spot = (c) => { const i = state.me.order.indexOf(c.id); return (isPinned(c.id) ? 0 : 1e6) + (i < 0 ? 1e5 + c.id / 1e6 : i); };
  return [...state.challenges].sort((a, b) => spot(a) - spot(b));
}
const pinButton = (c) => `<button type="button" class="icon ${isPinned(c.id) ? "pinned" : ""}" data-do="pin" data-id="${c.id}" data-key="pin-${c.id}" aria-pressed="${isPinned(c.id)}" aria-label="Pin ${esc(c.title)} to the top">${icon.pin}</button>`;
let arranging = Promise.resolve();
function arrange(order, pins) {
  // Challenges that aren't on the page today keep their place in the list.
  state.me.order = [...order, ...state.me.order.filter((id) => !order.includes(id))]; state.me.pins = pins;
  const body = { order: state.me.order, pins };
  store.set("state7", JSON.stringify(state)); render();
  // One at a time, so quick changes can't be saved in the wrong order.
  arranging = arranging.then(() => api("arrange", body)).catch((e) => toast(`Not saved. ${e.message}`));
  return arranging;
}
function togglePin(id) {
  const on = !isPinned(id), pins = on ? [...state.me.pins, id] : state.me.pins.filter((x) => x !== id), order = arranged().map((c) => c.id);
  return arrange(order, pins), on;
}
// Moves a challenge with the arrow keys, for people who don't drag.
function nudge(id, by) {
  const ids = arranged().map((c) => c.id), i = ids.indexOf(id), j = i + by;
  if (j < 0 || j >= ids.length || isPinned(ids[j]) !== isPinned(id)) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  arrange(ids, state.me.pins);
  $(`[data-card="${id}"]`)?.scrollIntoView({ block: "nearest" });
}
// Dragging a card by its handle. While it's held, cards shrink to slim rows so a long way is a short drag.
// Rows only move with transforms, and the real order changes once, when the card is dropped.
let drag = null;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
function lift(d) {
  const list = $(".quests", app), rows = [...list.children], held = d.handle.closest("[data-card]"), i = rows.indexOf(held);
  const before = rows.map((r) => r.getBoundingClientRect().top), pinned = rows.map((r) => isPinned(Number(r.dataset.card)));
  document.body.classList.add("sorting"); held.classList.add("held");
  // Keep the held row where the finger picked it up, even though everything above it just got shorter.
  const middle = () => { const b = held.getBoundingClientRect(); return b.top + b.height / 2; };
  scrollBy(0, middle() - d.start);
  const gap = d.start - middle();
  if (gap > 0) list.style.marginTop = `${gap}px`;
  const tops = rows.map((r) => r.getBoundingClientRect().top);
  Object.assign(d, { list, rows, held, i, to: i, from: d.start + scrollY, step: rows.length > 1 ? tops[1] - tops[0] : 1, lo: pinned.indexOf(pinned[i]), hi: pinned.lastIndexOf(pinned[i]), up: true });
  if (!calm.matches) rows.forEach((r, n) => { if (r !== held) r.animate([{ transform: `translateY(${Math.max(-500, Math.min(500, before[n] - tops[n]))}px)` }, { transform: "none" }], { duration: 200, easing: "ease-out", composite: "add" }); });
  buzz(15);
  d.frame = requestAnimationFrame(follow);
}
function follow() {
  const d = drag;
  if (!d?.up || d.done) return;
  const min = (d.lo - d.i) * d.step, max = (d.hi - d.i) * d.step, top = $("header.top", app).offsetHeight + 50, low = innerHeight - 140;
  let by = d.y + scrollY - d.from;
  // Near the top or bottom edge the page scrolls along, faster the closer you get.
  const pull = d.y < top && by > min ? d.y - top : d.y > low && by < max ? d.y - low : 0;
  if (pull) { scrollBy(0, Math.max(-14, Math.min(14, pull / 6))); by = d.y + scrollY - d.from; }
  by = Math.max(min - 14, Math.min(max + 14, by));
  d.held.style.transform = `translate3d(0, ${by}px, 0) scale(1.03)`;
  const to = Math.max(d.lo, Math.min(d.hi, d.i + Math.round(by / d.step)));
  if (to !== d.to) {
    d.to = to; buzz(8);
    d.rows.forEach((r, n) => { if (n !== d.i) r.style.transform = n > d.i && n <= to ? `translate3d(0, ${-d.step}px, 0)` : n < d.i && n >= to ? `translate3d(0, ${d.step}px, 0)` : ""; });
  }
  d.frame = requestAnimationFrame(follow);
}
function drop(cancelled) {
  const d = drag;
  if (!d || d.done) return;
  if (!d.up) { drag = null; return; }
  d.done = true; cancelAnimationFrame(d.frame);
  if (cancelled) { d.to = d.i; for (const r of d.rows) r.style.transform = ""; }
  d.held.classList.add("landing"); d.held.style.transform = `translate3d(0, ${(d.to - d.i) * d.step}px, 0)`;
  setTimeout(() => {
    const id = Number(d.held.dataset.card), at = d.held.getBoundingClientRect().top, ids = d.rows.map((r) => Number(r.dataset.card));
    ids.splice(d.to, 0, ...ids.splice(d.i, 1));
    document.body.classList.remove("sorting"); d.held.classList.remove("held", "landing"); d.list.style.marginTop = "";
    for (const r of d.rows) r.style.transform = "";
    drag = null;
    if (d.to !== d.i) arrange(ids, state.me.pins); else render();
    const card = $(`[data-card="${id}"]`, app);
    if (card) scrollBy(0, card.getBoundingClientRect().top - Math.max($("header.top", app).offsetHeight + 12, Math.min(at, innerHeight / 3)));
    if (!calm.matches) $(".quests", app)?.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 200 });
  }, calm.matches ? 0 : 140);
}
app.addEventListener("pointerdown", (e) => {
  const handle = e.target.closest(".handle");
  if (!handle || drag || e.button) return;
  drag = { handle, id: e.pointerId, y: e.clientY, start: e.clientY };
  handle.setPointerCapture(e.pointerId);
});
app.addEventListener("pointermove", (e) => {
  if (drag?.id !== e.pointerId || drag.done) return;
  drag.y = e.clientY;
  if (!drag.up && Math.abs(drag.y - drag.start) > 4) lift(drag); // a plain tap does nothing
});
app.addEventListener("pointerup", (e) => { if (drag?.id === e.pointerId) drop(false); });
app.addEventListener("pointercancel", (e) => { if (drag?.id === e.pointerId) drop(true); });
app.addEventListener("keydown", (e) => {
  const handle = e.target.closest?.(".handle");
  if (!handle || drag || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
  e.preventDefault(); nudge(Number(handle.closest("[data-card]").dataset.card), e.key === "ArrowDown" ? 1 : -1);
});
// The dial of each challenge has its own style and color. It's only for this phone, and Appearance holds the normal one.
const dials = () => { try { return JSON.parse(store.get("dials")) || {}; } catch { return {}; } };
const dialOf = (c) => { const d = dials()[c.id]?.dial; return Object.hasOwn(DIALS, d ?? "") ? d : document.documentElement.dataset.dial; };
const tint = (c) => { const own = dials()[c.id]?.color; return COLORS.includes(own) ? own : c.color || "green"; };
const accent = (c) => `data-color="${tint(c)}"`;
const may = (c, what) => can(c, state.me.id, what);
function goalLine(c) {
  const parts = [c.shared ? "Shared goal" : c.random ? `${LEVELS[c.random][0]} surprise` : c.daily ? "Every day" : "One day only"];
  if (c.step) parts[0] = `+${show(c.step)} every ${c.step_every > 1 ? `${c.step_every} ` : ""}${c.rest_every || c.rest_days ? "workout " : ""}day${c.step_every > 1 ? "s" : ""}`;
  if (c.ends) { const total = days(c.day, c.ends) + 1; parts.push(`day ${Math.min(total, days(c.day, state.today) + 1)} of ${total}`); }
  if (!isEvent(c)) parts.push(c.owner === state.me.id ? "set by you" : `set by ${esc(nameOf(c.owner))}`);
  return parts.join(" · ");
}
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const nameToday = (c) => esc(c.exercise || c.title);
const canPrank = (c) => !!c.daily && !!playRules(c).sab && !!tokenRules(c).on;
const canTime = (c) => (timed(c.unit) ? ["timer", "Stopwatch"] : isWhole(c.unit, c.target) && !["steps", "kcal", "pages"].includes(c.unit) ? ["clicker", "Tap counter"] : null);
const timerButton = (c, cls = "") => { const t = canTime(c); return t ? `<button type="button" class="plain ${cls}" data-do="timer" data-id="${c.id}" data-key="timer-${c.id}" aria-label="${t[1]}">${glyph(t[0])}${cls ? t[1] : ""}</button>` : ""; };
function quest(c) {
  const me = mineIn(c), others = othersIn(c), over = Math.round((me.amount - me.goal) * 100) / 100, t = tokenRules(c), fog = me.hits.some((h) => h.kind === "fog") && !me.done;
  const ev = isEvent(c) && evInfo(c), top = `${ev ? evSign(c, `${show(ev.count)} in`) : ""}<div class="head">${state.challenges.length > 1 ? `<button type="button" class="icon handle" data-key="move-${c.id}" aria-label="Move ${esc(c.title)}. Drag, or use the arrow keys">${icon.grip}</button>` : ""}<span class="mark" aria-hidden="true">${face(c)}</span>
    <div class="grow"><h2>${nameToday(c)}</h2><p class="soft small">${c.exercise ? `${esc(c.title)} · ` : ""}${goalLine(c)}</p></div>${pinButton(c)}<button class="icon" data-do="details" data-id="${c.id}" data-key="det-${c.id}" aria-label="Details of ${esc(c.title)}">${icon.dots}</button></div>`;
  const wallet = c.daily && t.on ? `<button class="chip wallet" data-do="shop" data-id="${c.id}" data-key="shop-${c.id}" aria-label="${me.tokens} tokens. Open the shop">${coin}${me.tokens}</button>` : "";
  const fire = c.daily ? `<button type="button" class="flamebtn" data-do="flame" data-id="${c.id}" data-key="flame-${c.id}" aria-label="${me.streak}-day streak. Change this flame">${flame(me.streak, me.flame, 46)}<span class="num">${me.streak}</span></button>` : "";
  if (c.shared) return goalCard(c, top);
  let body;
  if (me.rest || (me.skip && !me.amount)) {
    const next = Array.from({ length: 70 }, (_, i) => addDays(state.today, i + 1)).find((d) => !isRest(asRule(c), d)), off = pauseOn(c, state.today);
    body = `<div class="restface">${wallet}${icon.moon}<p class="num" style="font-size:2rem">${off ? (me.away ? "You're on a break" : "On a break") : me.rest ? "Rest day" : "Day skipped"}</p><p class="soft">Your streak is safe.${me.away && othersIn(c).length ? " The others keep going." : ""}${next && (!c.ends || next <= c.ends) ? ` ${off ? "Back" : "Next up"}: ${c.random ? "a new surprise" : `${show(goalOn(asRule(c), next))} ${c.unit}`} on ${days(state.today, next) < 7 ? dayName(next) : datePart(next, { day: "numeric", month: "long" })}.` : ""}</p><div class="tiny">${fire}</div></div>
      ${me.away ? `<button class="plain wide" data-do="break-end" data-who="me" data-id="${c.id}" data-key="back-${c.id}">I'm back, end my break</button>` : me.rest ? "" : `<button class="plain wide" data-do="log" data-id="${c.id}" data-key="log-${c.id}">Log some anyway</button>`}`;
  } else {
    const signs = [me.light && `${glyph("feather")}Lighter day`, me.guard && `${glyph("umbrella")}Umbrella ready`, ...me.hits.map((h) => `${glyph(SABOTAGE[h.kind].icon)}${SABOTAGE[h.kind].name} from ${esc(nameOf(h.by))}`)].filter(Boolean);
    const debt = me.owed ?? [], all = Math.round((me.goal + debt.reduce((n, o) => n + o.amount, 0)) * 100) / 100;
    body = `<div class="facebox">${wallet}<div class="dialface ${fog ? "fogged" : ""} ${me.done ? "full" : ""}" data-dial="${dialOf(c)}">${gauge(c.id, (me.amount / me.goal) * 100, dialOf(c))}
      <div class="mid" role="img" aria-label="${show(me.amount)} of ${show(me.goal)} ${unitFor(me.goal, c.unit)}"><span class="num" style="${show(me.amount).length > 5 ? "font-size:3rem" : ""}">${show(me.amount)}</span><span class="${me.done ? "donebadge" : "soft"}">${me.done ? `${icon.check}${over > 0 ? `${show(over)} over goal` : "Goal reached"}` : `of ${show(me.goal)} ${unitFor(me.goal, c.unit)}`}</span></div>
      <div class="foot">${fire}</div></div></div>
      ${c.queued ? queuedChip : ""}${signs.length ? `<p class="signs">${signs.map((x) => `<span class="chip">${x}</span>`).join("")}</p>` : ""}
      <div class="act ${me.done ? "one" : ""} ${canTime(c) && me.amount < mostIn(c) ? "timed" : ""}"><button class="${me.done ? "plain" : "main"}" data-do="log" data-id="${c.id}" data-key="log-${c.id}">${me.done ? (me.amount >= mostIn(c) ? "Change it" : "Change or add more") : logText(c.unit)}</button>
      ${me.done ? "" : `<button class="plain" data-do="finish" data-id="${c.id}" data-key="fin-${c.id}">All done</button>`}${me.amount >= mostIn(c) ? "" : timerButton(c)}</div>
      ${debt.length ? `<div class="note"><p><b>${debt.length === 1 ? `You still owe ${dayName(debt[0].day)}` : `You still owe ${debt.length} days`}.</b> ${debt.map((o) => `${debt.length > 1 ? `${dayName(o.day)}: ` : ""}${show(o.amount)} ${c.unit}, ${o.left ? `${many(o.left, "workout day")} left after today` : "last chance today"}`).join(". ")}.</p>
        <p class="soft small">Go over today's goal and the extra pays it off, oldest day first.</p>${me.amount < all ? `<button class="plain wide" data-do="finish" data-amount="${all}" data-id="${c.id}" data-key="all-${c.id}">Did ${show(all)}, all caught up</button>` : ""}</div>` : ""}`;
  }
  const bonus = bonusOn(asRule(c), state.today), extra = bonus && !me.rest ? `<div class="bonus ${me.bonus ? "got" : ""}"><span class="mark" aria-hidden="true">${glyph(bonus.icon)}</span><div class="grow"><b>Bonus: ${esc(bonus.name)}, ${many2(bonus.goal, bonus.unit)}</b><p class="soft small">${me.bonus ? "Done for today" : `Optional. +${XP.bonus} XP${t.on && t.gift ? ` and ${many(t.gift, "token")}` : ""}`}</p></div>
    <button class="plain" data-do="bonus" data-id="${c.id}" data-key="bonus-${c.id}" aria-pressed="${!!me.bonus}">${me.bonus ? "Undo" : "Done"}</button></div>` : "";
  const canSave = t.on && t.items.includes("rescue"), rescue = me.rescue ? `<div class="note"><p><b>Your ${me.rescue.streak}-day flame went out.</b> ${!canSave ? `You missed ${dayName(me.rescue.day)}.` : me.tokens >= priceOf(c, "rescue") ? "You can still bring it back today." : `A rescue costs ${priceOf(c, "rescue")} tokens and you have ${me.tokens}.`}</p>
    ${canSave && me.tokens >= priceOf(c, "rescue") ? `<button class="main wide" data-do="buy" data-kind="rescue" data-id="${c.id}">Rescue it for ${priceOf(c, "rescue")} tokens</button>` : ""}</div>` : "";
  const boast = me.done ? toBrag(c)[0]?.p.id : 0;
  const rivals = others.length ? `<div class="rivals">${[...others].sort((a, b) => b.amount / b.goal - a.amount / a.goal).map((p) => {
    const who = person(p.id), off = p.rest || (p.skip && !p.amount);
    return `<div class="rival">${avatar(who, "small")}<div class="grow"><div class="who"><span>${esc(who.name)}</span><span>${p.away ? `On a break until ${dayShort(p.away)}` : off ? "Resting" : p.done ? `${show(p.amount)} ✓` : `${show(p.amount)} / ${show(p.goal)}`}</span></div>
      <div class="bar"><i style="width:${Math.min(100, (p.amount / p.goal) * 100)}%"></i></div></div>
      ${canPrank(c) && !p.done && !off ? `<button class="icon imp" data-do="prank" data-id="${c.id}" data-who="${p.id}" data-key="prank-${c.id}-${p.id}" aria-label="Sabotage ${esc(who.name)}">${glyph("bomb")}</button>` : ""}
      ${p.id === boast ? `<button class="plain" data-do="brag" data-id="${c.id}" data-who="${p.id}" data-key="brag-${c.id}-${p.id}">Brag</button>` : c.daily ? `<span class="tiny" role="img" aria-label="${p.streak}-day streak">${flame(p.streak, p.flame, 26)}${p.streak}</span>` : ""}</div>`;
  }).join("")}</div>` : may(c, "invite") ? `<button class="plain wide" data-do="ask" data-id="${c.id}" data-key="ask-${c.id}">Invite people</button>` : "";
  return `<article class="card quest ${ev ? "event" : ""}" data-card="${c.id}" ${accent(c)}>${top}${body}${ev ? `${evMonths(c)}<button type="button" class="plain wide icontext" data-do="event-ranks" data-id="${c.id}" data-key="evr-${c.id}">${glyph("trophy")}Ranking</button><p class="soft small">${evPeople(ev)}</p>` : ""}${extra}${rescue}${betsOn(c)}${c.h2h && others.length ? tug(c) : ""}${rivals}${roomLine(c)}${c.asked.length ? `<p class="soft small">Waiting for ${listNames(c.asked)} to answer</p>` : ""}${c.edit && !needsMe(c) && waiting(c).length ? `<p class="soft small">${c.edit.by === state.me.id ? "Your" : `${esc(nameOf(c.edit.by))}'s`} change is waiting for ${listNames(waiting(c))}</p>` : ""}${wishes(c).filter((w) => !canSay(c, w)).map((w) => `<p class="soft small">${w.by === state.me.id ? "You" : esc(nameOf(w.by))} asked for ${w.own ? "time off" : "a break"}. ${wishLeft(c, w)}</p>`).join("")}</article>`;
}
// ---- Bets: whoever does the most today takes everything that was put in ----
const betLeft = (b) => b.until - Date.now();
const openBets = (c) => (c.rest ? [] : c.bets).filter((b) => b.status === "open" && b.day === state.today && b.asked.includes(state.me.id) && !b.in.includes(state.me.id) && !b.out.includes(state.me.id) && betLeft(b) > 0);
const untilText = (b) => { const d = new Date(b.until); return d.getHours() + d.getMinutes() === 0 ? "midnight" : clockAt(b.until); };
const dayShort = (d) => (d === state.today ? "today" : days(state.today, d) < 7 ? dayName(d) : datePart(d, { day: "numeric", month: "short" }));
const canBet = (c) => !!c.daily && !!playRules(c).bets && !c.rest && othersIn(c).some((p) => !p.rest) && !c.bets.some((b) => b.by === state.me.id && b.day === state.today && b.status === "open");
const race = (c, ids) => ids.map((id) => c.people.find((p) => p.id === id)).filter(Boolean).sort((a, b) => b.amount - a.amount);
function betCard(c, b) {
  const who = person(b.by), me = mineIn(c), poor = tokenRules(c).on && me.tokens < b.stake;
  return `<div class="card" ${accent(c)}><div class="row">${who ? avatar(who) : `<span class="mark" aria-hidden="true">${glyph("swords")}</span>`}<div class="grow"><h2>${esc(nameOf(b.by))} started a bet</h2><p class="soft">Most ${esc(c.unit)} in ${esc(c.title)} today wins</p></div></div>
    ${b.stake ? `<div class="pot">${coin}<span class="num">${b.stake}</span><span class="soft small">to join, winner takes it all.<br>You have ${me.tokens}.</span></div>` : `<p class="soft">No tokens, just bragging rights.</p>`}
    <p class="note small">In so far: ${race(c, b.in).map((p) => `${esc(nameOf(p.id))} with ${show(p.amount)}`).join(", ")}. You have ${show(me.amount)}. Join until ${untilText(b)}.</p>
    <div class="pair"><button class="plain" data-do="bet-no" data-id="${b.id}" data-key="bno-${b.id}">Not today</button><button class="main" data-do="bet-yes" data-id="${b.id}" data-key="byes-${b.id}" ${poor ? "disabled" : ""}>I'm in</button></div></div>`;
}
function betsOn(c) {
  const me = state.me.id, now = c.bets.filter((b) => b.status === "open" && b.day === state.today && b.in.includes(me)), over = c.bets.filter((b) => b.status !== "open" && b.in.includes(me));
  const live = now.map((b) => {
    const rows = race(c, b.in), pot = b.stake * b.in.length, top = rows[0], mine = rows.find((p) => p.id === me), max = Math.max(1, top.amount), late = betLeft(b) <= 0, wait = b.asked.filter((id) => !b.in.includes(id) && !b.out.includes(id));
    if (rows.length < 2) return `<div class="note betbox"><b>Your bet is waiting</b><p class="soft small">${late || !wait.length ? `Nobody joined.${b.stake ? " You get your tokens back." : ""}` : `${listNames(wait)} can join until ${untilText(b)}.`}</p></div>`;
    const tie = rows.filter((p) => p.amount === top.amount).length > 1, gap = Math.round((top.amount - mine.amount) * 100) / 100;
    return `<div class="note betbox"><div class="row"><b class="grow">Today's bet</b>${b.stake ? `<span class="chip">${coin}${pot}</span>` : ""}</div>
      <div class="race">${rows.map((p) => `<div class="${p.id === me ? "me" : ""}">${avatar(person(p.id), "small", false)}<span><b>${esc(nameOf(p.id))}</b><i style="width:${(p.amount / max) * 100}%"></i></span><b class="num">${show(p.amount)}</b>${p.amount && p.amount === top.amount ? `<span class="lead">${glyph("crown")}</span>` : ""}</div>`).join("")}</div>
      <p class="soft small">${!top.amount ? "Nobody has started yet." : gap ? `You're ${show(gap)} behind ${esc(nameOf(top.id))}.` : tie ? "It's a tie, so you'd split it." : "You're in front."} Ends at midnight.${!late && wait.length ? ` ${listNames(wait)} can still join.` : ""}</p></div>`;
  });
  const ended = over.map((b) => `<p class="soft small">${b.status === "void" ? (b.in.length < 2 ? "Nobody took your last bet." : "Nobody won the last bet.") + (b.stake ? " Your tokens are back." : "") : b.won.length > 1 ? `${listNames(b.won)} tied for the last bet${b.stake ? ` and split ${many(b.stake * b.in.length, "token")}` : ""}.` : `${esc(nameOf(b.won[0]))} won the last bet${b.stake ? ` and ${many(b.stake * b.in.length, "token")}` : ""}.`}</p>`);
  return live.join("") + ended.slice(-1).join("") + (canBet(c) ? `<button class="plain wide icontext" data-do="bet" data-id="${c.id}" data-key="bet-${c.id}">${glyph("swords")}Start a bet</button>` : "");
}
function betSheet(c) {
  const t = tokenRules(c), me = mineIn(c), most = t.on ? Math.min(playRules(c).bet, me.tokens) : 0, all = othersIn(c).filter((p) => !p.rest);
  if (t.on && !most) return openSheet(`<div class="stack">${heading("Start a bet")}<p class="soft">A bet needs at least one token and you have none here. Finish today's goal to earn some.</p><button class="plain" data-do="close">OK</button></div>`, tint(c));
  const stakes = [...new Set([1, 2, 3, 5, 10, 25, 50].filter((n) => n < most).concat(most))].slice(-5);
  openSheet(`<form data-form="bet"><input type="hidden" name="id" value="${c.id}">${heading("Start a bet", t.on ? `<span class="chip">${coin}${me.tokens}</span>` : "")}<p class="soft">Whoever does the most today in ${esc(c.title)} wins.</p>
    <fieldset class="crew" data-guests><legend>Who's in it?</legend>${all.map((p) => `<label>${avatar(person(p.id), "", false)}<b>${esc(nameOf(p.id))}</b><small class="soft">${show(p.amount)} so far</small><input type="checkbox" name="invite" value="${p.id}" checked></label>`).join("")}</fieldset>
    ${all.length > 1 ? `<button type="button" class="plain" data-everyone>Ask everyone</button>` : ""}
    ${t.on ? radios("stake", "Everyone puts in", stakes.map((n) => [String(n), String(n)]), String(stakes[Math.min(1, stakes.length - 1)]), "", stakes.length) : `<p class="note small">This challenge has no tokens, so this one is just for bragging.</p>`}
    <div class="stack tight">${timeField("until", "They can join until", "00:00")}<div class="ideas">${[["60", "In 1 hour"], ["180", "In 3 hours"], ["", "Midnight"]].map(([v, x]) => `<button type="button" class="chip" data-in="${v}">${x}</button>`).join("")}</div><p class="soft small" data-say role="status"></p></div>
    ${t.on ? `<div class="pot">${coin}<span class="num" data-pot></span><span class="soft small">for the winner if everyone joins</span></div>` : ""}
    <p class="soft small">Only people who join pay. A tie splits it, and if nobody joins you get your tokens back.</p><button class="main wide" data-go></button></form>`, tint(c));
  const f = $("form", sheet), time = f.elements.until;
  const draw = () => {
    const n = chosen(f).length, go = $("[data-go]", f), pot = $("[data-pot]", f), at = lateTime(time.value), late = at && at <= Date.now();
    go.disabled = !n || late; go.textContent = !n ? "Pick someone" : n === 1 ? `Bet against ${nameOf(chosen(f)[0])}` : `Ask ${n} people`;
    if (pot) pot.textContent = Number(f.elements.stake.value) * (n + 1);
    $("[data-say]", f).textContent = late ? "That time has already passed today." : at ? "" : "Any time before midnight.";
    for (const b of $$("[data-in]", f)) if (!b.dataset.in) b.setAttribute("aria-pressed", time.value === "00:00");
  };
  f.onclick = (e) => {
    const b = e.target.closest("[data-in], [data-everyone]");
    if (!b) return;
    if ("everyone" in b.dataset) for (const x of $$("[name=invite]", f)) x.checked = true;
    else { const d = new Date(Date.now() + Number(b.dataset.in) * 6e4); setTime(time, !b.dataset.in || d.getDate() !== new Date().getDate() ? "00:00" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`); }
    draw();
  };
  f.addEventListener("input", draw); f.addEventListener("change", draw); draw();
}
// Today at that time, or 0 for midnight.
const lateTime = (hhmm) => { if (!hhmm || hhmm === "00:00") return 0; const d = new Date(), [h, m] = hhmm.split(":").map(Number); d.setHours(h, m, 0, 0); return d.getTime(); };
// The rules file reads start values, so hand it the challenge the way the server stores it.
const asRule = (c) => ({ ...c, target: c.base });
// Your own team first.
function teamsNow(c) {
  const s = sidesOf(c, c.people.map((p) => p.id)), mine = s.a.includes(state.me.id), us = mine ? s.a : s.b, them = mine ? s.b : s.a, of = (ids) => ids.map((id) => c.people.find((p) => p.id === id)).filter((p) => !p.late).map((p) => p.week), t = teamScores(of(us), of(them));
  return { us, them, even: t.even, a: t.a, b: t.b };
}
const teamNames = (ids) => ids.map((id) => esc(nameOf(id))).sort((a, b) => (b === "You") - (a === "You")).join(", ");
function teamTug(c) {
  const t = teamsNow(c), left = 7 - days(monday(state.today), state.today), sign = c.random ? "%" : "", gap = Math.round((t.a - t.b) * 100) / 100;
  return `<button type="button" class="tug teams" data-do="teams" data-id="${c.id}" data-key="teams-${c.id}" aria-label="The two teams"><span class="who"><span>Your team ${show(t.a)}${sign}</span><span>${show(t.b)}${sign} Other team</span></span>
    <span class="rope" aria-hidden="true"><i style="flex-grow:${t.a || 0.001}"></i><i style="flex-grow:${t.b || 0.001}"></i></span><span class="who names"><span>${teamNames(t.us)}</span><span>${teamNames(t.them) || "Nobody yet"}</span></span>
    <span class="small soft">${t.them.length ? `${gap > 0 ? `You lead the week by ${show(gap)}${sign}` : gap < 0 ? `They lead the week by ${show(-gap)}${sign}` : "Dead even this week"}${t.even ? "" : " per person"}. ${left === 1 ? "Last day." : `${left} days to go.`}` : "Whoever joins next plays against you."}</span></button>`;
}
function teamSheet(c, b = null) {
  const s = sidesOf(c, c.people.map((p) => p.id)), change = may(c, "edit") && c.people.length > 1, now = new Set(b ?? s.b), t = teamsNow(c), moved = b && (b.length !== s.b.length || b.some((id) => !s.b.includes(id)));
  const list = (on) => c.people.filter((p) => now.has(p.id) === on), mine = now.has(state.me.id);
  const col = (on) => `<div class="side ${on === mine ? "us" : "them"}"><h3>${on === mine ? "Your team" : "Other team"}</h3>${list(on).map((p) => `<button type="button" ${change ? `data-move="${p.id}"` : "disabled"} data-key="side-${p.id}">${avatar(person(p.id), "small", false)}<span>${esc(nameOf(p.id))}<small>${p.late ? "Counts from Monday" : `${show(p.week)}${c.random ? "%" : ` ${unitFor(p.week, c.unit)}`}`}</small></span></button>`).join("") || `<p class="soft small">Nobody yet</p>`}</div>`;
  const draw = (next) => teamSheet(c, next);
  openSheet(`<div class="stack">${heading("Teams")}<p class="soft">Everyone's numbers are added up from Monday to Sunday.${t.even ? "" : " The teams are uneven, so the average per person counts."}</p><div class="sides">${col(mine)}${col(!mine)}</div>
    ${change ? `<p class="soft small">Tap someone to move them to the other team. It counts for this whole week.</p><div class="pair"><button type="button" class="plain" data-mix>Shuffle</button><button type="button" class="main" data-keep ${moved ? "" : "disabled"}>Save</button></div>` : ""}</div>`, tint(c));
  sheet.firstElementChild.onclick = (e) => {
    const x = e.target.closest("[data-move], [data-mix], [data-keep]"); if (!x) return;
    if (x.dataset.move) { const id = Number(x.dataset.move), next = new Set(now); next.has(id) ? next.delete(id) : next.add(id); if (!next.size || next.size === c.people.length) return toast("Each team needs at least one person"); return draw([...next]); }
    if ("mix" in x.dataset) { const ids = c.people.map((p) => p.id).map((id) => [Math.random(), id]).sort((p, q) => p[0] - q[0]).map(([, id]) => id); return draw(ids.slice(0, Math.floor(ids.length / 2))); }
    attempt(x, async () => { await api("challenge/teams", { id: c.id, b: [...now] }); await refresh(); toast("Saved"); const fresh = findC(c.id); if (fresh?.teams) teamSheet(fresh); });
  };
  dirty = moved ? () => true : null;
}
function tug(c) {
  if (c.teams) return teamTug(c);
  const me = mineIn(c), foe = [...othersIn(c)].sort((a, b) => b.week - a.week)[0], left = 7 - days(monday(state.today), state.today), sign = c.random ? "%" : "";
  const gap = Math.round((me.week - foe.week) * 100) / 100, name = esc(nameOf(foe.id));
  return `<div class="tug"><div class="who"><span>You ${show(me.week)}${sign}</span><span>${show(foe.week)}${sign} ${name}</span></div>
    <div class="rope" aria-hidden="true"><i style="flex-grow:${me.week || 0.001}"></i><i style="flex-grow:${foe.week || 0.001}"></i></div>
    <p class="small soft">${gap > 0 ? `You lead the week by ${show(gap)}${sign}` : gap < 0 ? `${name} leads the week by ${show(-gap)}${sign}` : "Dead even this week"}. ${left === 1 ? "Last day." : `${left} days to go.`}</p></div>`;
}
// What a challenge asks for, in a few words.
const asksFor = (c) => (c.shared ? `${show(c.base)} ${unitFor(c.base, c.unit)} together` : c.random ? "A different exercise every day" : `${show(c.target)} ${unitFor(c.target, c.unit)}${c.daily ? " a day" : ""}`);
const payText = (t) => (t.pay ? `${t.pay} a day` : `${t.hard.join(", ")} a day for a light, solid or hard goal`);
const often = (c) => { const r = bonusRules(c); return r.when === "random" ? `on ${many(r.times, "random day")} a week` : "every day"; };
const ownPool = (c) => { try { return JSON.parse(c.customs || "[]"); } catch { return []; } };
const poolText = (c) => [...(c.pool && c.pool !== NONE ? c.pool.split(",").map((k) => EXERCISES[k][1]) : c.pool === NONE ? [] : [`all ${OFFERED.length} exercises`]), ...myList(ownPool(c), state.me.units).map(([n, x, u]) => `${esc(n)} (${show(x)} ${esc(u)})`)].join(", ");
const bonusText = (c) => { const own = myList(bonusList(c), state.me.units); return own.length ? own.map(([n, x, u]) => `${esc(n)} (${show(x)} ${u})`).join(", ") : `a surprise, ${LEVELS[c.extra][0].toLowerCase()}`; };
// How many have to agree to a break: for the settings, and inside a sentence.
const AGREE = { now: ["Nobody", "no questions asked"], most: ["More than half", "if more than half agree"], all: ["Everyone", "if everyone agrees"] };
const OWN_ASK = { now: "without asking", run: "if the owner or an admin agrees", most: "if more than half agree", all: "if everyone agrees" };
const breakText = (c) => { const r = breakRules(c), up = `Breaks up to ${many(r.max, "day")}`, me = OWN_ASK[r.own], all = AGREE[r.vote][1]; return `${r.who === "me" ? `${up}, each for themselves, ${me}` : r.who === "all" ? `${up} for everyone, ${all}` : `${up}: for one person ${me}, for everyone ${all}`}${r.soon ? "" : ". They start the next day at the earliest"}`; };



// What's special about a challenge, in short lines.
function terms(c) {
  const t = tokenRules(c), p = playRules(c), out = [];
  if (c.random) { const own = ownPool(c); out.push(["dice", c.pool === NONE ? `A different exercise every day, from: ${poolText(c)}` : `A new ${LEVELS[c.random][0].toLowerCase()} exercise every day${own.length ? `, sometimes ${own.map((x) => esc(x[0])).join(" or ")}` : ""}`]); }
  if (c.rest_every) out.push(["moon", `Rest after every ${many(c.rest_every, "workout day")}`]);
  if (c.rest_days) out.push(["moon", `Rest on ${[...c.rest_days].map((d) => weekdays[d]).join(", ")}`]);
  if (c.week_mix) out.push(["barbell", mixText(c)]);
  if (c.stack_days) out.push(["layers", `Missed days can be made up within ${many(c.stack_days, "workout day")}${c.stack_rate ? `, plus ${show(c.stack_rate)}% for each day late` : ""}`]);
  if (c.extra) out.push(["star", `Optional bonus ${often(c)}: ${bonusText(c)}`]);
  if (c.daily) out.push(["pause", isEvent(c) ? "No breaks, no skipped days and no rescues" : breakRules(c).on ? breakText(c) : "No breaks and no skipping days"]);
  if (isEvent(c)) out.unshift(["target", "Nobody can do more than the day's number"], ["shield", "The same for everyone, so nobody can change it"]);
  if (c.h2h) out.push(["trophy", c.teams ? "Two teams, a new winner every week" : "Weekly head-to-head"]);
  if (c.shared) return [["layers", "Everyone fills the same goal until the last day"], ["star", `${sharedXp(c)} XP for everyone who does at least a small part, once it's reached`]];

  if (c.daily) out.push(["coins", t.on ? `Tokens: ${payText(t)}${t.max ? `, wallet holds ${t.max}` : ""}${t.week ? `, ${many(t.week, "power-up")} a week` : ""}` : "No tokens"]);
  if (c.daily && p.bets) out.push(["swords", `Bets: whoever does the most that day ${t.on ? `takes it all, up to ${many(p.bet, "token")} each` : "gets to brag"}`]);
  if (c.daily && p.sab && t.on) out.push(["bomb", `Sabotage is allowed, up to ${p.hits} a day per person`]);
  return out;
}
const termList = (list) => (list.length ? `<ul class="terms">${list.map(([i, x]) => `<li>${glyph(i)}<span>${x}</span></li>`).join("")}</ul>` : "");
function inviteCard(c) {
  const from = c.day > state.today ? c.day : state.today;
  return `<div class="card quest asks" ${accent(c)}><span class="mark" aria-hidden="true">${face(c)}</span><p class="soft">${esc(nameOf(c.owner))} wants you in</p><h2>${esc(c.title)}</h2>
    <p>${asksFor(c)}${c.step ? `, going up by ${show(c.step)} ${pace(c)}` : ""}${c.ends ? `, for ${many(days(from, c.ends) + 1, "day")}` : ""}${c.day > state.today ? ", starting tomorrow" : c.daily ? "" : ", today only"}.</p>
    ${c.stake ? `<p class="soft"><b>At stake:</b> ${esc(c.stake)}</p>` : ""}${termList(terms(c).filter(([i]) => !["dice", "moon"].includes(i)))}
    ${c.daily && (c.step || c.rest_every || c.rest_days || c.week_mix) && !c.random ? `<div class="plan">${planCells(asRule(c), from, c.ends ? Math.min(7, days(from, c.ends) + 1) : 7)}</div>` : ""}
    <div class="pair"><button class="plain" data-do="invite-no" data-id="${c.id}" data-key="no-${c.id}">No thanks</button><button class="main" data-do="invite-yes" data-id="${c.id}" data-key="yes-${c.id}">I'm in</button></div>${laterBtn(`i${c.id}`)}</div>`;
}
const listNames = (ids) => { const n = ids.map((id) => esc(nameOf(id))); return n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`; };
// Someone who opened the link and wants in.
const waitCard = (c, w) => `<div class="card" ${accent(c)}><div class="row">${avatar(w)}<div class="grow"><h2>${esc(w.name)}</h2><p class="soft">wants to join ${esc(c.title)}</p></div></div>
  <div class="pair"><button class="plain" data-do="wait-no" data-id="${c.id}" data-who="${w.id}" data-key="wno-${c.id}-${w.id}">No</button><button class="main" data-do="wait-yes" data-id="${c.id}" data-who="${w.id}" data-key="wyes-${c.id}-${w.id}">Let in</button></div>${laterBtn(`w${c.id}-${w.id}`)}</div>`;
// ---- Suggested changes ----
const LOOKS = ["title", "icon", "color", "stake"], VOTE_TEXT = { now: "Someone who runs this challenge decides.", most: "It happens once more than half say yes.", all: "It only happens if everyone says yes." };
// Can this person decide about the suggestion? When there's no vote, that's only someone who may make the change themselves.
const decides = (c, id) => { if (permsOf(c).vote !== "now") return true; const keys = Object.keys(c.edit.data); return (keys.every((k) => LOOKS.includes(k)) || can(c, id, "edit")) && (!keys.some((k) => LOOKS.includes(k)) || can(c, id, "look")); };
const waiting = (c) => c.people.map((p) => p.id).filter((id) => !c.edit.yes.includes(id) && !c.edit.no.includes(id) && decides(c, id));
const needsMe = (c) => !!c.edit && waiting(c).includes(state.me.id);
function changesIn(c) {
  const d = c.edit.data, out = [], next = { ...c, ...d }, was = (k) => k in d && d[k] !== c[k];
  if ("title" in d) out.push(`New name: ${esc(d.title)}`);
  if (c.shared && "target" in d) out.push(`Goal: ${show(c.base)} → ${show(d.target)} ${unitFor(d.target, c.unit)}`);
  else if (!c.random && "target" in d && d.target !== c.target) out.push(`Goal: ${show(c.target)} → ${show(d.target)} ${unitFor(d.target, c.unit)}`);
  if (was("step") || (was("step_every") && next.step)) out.push(next.step ? `Goal goes up by ${show(next.step)} ${pace(next)}` : "The goal stops going up");
  if (was("week_mix")) out.push(next.week_mix ? mixText(next) : "No more light and hard days");
  if (was("cap") && next.step) out.push(d.cap ? `Goal stops rising at ${show(d.cap)}` : "No highest goal");
  if (was("rest_every") || was("rest_days")) out.push(d.rest_every ? `Rest after every ${many(d.rest_every, "workout day")}` : d.rest_days ? `Rest on ${[...d.rest_days].map((x) => weekdays[x]).join(", ")}` : "No rest days");
  if (was("random")) out.push(`Difficulty: ${LEVELS[d.random][0]}`);
  if (was("pool") || was("customs")) out.push(`Exercises: ${poolText(next)}`);
  if ("ends" in d) out.push(d.ends ? `Last day: ${datePart(d.ends, { day: "numeric", month: "long" })}` : "Runs forever");
  if ("h2h" in d) out.push(d.h2h ? "Weekly head-to-head on" : "Weekly head-to-head off");
  if ("teams" in d && (d.teams || d.h2h !== 0)) out.push(d.teams ? "Two teams that add up everyone's numbers" : "No more teams, everyone plays for themselves");
  if (was("stack_days") || was("stack_rate")) out.push(next.stack_days ? `Missed days can be made up within ${many(next.stack_days, "workout day")}, plus ${show(next.stack_rate)}% for each day late` : "Missed days can't be made up any more");
  if ("tokens" in d) {
    const a = tokenRules(c), b = tokenRules(next), names = (k) => k.map((x) => SHOP[x].name.toLowerCase()).join(", "), off = a.items.filter((x) => !b.items.includes(x)), on = b.items.filter((x) => !a.items.includes(x));
    if (a.on !== b.on) out.push(b.on ? "Tokens on" : "Tokens off");
    if (b.on) { if (a.pay !== b.pay || (!b.pay && a.hard.join() !== b.hard.join())) out.push(`For a finished day: ${payText(b)}`); if (a.bonus !== b.bonus) out.push(`Bonus tokens ${b.bonus ? "on" : "off"}`); if (a.gift !== b.gift) out.push(`The bonus exercise pays ${many(b.gift, "token")}`); if (a.max !== b.max) out.push(b.max ? `Wallet holds ${b.max} at most` : "No wallet limit"); if (a.week !== b.week) out.push(b.week ? `${many(b.week, "power-up")} a week` : "No limit on power-ups"); if (on.length) out.push(`In the shop: ${names(on)}`); if (off.length) out.push(`Out of the shop: ${names(off)}`);
      const moved = Object.keys(FLAMES).filter((k) => (a.flames[k] ?? -1) !== (b.flames[k] ?? -1)); if (moved.length) out.push(`Flames: ${moved.map((k) => (k in b.flames ? `${FLAMES[k][0]} for ${b.flames[k]}` : `no more ${FLAMES[k][0]}`)).join(", ")}`);
      const cost = Object.keys(b.prices).filter((k) => a.prices[k] !== b.prices[k]); if (cost.length) out.push(`New prices: ${cost.map((k) => `${(SHOP[k] ?? SABOTAGE[k]).name} ${b.prices[k]}`).join(", ")}`); }
  }
  if ("play" in d) {
    const a = playRules(c), b = playRules(next), names = (p) => p.sabs.map((x) => SABOTAGE[x].name.toLowerCase()).join(", ") || "nothing";
    if (a.bets !== b.bets || (b.bets && a.bet !== b.bet)) out.push(b.bets ? `Bets: up to ${many(b.bet, "token")} each` : "Bets off");
    if (a.sab !== b.sab || (b.sab && (a.hits !== b.hits || a.heavy !== b.heavy || names(a) !== names(b)))) out.push(b.sab ? `Sabotage: ${names(b)}, up to ${b.hits} a day per person${b.sabs.includes("heavy") ? `. Extra weight adds ${b.heavy}%` : ""}` : "Sabotage off");

  }
  if (was("extra") || was("bonus") || was("bonus_when")) out.push(next.extra ? `Bonus ${often(next)}: ${bonusText(next)}` : "No bonus exercise");
  if ("breaks" in d) { const b = breakRules(next); out.push(b.on ? `${breakText(next)}. ${b.count} in 30 days, ${b.gap ? `${many(b.gap, "day")} apart` : "back to back is fine"}` : "No breaks and no skipping days"); }
  if ("stake" in d) out.push(d.stake ? `At stake: ${esc(d.stake)}` : "Nothing at stake");
  if ("icon" in d || "color" in d) out.push("A new look");
  if (!c.shared && ["target", "step", "rest_every", "rest_days", "step_every", "week_mix", "random", "pool"].some((k) => k in d)) out.push("Today stays as it is. The new goal starts the day after.");
  return out;
}
const editCard = (c) => `<div class="card" ${accent(c)}><h2>${esc(nameOf(c.edit.by))} wants to change ${esc(c.title)}</h2>${termList(changesIn(c).map((x) => ["bulletin", x]))}<p class="soft small">${VOTE_TEXT[permsOf(c).vote]}</p>
  <div class="pair"><button class="plain" data-do="edit-no" data-id="${c.edit.id}" data-key="eno-${c.edit.id}">No</button><button class="main" data-do="edit-yes" data-id="${c.edit.id}" data-key="eyes-${c.edit.id}">Agree</button></div>${laterBtn(`e${c.edit.id}`)}</div>`;
// ---- Breaks ----
const until = (from, n) => addDays(from, n - 1), dateText = (d) => datePart(d, { weekday: "long", day: "numeric", month: "long" });
// Everyone's open requests: for the whole challenge (c.wish) and for themselves (own).
const wishes = (c) => [...(c.wish ? [c.wish] : []), ...(c.offs ?? []).map((w) => ({ ...w, own: true }))];
const canSay = (c, w) => w.by !== state.me.id && !w.yes.includes(state.me.id) && !w.no.includes(state.me.id) && (!w.own || breakRules(c).own !== "run" || roleOf(c, state.me.id) !== "member");
const toAnswer = (c) => wishes(c).filter((w) => canSay(c, w));
const wishDays = (w) => { const from = w.from < state.today ? state.today : w.from; return w.days === 1 ? `Off on ${dateText(from)}.` : `Off from ${dateText(from)} to ${dateText(until(from, w.days))}.`; };
function wishLeft(c, w) {
  const n = c.people.length, vote = w.own ? breakRules(c).own : breakRules(c).vote;
  return vote === "run" ? "The owner or an admin decides." : `${w.yes.filter((id) => c.people.some((p) => p.id === id)).length} of the ${vote === "all" ? n : Math.floor(n / 2) + 1} yeses it needs.`;
}
const yesNo = (w, key = "") => `<div class="pair"><button type="button" class="plain" data-do="break-no" data-id="${w.id}" ${key && `data-key="${key}no-${w.id}"`}>${w.own ? "No" : "Keep going"}</button><button type="button" class="main" data-do="break-yes" data-own="${w.own ? 1 : ""}" data-id="${w.id}" ${key && `data-key="${key}yes-${w.id}"`}>${w.own ? "Let them rest" : "Take the break"}</button></div>`;
const breakCard = (c, w) => `<div class="card" ${accent(c)}><div class="row"><span class="mark" aria-hidden="true">${glyph("pause")}</span><div class="grow"><h2>${esc(nameOf(w.by))} wants ${w.own ? "time off" : "a break"}</h2><p class="soft">${esc(c.title)}, ${many(w.days, "day")}</p></div></div><p>${wishDays(w)} ${w.own ? "Only for them. Everyone else keeps going." : "Nobody has to do anything and every flame stays."}</p><p class="soft small">${wishLeft(c, w)}</p>
  ${yesNo(w, "bk")}${laterBtn(`b${w.id}`)}</div>`;
function pauseSheet(c) {
  const r = breakRules(c), me = state.me.id, alone = c.people.length === 1, all = nextPause(c, state.today, 0), own = nextPause(asRule(c), state.today, me), left = { me: breaksLeft(c, state.today, me), all: breaksLeft(c, state.today) }, asked = wishes(c);
  const kinds = !r.on ? [] : [["me", !alone && r.who !== "all" && !own && !asked.some((w) => w.own && w.by === me)], ["all", (alone || r.who !== "me") && !all && !c.wish]].filter(([, on]) => on).map(([k]) => k), open = kinds.filter((k) => left[k]);
  const going = (p, mine) => `<div class="note"><p><b>${p.from > state.today ? `${mine ? "Your break" : "The break"} starts on ${dateText(p.from)}.` : mine ? "You're on a break." : `${esc(c.title)} is on a break.`}</b> Last day off: ${dateText(p.to)}.</p>${p.by === me || may(c, "edit") ? `<button type="button" class="plain wide" data-do="break-end" data-who="${mine ? "me" : ""}" data-id="${c.id}">${p.from > state.today ? "Call it off" : "End it early"}</button><p class="soft small">${p.from > state.today ? "" : `${mine || alone ? "Today counts again right away." : "Today stays a day off, so nobody has to hurry."} It still counts as one of your breaks.`}</p>` : ""}</div>`;
  const wish = (w) => `<div class="note"><p><b>${w.by === me ? "You" : esc(nameOf(w.by))} asked for ${many(w.days, "day")} off${w.own ? "" : " for everyone"}.</b> ${wishDays(w)}</p><p class="soft small">${wishLeft(c, w)}${w.own && w.by === me ? " Until then, your days still count." : ""}</p>${w.by === me ? `<button type="button" class="plain wide" data-do="break-no" data-id="${w.id}">Take it back</button>` : canSay(c, w) ? yesNo(w) : ""}</div>`;
  const top = `${heading(`Take a break${tip("Your streak is frozen until the break is over, and it doesn't go out.")}`)}${all ? going(all) : ""}${own ? going(own, true) : ""}${asked.map(wish).join("")}`, used = `This challenge allows ${many(r.count, "break")} in 30 days`;
  if (!open.length) return openSheet(`<div class="stack">${top}${kinds.length ? `<p class="soft">${used}, and that's used up.</p>` : r.on ? "" : `<p class="soft">There are no days off in this challenge.</p>`}</div>`, tint(c));
  const ahead = c.day > state.today, starts = r.soon && !ahead;
  openSheet(`<form data-form="pause"><input type="hidden" name="id" value="${c.id}">${top}
    ${open.length > 1 ? radios("who", "Who takes the break?", [["me", "Just me"], ["all", "Everyone"]], "me", "", 2) : `<input type="hidden" name="who" value="${open[0]}">`}<p class="soft small" data-means></p>
    ${box("days", "How many days?", Math.min(3, r.max), `type="number" min="1" max="${r.max}" required`)}<div class="ideas">${[...new Set([1, 2, 3, 5, 7, 14, 30].filter((n) => n < r.max).concat(r.max))].map((n) => `<button type="button" class="chip" data-n="${n}">${many(n, "day")}</button>`).join("")}</div>
    ${starts ? radios("from", "Starts", [["today", "Today"], ["tomorrow", "Tomorrow"]], mineIn(c).done ? "tomorrow" : "today", "", 2) : `<input type="hidden" name="from" value="tomorrow">`}<p class="note small" data-when role="status"></p>
    <button class="main wide" data-go></button></form>`, tint(c));
  const f = $("form", sheet), draw = () => {
    const n = Math.min(r.max, Math.max(1, Math.round(Number(f.elements.days.value)) || 1)), from = ahead ? c.day : f.elements.from.value === "today" ? state.today : addDays(state.today, 1), k = f.elements.who.value, mine = k === "me", rule = mine ? r.own : alone ? "now" : r.vote, free = rule === "now" || (rule === "run" && roleOf(c, me) !== "member");
    const near = breakClash(c, from, until(from, n), mine ? me : 0);
    $("[data-when]", f).textContent = near ? (near.to < from ? `Too soon after the last break. Breaks need ${many(r.gap, "day")} between them here, so the next one can start on ${dateText(addDays(near.to, r.gap + 1))}.` : `That's too close to the break on ${dateText(near.from)}.`) : `${wishDays({ from, days: n })} ${mine ? "You're" : "It's"} back on ${dateText(addDays(from, n))}.${starts || ahead ? "" : " Today still counts."}`;
    $("[data-means]", f).textContent = `${mine ? "Only you stop. Your streak is frozen, and the others keep going and see that you're on a break. If the goal rises, it rises without you." : alone ? "Your streak is frozen until you're back." : `${c.title} stands still for everyone and every streak waits.`} ${free ? "" : { run: "The owner or an admin has to say yes.", all: "Everyone has to say yes.", most: "More than half have to say yes, and you count as one." }[rule]} ${many(left[k], "break")} left in these 30 days.`;
    const go_ = $("[data-go]", f); go_.textContent = free ? "Start the break" : rule === "run" ? "Ask for it" : "Ask the others"; go_.disabled = !!near;
  };
  f.onclick = (e) => { const n = e.target.closest("[data-n]")?.dataset.n; if (n) { f.elements.days.value = n; draw(); } };
  f.addEventListener("input", draw); f.addEventListener("change", draw); draw();
}
function setupCard() {
  if (installPrompt) return `<div class="card"><h2>Put RepQuest on your home screen</h2><p class="soft">It opens like any other app.</p><button class="main wide" data-do="install">Add to home screen</button></div>`;
  if (isIphone() && !navigator.standalone && !store.get("skipInstall"))
    return `<div class="card"><h2>Put RepQuest on your home screen</h2><p class="soft">In Safari, tap Share, then Add to Home Screen. iPhones only allow notifications from there. You'll log in once more there.</p><button class="plain wide" data-do="skip-install">Got it</button></div>`;
  if (canPush() && !pushOn && Notification.permission === "default" && !store.get("skipPush"))
    return `<div class="card"><h2>Know when friends finish</h2><p class="soft">Get messages, reminders and a warning before your streak ends.</p>
      <div class="pair"><button class="plain" data-do="skip-push">Not now</button><button class="main" data-do="push-on">Turn on</button></div></div>`;
  return "";
}
const isIphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPads say they're a Mac

// ---- Ranks: XP, or how much was done in one challenge ----
const purse = (id) => board.tokens.filter((t) => t.user === id && t.challenge === only).reduce((n, t) => n + t.n, 0);
// One line per person and day, or per person. points is XP or the amount logged. Surprise challenges mix units, so they count goals.
const mixed = () => !!board.challenges.find((c) => c.id === only)?.random;
const worth = (r) => (only ? { ...r, points: mixed() ? r.finishes : r.amount } : { finishes: 0, ...r });
const byDay = () => (only ? board.days.filter((r) => r.challenge === only) : board.xpDays).map(worth);
const sumUp = (rows) => ({ points: Math.round(rows.reduce((n, r) => n + r.points, 0) * 100) / 100, finishes: rows.reduce((n, r) => n + r.finishes, 0) });
function score(id, span, n = 0) {
  const now = board.today[id] ?? state.today;
  if (span === "all") return sumUp((only ? board.totals.filter((r) => r.challenge === only) : board.xp).map(worth).filter((r) => r.user === id));
  if (span === "day") { const d = addDays(now, -dayBack); return sumUp(byDay().filter((r) => r.user === id && r.day === d)); }
  const from = addDays(monday(now), -7 * (n + (span === "last" ? 1 : 0))), to = addDays(from, 6);
  return sumUp(byDay().filter((r) => r.user === id && r.day >= from && r.day <= to));
}
// ---- Going back in time: arrows, or a swipe over the week ----
const weekStart = (n) => addDays(monday(state.today), -7 * n);
const weekName = (n) => { if (n < 2) return n ? "Last week" : "This week"; const a = weekStart(n), b = addDays(a, 6); return `${datePart(a, { day: "numeric", month: "short" })} to ${datePart(b, { day: "numeric", month: "short" })}`; };
const oldest = (kind) => (kind === "day" ? days(board.first, state.today) : Math.round(days(monday(board.first), monday(state.today)) / 7));
const ago = { day: () => dayBack, week: () => back, rank: () => rankBack };
function stepper(kind, n = ago[kind]()) {
  const name = kind === "day" ? (n < 2 ? ["Today", "Yesterday"][n] : datePart(addDays(state.today, -n), { weekday: "short", day: "numeric", month: "short" })) : weekName(n);
  return `<div class="stepper"><button type="button" class="icon" data-do="back" data-v="${kind}" data-by="1" data-key="older-${kind}" aria-label="Earlier" ${n >= oldest(kind) ? "disabled" : ""}>${icon.back}</button><b aria-live="polite">${name}</b><button type="button" class="icon" data-do="back" data-v="${kind}" data-by="-1" data-key="newer-${kind}" aria-label="Later" ${n ? "" : "disabled"}>${icon.next}</button></div>`;
}
const canStep = (kind, by) => { const n = ago[kind]() + by; return !!board && n >= 0 && n <= oldest(kind); };
// The board comes with a few weeks. Going further back fetches more.
async function reach(day) { if (day < board.from && board.from > board.first) { boardFrom = addDays(day, -56); await refreshBoard(); } }
async function stepBack(kind, by) {
  if (turn || !canStep(kind, by)) return;
  const n = ago[kind]() + by;
  await reach(kind === "day" ? addDays(state.today, -n - 1) : weekStart(n + 1));
  if (kind === "week") { if (tab !== "ranks" || turn || slide) return; startTurn(by); return endTurn(true); }
  if (kind === "day") dayBack = n; else rankBack = n;
  render();
}
// The week card: the next week is drawn beside this one and both follow the finger.
let turn = null;
function startTurn(by) {
  const page = $(".weekpage", app), next = document.createElement("div");
  next.className = "weekpage next"; next.inert = true; next.innerHTML = weekPage(rankUnit(), back + by); next.style.top = `${page.offsetTop}px`;
  page.after(next);
  turn = { by, page, next, w: page.offsetWidth + 32, x: 0 }; moveTurn(0);
}
function moveTurn(x) { turn.x = x; place(turn.page, x); place(turn.next, x - turn.by * turn.w); }
function endTurn(commit, speed = 0) {
  const t = turn, goal = commit ? t.by * t.w : 0, ms = calm.matches ? 0 : Math.max(140, Math.min(320, Math.abs(goal - t.x) / Math.max(1.1, Math.abs(speed))));
  t.page.getBoundingClientRect();
  for (const el of [t.page, t.next]) el.style.transition = `transform ${ms}ms cubic-bezier(.22, .8, .3, 1)`;
  moveTurn(goal);
  setTimeout(() => {
    turn = null; t.next.remove(); t.page.style.transition = t.page.style.transform = "";
    if (commit) { back += t.by; pickedDay = null; }
    render();
    if (commit && board) reach(weekStart(back + 2)).catch(() => {}); // so the next swipe has something to show
  }, ms);
}
const rankUnit = () => { const c = board.challenges.find((x) => x.id === only); return c ? (c.random ? "goals" : c.unit) : "XP"; };
const weekStats = (unit) => `<div class="card weekcard"><h2>Your week${tip("Swipe to see earlier weeks. Tap a day for its numbers.")}</h2><div class="weekpage" data-weeks>${weekPage(unit, back)}</div></div>`;
function weekPage(unit, n) {
  const them = state.friends.find((f) => f.id === rival) ?? state.friends[0], first = weekStart(n), all = byDay();
  const list = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const on = (id, d) => sumUp(all.filter((r) => r.user === id && r.day === d)).points;
  const data = list.map((d) => ({ d, me: on(state.me.id, d), them: them ? on(them.id, d) : 0 })), max = Math.max(only ? 1 : 60, ...data.map((x) => Math.max(x.me, x.them)));
  const pick = data.find((x) => x.d === pickedDay) ?? data.find((x) => x.d === state.today) ?? data[6];
  const tile = (n, t) => `<div class="tile"><span class="num" style="color:var(--ink)">${n}</span><span>${t}</span></div>`;
  const now = score(state.me.id, "week", n), before = score(state.me.id, "last", n), done = board.days.filter((r) => r.user === state.me.id && r.day >= first && r.day <= list[6] && (!only || r.challenge === only)).reduce((n, r) => n + r.finishes, 0);
  return `${stepper("week", n)}<div class="tiles">${tile(show(now.points), unit)}${tile(show(before.points), `${unit} the week before`)}${tile(done, "quests finished")}</div>
    ${state.friends.length > 1 ? `<label class="field"><span class="small soft">Compare with</span><select data-change="rival" data-key="rival">${state.friends.map((f) => `<option value="${f.id}" ${f.id === them.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></label>` : ""}
    <div class="legend"><span><i class="a"></i>You <b class="num">${show(pick.me)}</b></span>${them ? `<span><i></i>${esc(them.name)} <b class="num">${show(pick.them)}</b></span>` : ""}<span class="soft">${unit} on ${dayName(pick.d)}</span></div>
    <div class="chart">${data.map((x) => `<button data-do="pick-day" data-v="${x.d}" data-key="pick-${x.d}" aria-pressed="${x === pick}" aria-label="${dayName(x.d)}: you ${x.me}${them ? `, ${esc(them.name)} ${x.them}` : ""} ${unit}">
      <i class="a" style="height:${(x.me / max) * 94}%"></i>${them ? `<i style="height:${(x.them / max) * 94}%"></i>` : ""}</button>`).join("")}</div>
    <div class="days" aria-hidden="true">${list.map((d) => `<span>${dayName(d)}</span>`).join("")}</div>
    <details><summary>Show as a table</summary><table><tr><th>Day</th><th>You</th>${them ? `<th>${esc(them.name)}</th>` : ""}</tr>${data.map((x) => `<tr><th>${dayName(x.d)}</th><td>${show(x.me)}</td>${them ? `<td>${show(x.them)}</td>` : ""}</tr>`).join("")}</table></details>`;
}

// ---- Friends ----
function weekRow(p) {
  return `<div class="week" role="img" aria-label="Active ${p.week.filter(Boolean).length} of the last 7 days">${p.week.map((hit, i) => `<span><i class="${hit ? "hit" : ""}"></i>${i === 6 ? "Today" : dayName(addDays(state.today, i - 6))}</span>`).join("")}</div>`;
}
function friendCard(f) {
  const shared = state.challenges.map((c) => [c, c.people.find((p) => p.id === f.id)]).filter(([, p]) => p);
  return `<article class="card"><div class="row"><button class="open grow" data-do="person" data-id="${f.id}" data-key="p-${f.id}">${avatar(f)}<span><h2>${esc(f.name)}</h2><span class="soft">${f.crown.length ? "Reigning week champion" : f.streak ? `${f.streak}-day streak` : "No streak yet"}</span></span></button>
    <span class="tiny">${flame(f.streak, "orange", 34)}</span><button class="icon" data-do="chat" data-id="${f.id}" data-key="chat-${f.id}" aria-label="Message ${esc(f.name)}" style="position:relative;color:var(--c)">${icon.chat}${f.unread ? `<span class="dot" style="position:absolute;top:2px;right:0">${f.unread}</span>` : ""}</button></div>
    ${shared.map(([c, p]) => `<div class="rival">${face(c)}<div class="grow"><div class="who"><span>${nameToday(c)}</span><span>${p.rest || (p.skip && !p.amount) ? "Resting" : `${show(p.amount)} / ${show(p.goal)}${p.done ? " ✓" : ""}`}</span></div><div class="bar"><i style="width:${Math.min(100, (p.amount / p.goal) * 100)}%"></i></div></div></div>`).join("")}
    ${weekRow(f)}</article>`;
}

// ---- Profiles ----
// The player card: banner behind, name on the left, character on the right, three numbers along the bottom.
// The last three tiers only change how the card looks.
const EFFECTS = { 4: `<i class="glint"></i>`, 5: `<i class="glint"></i>`, 6: `<span class="crest" aria-hidden="true">${emblem(6)}</span><i class="aura"></i><span class="embers" aria-hidden="true">${[8, 22, 37, 55, 68, 79, 90].map((x, i) => `<i style="left:${x}%;--x:${i % 2 ? -16 : 18}px;animation-delay:${-i * 0.55}s"></i>`).join("")}</span><i class="glint"></i>` };
function pcard({ name, bio, char, banner: b, frame: f, level: l, nums, mark = "" }) {
  const size = Math.max(1.5, Math.min(3, 23 / name.length)).toFixed(2), i = TIERS.findLastIndex(([n]) => l >= n), high = i > 3;
  return `<div class="pcard k-${f.color} ${f.style === "none" ? "noframe" : ""} ${high ? `t${i}` : ""}"><div class="pbg">${banner(b)}</div>${high ? EFFECTS[i] : ""}<div class="who2">${figure(char, true)}</div><div class="txt"><span class="lv">${high ? `<span class="rank">${emblem(i)}${TIERS[i][1].toUpperCase()} ${l}</span>` : `LEVEL ${l}`}</span>${mark}<h2 style="font-size:${size}rem">${esc(name)}</h2><p>${esc(bio)}</p></div>
    <div class="nums">${nums.map(([n, t]) => `<div><b class="num">${n === undefined ? "–" : show(n)}</b><span>${t}</span></div>`).join("")}</div></div>`;
}
const numsOf = (p) => { const s = profiles.get(p.id); return [[p.streak, "day streak"], [s?.finishes, "goals"], [s?.wins, "wins"]]; };

const cardOf = (p, more = {}) => pcard({ name: p.name, bio: p.bio, char: p.char, banner: bannerOf(p), frame: frameOf(p), level: level(p.xp).n, nums: numsOf(p), mark: p.crown?.length ? `<span class="cardmark">${glyph("crown")}Champion</span>` : "", ...more });
// Someone who still has the character everyone starts with gets a little push.
const ownXp = ACHIEVEMENTS.find((a) => a[0] === "own")[4], untouched = () => { const start = slotsOf({ id: state.me.id }); return state.me.slots.every((x, i) => x === start[i]); };
const charCard = () => (untouched() && !store.get("skipChar") ? `<div class="card meet"><span class="meetpic">${figure(state.me.char)}</span><div class="stack tight"><h2>This is you for now</h2><p class="soft">Give them your hair, your clothes and gear you earn. +${ownXp} XP for making one your own.</p><div class="pair"><button class="plain" data-do="skip-char">Later</button><button class="main" data-do="character" data-key="character">Make mine</button></div></div></div>` : "");
function profileView(p) {
  const mine = p.id === state.me.id, s = profiles.get(p.id), l = level(p.xp), up = boost(p.streak);
  const got = s ? ACHIEVEMENTS.filter((a) => s.achievements.includes(a[0])) : [], tile = (n, w) => `<div class="tile"><span class="num" style="color:var(--ink)">${show(n)}</span><span>${w}</span></div>`;
  return `<div class="cardwrap">${cardOf(p)}</div>
    ${mine ? `<div class="pair"><button class="${untouched() ? "main" : "plain"}" data-do="character" data-key="character">Edit character</button><button class="plain" data-do="edit-me" data-key="edit-me">Edit card</button></div>${untouched() ? `<p class="soft small center">Make your character your own for +${ownXp} XP.</p>` : ""}` : ""}
    <article class="card ${mine ? "mine" : ""}"><div class="row">${avatar(p)}<div class="grow"><h2>${esc(p.full)}</h2><p class="soft">${esc(p.name)}</p></div></div>
      ${p.bio.length > 60 ? `<p class="bio">${esc(p.bio)}</p>` : ""}
      ${p.crown.length ? `<p><span class="ribbon crown">${glyph("crown")}Champion of the week: ${p.crown.map(esc).join(", ")}</span></p>` : ""}

      <div class="tier lg">${emblem(l.i)}<div class="grow" style="flex:1"><div class="row between"><b>${l.tier}, level ${l.n}</b><span class="small soft">${show(p.xp)} XP${mine ? tip("Experience points. You get them for opening the app, your hardest quest of the day, the daily bonus and achievements. They raise your level, which unlocks banners, frames and dials.") : ""}</span></div><div class="bar"><i style="width:${l.pct}%"></i></div>
        <span class="small soft">${show(l.left)} XP to level ${l.n + 1}${l.next ? `. ${l.next[1]} at level ${l.next[0]}` : ""}</span></div></div>
      ${mine ? `<button class="plain wide" data-do="unlocks">What unlocks when</button>` : ""}
      ${mine ? `<p class="small"><span class="chip">${glyph("flame")}${show(up)}× XP</span> <span class="soft">${up < 2 ? `today, ${show(boost(p.streak + 1))}× tomorrow. 2× from day ${BOOST_DAYS}` : "That's the most there is"}</span>${tip("Your overall streak multiplies the XP you get every day. It grows a little each day and stops at 2x.")}</p>` : ""}
      ${s ? `<div class="tiles">${tile(s.best, "best streak")}${tile(s.days, "active days")}${tile(s.wins, "weeks won")}</div>` : ""}${weekRow(p)}</article>
    ${s ? `${s.flames.length ? `<div class="card flamelist"><h2>Flames${tip(mine ? "Your streaks in running challenges. Friends see these too. Under Permissions, whoever made a challenge can hide it from profiles." : "Their streaks in running challenges. Tap one to see the challenge.")}</h2>${s.flames.slice(0, 3).map((f) => flameRow(p, f)).join("")}${s.flames.length > 3 ? `<button class="plain wide" data-do="flames" data-id="${p.id}" data-key="flames-${p.id}">+${s.flames.length - 3} more</button>` : ""}</div>` : ""}
    ${calCard(p)}${mine && hasRecap() ? `<button class="plain wide icontext" data-do="recap" data-key="recap">${glyph("trophy")}Your last week</button>` : ""}
    ${s.medals?.length ? `<div class="card"><div class="row"><h2 class="grow">Medals${tip("One for every month of the global event without a missed day.")}</h2><span class="chip">${s.medals.length}</span></div><div class="medals">${s.medals.map((m) => medalPic(m)).join("")}</div></div>` : ""}
    <div class="card"><div class="row"><h2 class="grow">Achievements${tip("One-time goals. Each gives XP, and some come with gear for your character.")}</h2><span class="chip">${got.length} of ${ACHIEVEMENTS.length}</span></div>
      <div class="badges">${got.map((a) => badge(a, true)).join("") || `<p class="soft" style="grid-column:1/-1">None yet.</p>`}</div>
      <details data-stay="ach-${p.id}" ${unfolded.has(`ach-${p.id}`) ? "open" : ""}><summary>${mine ? "Still to get" : "Not yet"} (${ACHIEVEMENTS.length - got.length})</summary><div class="badges">${ACHIEVEMENTS.filter((a) => !got.includes(a)).map((a) => badge(a, false)).join("")}</div></details></div>` : `<div class="card"><p class="soft">Loading…</p></div>`}`;
}
const medalPic = (m) => `<figure class="eventmedal ${m.length === 4 ? "year" : ""}">${glyph(m.length === 4 ? "crown" : "medal")}<figcaption><b>${m.length === 4 ? m : datePart(`${m}-01`, { month: "short" })}</b><span>${m.length === 4 ? "Every day" : m.slice(0, 4)}</span></figcaption></figure>`;
const JOIN = { ask: "Ask to join", open: "Join", waiting: "Asked", full: "Full" };
const flameRow = (p, f) => `<button class="open row wide" ${f.where === "in" && findC(f.id) ? `data-do="details" data-id="${f.id}"` : `data-do="spot" data-id="${f.id}" data-via="${p.id}"`} data-key="fr-${p.id}-${f.id}"><span class="tiny pic">${flame(f.now, "orange", 38)}</span><span class="grow"><b>${esc(f.title)}</b><br><span class="small soft">${many(f.now, "day")} now, best ${f.best} · ${f.unit ? `${show(f.amount)} ${f.unit}` : `${many(f.finishes, "surprise")} done`}</span></span>${JOIN[f.where] ? `<span class="chip">${JOIN[f.where]}</span>` : icon.next}</button>`;
function flamesSheet(p) {
  const list = profiles.get(p.id)?.flames ?? [];
  openSheet(`<div class="stack flamelist">${heading(p.id === state.me.id ? "Your flames" : `${esc(p.name)}'s flames`, `<span class="chip">${list.length}</span>`)}<div>${list.map((f) => flameRow(p, f)).join("")}</div></div>`);
}
const badge = (a, on) => `<div class="badge ${on ? "" : "locked"}"><span class="em" aria-hidden="true">${glyph(a[1])}</span><b>${a[2]}</b><span class="soft">${a[3].replace(/([\d,]+) km/, (_, n) => { const [x, u] = inUnits(number(n), "km", state.me.units); return `${Math.round(x)} ${u}`; })}</span><span class="xp">+${a[4]} XP</span></div>`;
// Lists that were opened stay open when the page is drawn again.
const unfolded = new Set();
document.addEventListener("toggle", (e) => { const k = e.target.dataset?.stay; if (k && !slide) e.target.open ? unfolded.add(k) : unfolded.delete(k); }, true);
// Ended and finished challenges are out of the way here, ready to be picked up again.
function oldQuests() {
  if (!state.old.length) return "";
  return `<details class="card fold" data-stay="old" ${unfolded.has("old") ? "open" : ""}><summary><h2>Old quests</h2><span class="chip">${state.old.length}</span></summary>
    ${state.old.map((c) => `<button class="open row wide" data-do="old" data-id="${c.id}" data-key="old-${c.id}"><span class="mark" aria-hidden="true">${face(c)}</span><span class="grow"><b>${esc(c.title)}</b><br><span class="small soft">${oldLine(c)}</span></span>${icon.dots}</button>`).join("")}</details>`;
}
const oldLine = (c) => (c.shared ? `${c.won ? `Reached ${datePart(c.won, { day: "numeric", month: "long" })}` : "Not reached"}, ${show(tidy(c.total))} of ${show(c.base)} ${unitFor(c.base, c.unit)}` : c.ended ? `Ended ${datePart(c.ended, { day: "numeric", month: "long" })}` : `Finished ${datePart(c.daily ? c.ends : c.day, { day: "numeric", month: "long" })}`);
function oldSheet(c) {
  const mine = c.owner === state.me.id, runs = may(c, "end"), over = !c.ended;
  openSheet(`<div class="stack">${heading(`${face(c)} ${esc(c.title)}`)}<p class="soft">${oldLine(c)}. ${runs || isEvent(c) || c.shared ? "" : `Only ${esc(nameOf(c.owner))} can start it again.`}</p>${termList(terms(c))}
    ${runs && c.daily && !c.shared ? `<form data-form="resume" class="note"><input type="hidden" name="id" value="${c.id}"><b>Continue where you stopped</b><p class="soft">Same goal, same people, ${breakRules(c).on ? "and everyone's flame as it was. The days in between count as rest." : "but this one allows no days off, so the days in between count as missed."}</p>
      ${over ? lastsField(0, "For how long?") : ""}<button class="main wide">Continue</button></form>` : ""}
    <div class="note"><b>Start over</b><p class="soft">${mine ? "Opens the same setup so you can change anything first. Flames and tokens start from zero." : "Makes your own copy of this setup."}</p><button class="${runs && c.daily && !c.shared ? "plain" : "main"} wide" data-do="again" data-id="${c.id}">Set it up again</button></div>
    ${mine ? `<button class="link danger" data-do="remove-challenge" data-id="${c.id}">Delete it</button>` : `<button class="link danger" data-do="leave" data-id="${c.id}">Take it off my list</button>`}</div>`, c.color);
  if ($("form", sheet)) wire($("form", sheet));
}

// ---- Sheets ----
let onClose = null, dirty = null; // dirty: says if the open sheet has changes that aren't saved
const leaving = Object.assign(document.createElement("dialog"), { id: "leaving" });
document.body.append(leaving);
leaving.innerHTML = `<h2>Discard changes?</h2><p class="soft">What you changed isn't saved yet.</p><div class="pair"><button type="button" class="plain" data-drop>Discard</button><button type="button" class="main" data-keep autofocus>Keep editing</button></div>`;
$("[data-keep]", leaving).onclick = () => leaving.close();
let afterLeave = null;
$("[data-drop]", leaving).onclick = () => { dirty = null; leaving.close(); afterLeave(); };
function leave(then = () => slideAway()) { if (dirty?.()) { afterLeave = then; leaving.showModal(); } else then(); }
// Sheets that lead to each other. Opening one from another adds a step, and the arrow at the top goes back one.
const VIEWS = new Set(["details", "event-ranks", "people", "teams", "member", "ask", "dial", "flame", "shop", "code", "edit", "shop-edit", "perms", "pause", "prank", "bet", "brag", "person", "flames", "spot", "chat", "safety", "unlocks", "character", "edit-me", "settings", "looks", "account", "unlock", "how", "old", "again", "new", "preset", "bell", "room", "recap", "cal-set", "shared", "blocked"]);
let trail = [], here = null;
const sameView = (a, b) => a.do === b.do && (a.id ?? "") === (b.id ?? "") && (a.do !== "member" || a.who === b.who);
function view(b) {
  const next = { ...b.dataset }, open = () => doing[next.do](b);
  if (here && sameView(here, next)) return open();
  const move = () => {
    if (here) { const i = trail.findIndex((v) => sameView(v, next)); if (i >= 0) trail.length = i; else trail.push({ ...here, top: sheet.scrollTop }); }
    here = next; open();
  };
  sheet.open ? leave(move) : move();
}
const show_ = (v) => { try { doing[v.do]({ dataset: v }); sheet.scrollTop = v.top ?? 0; } catch { sheet.close(); } }; // what it was about may be gone by now
const goBack = () => leave(() => { here = trail.pop() ?? null; if (here) show_(here); else slideAway(); });
const backButton = () => (trail.length ? `<button type="button" class="icon goback" data-do="go-back" aria-label="Back">${icon.back}</button>` : "");
const saved = () => { dirty = null; sheet.close(); };
let settled = null; // makes what is in the open form the saved version
// Long forms keep their Save button in view: gray until something changes. extra adds what isn't a form field, like a new photo.
const saveBar = (label) => `<div class="savebar"><p class="soft small" data-state role="status"></p><button class="main" data-save-it>${label}</button></div>`;
function guard(f, extra = () => "") {
  let was;
  const read = () => JSON.stringify([...new FormData(f)].filter(([, v]) => typeof v === "string")) + extra(), bar = $(".savebar", f);
  was = read();
  const check = (just) => { const on = read() !== was; bar.classList.toggle("on", on); $("[data-save-it]", bar).disabled = !on; $("[data-state]", bar).textContent = on ? "You have unsaved changes" : just === true ? "Saved" : "No changes yet"; };
  dirty = () => f.isConnected && read() !== was;
  settled = () => { was = read(); check(true); setTimeout(check, 0, true); }; // again once the button has been given back
  f.addEventListener("input", check); f.addEventListener("change", check); check();
}
function openSheet(html, color = "green") { stay(); dirty = null; onClose?.(); onClose = null; sheet.dataset.color = color; sheet.innerHTML = html; sheet.scrollTop = 0; if (!sheet.open) sheet.showModal(); }
sheet.addEventListener("click", (e) => { if (e.target === sheet) leave(); });
sheet.addEventListener("cancel", (e) => { if (dirty?.() || trail.length) { e.preventDefault(); goBack(); } }); // Esc, or the phone's own back button
sheet.addEventListener("close", () => { if (sheet.open) return; stay(); if (dirty?.()) { sheet.showModal(); return leave(); } // some phones close it without asking first
  onClose?.(); onClose = null; trail = []; here = null; hush(); sheet.innerHTML = ""; if (state) { arranging.then(refresh).catch(() => {}); showNew(); } });
// Closing slides the sheet down from wherever it is. stay() stops that and puts it back.
let sliding = null;
function stay() { clearTimeout(sliding?.timer); for (const a of sliding?.all ?? []) a.cancel(); sliding = null; sheet.style.transform = ""; sheet.style.removeProperty("--fade"); }
function move(from, to, ms, curve) {
  const h = sheet.offsetHeight || 1, look = (y) => 1 - Math.min(1, y / h), how = { duration: ms, easing: curve, fill: "forwards" }, all = [sheet.animate([{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], how)];
  try { all.push(sheet.animate([{ opacity: look(from) }, { opacity: look(to) }], { ...how, pseudoElement: "::backdrop" })); } catch { /* older browsers dim it at once */ }
  return all;
}
function slideAway(from = 0, speed = 0) {
  if (!sheet.open || sliding) return;
  if (calm.matches) return sheet.close();
  const way = sheet.offsetHeight - from, ms = Math.max(110, Math.min(260, way / Math.max(1.8, speed)));
  sliding = { all: move(from, sheet.offsetHeight, ms, from ? "cubic-bezier(.2, .6, .4, 1)" : "cubic-bezier(.4, 0, .8, .6)"), timer: setTimeout(() => sheet.close(), ms) };
}
// Pulling a sheet down closes it, as long as nothing under the finger can scroll up or has its own use for the movement.
let pull = null;
const pullable = (el) => { if ($("#held")) return false; for (; el && el !== sheet; el = el.parentElement) if (el.scrollTop > 0 || el.matches("textarea, select, input[type=range]") || getComputedStyle(el).touchAction === "none") return false; return sheet.scrollTop <= 0; };
sheet.addEventListener("touchstart", (e) => { const t = e.touches[0]; if (pull?.on) return; pull = e.touches.length === 1 && !sliding && pullable(e.target) ? { x: t.clientX, y: t.clientY, on: false, by: 0, speed: 0, at: e.timeStamp } : null; }, { passive: true });
sheet.addEventListener("touchmove", (e) => {
  if (!pull) return;
  const t = e.touches[0], dx = t.clientX - pull.x, dy = t.clientY - pull.y;
  if (!pull.on) {
    if (dy <= 0 || Math.abs(dx) > dy) { if (Math.hypot(dx, dy) > 5) pull = null; return; } // scrolling, or a swipe to the side
    if (e.cancelable) e.preventDefault(); else return void (pull = null);
    if (dy < 6) return;
    pull.on = true; pull.y += 6; sheet.getAnimations().forEach((a) => a.finish()); hush();
  }
  if (e.cancelable) e.preventDefault();
  const by = Math.max(0, t.clientY - pull.y), ms = e.timeStamp - pull.at;
  if (ms > 0) { pull.speed = pull.speed * 0.4 + ((by - pull.by) / ms) * 0.6; pull.at = e.timeStamp; }
  pull.by = by; sheet.style.transform = `translateY(${by}px)`; sheet.style.setProperty("--fade", 1 - Math.min(1, by / sheet.offsetHeight));
}, { passive: false });
const dropIt = (e) => {
  const p = pull; pull = null; if (!p?.on) return;
  if (e.timeStamp - p.at > 90) p.speed = 0; // the finger stood still before it was lifted
  const away = e.type === "touchend" && p.speed > -0.2 && (p.by > Math.min(160, sheet.offsetHeight * 0.35) || (p.speed > 0.45 && p.by > 16)), ask_ = away && dirty?.();
  stay();
  if (away && !ask_) return slideAway(p.by, p.speed);
  if (!calm.matches) for (const a of move(p.by, 0, 220, "cubic-bezier(.2, .9, .25, 1)")) a.onfinish = () => a.cancel();
  if (ask_) leave();
};
sheet.addEventListener("touchend", dropIt); sheet.addEventListener("touchcancel", dropIt);
const cancel = `<button type="button" class="plain" data-do="close">Cancel</button>`;
const heading = (t, extra = "") => `<div class="row">${backButton()}<h2 class="grow">${t}</h2>${extra}<button type="button" class="icon" data-do="close" aria-label="Close">${icon.close}</button></div>`;
function ask(title, body, yes, work, after) {
  openSheet(`<form><h2>${title}</h2><p class="soft">${body}</p><div class="pair"><button type="button" class="plain" data-do="never-mind">Cancel</button><button class="main">${yes}</button></div></form>`);
  $("form", sheet).onsubmit = async (e) => { e.preventDefault(); if (await attempt(e.submitter, work)) after ? after() : sheet.close(); };
}
function codeSheet(title, body, label, form, value = "") {
  openSheet(`<form data-form="${form}"><h2>${title}</h2><p class="soft">${body}</p>
    <label class="field">${label}<input name="code" required autocapitalize="none" autocomplete="off" spellcheck="false" value="${esc(value)}"></label>
    <div class="pair">${cancel}<button class="main">Continue</button></div></form>`);
}
const radios = (name, legend, options, now, cls = "", n = 3) => `<fieldset class="choose ${cls}" style="--n:${n}"><legend>${legend}</legend>${options.map(([v, t, label]) => `<label><input type="radio" name="${name}" value="${v}" ${v === now ? "checked" : ""} ${label ? `aria-label="${label}"` : ""}>${t}</label>`).join("")}</fieldset>`;
const iconPicker = (now) => radios("icon", "Icon", ICONS.map((i) => [i, glyph(i), i]), iconName(now), "pics tinted", 6);
const colorPicker = (now) => radios("color", "Color", COLORS.map((c) => [c, `<span class="sw" data-color="${c}"></span>`, c]), now || "green", "pics", 6);

// ---- Asking friends to join ----
const guestList = (friends, legend, only = null) => `<fieldset class="guests" data-guests><legend>${legend}</legend>
  ${friends.length > 1 ? `<label><span class="all">${icon.friends}</span><span class="grow">Everyone</span><input type="checkbox" data-all checked></label>` : ""}
  ${friends.map((f) => `<label>${avatar(f, "small", false)}<span class="grow">${esc(f.name)}</span><input type="checkbox" name="invite" value="${f.id}" ${only && !only.has(f.id) ? "" : "checked"}></label>`).join("")}</fieldset>`;
const chosen = (f) => $$("[name=invite]:checked", f).map((x) => Number(x.value));
function wireGuests(f, label) {
  const each = $$("[name=invite]", f), all = $("[data-all]", f), go = $("[data-go]", f);
  const count = () => { const n = chosen(f).length; if (all) all.checked = n === each.length; go.textContent = label(n); };
  $("[data-guests]", f)?.addEventListener("change", (e) => { if (e.target === all) for (const x of each) x.checked = all.checked; count(); });
  count();
}
const canAsk = (c) => state.friends.filter((f) => !c.asked.includes(f.id) && !c.people.some((p) => p.id === f.id));
const linkUrl = (code) => `${location.origin}/?join=${code}`;
async function shareLink(url, text) {
  if (navigator.share) return navigator.share({ title: "RepQuest", text, url }).catch(() => {});
  try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { toast(url); }
}
// Friends to pick from, and the link for everyone else. Link settings are saved as soon as they're tapped.
function inviteSheet(c) {
  const free = canAsk(c), runs = may(c, "invite") && may(c, "accept"), mine = c.owner === state.me.id, l = c.link, left = l?.ends ? (l.ends - Date.now()) / 864e5 : 0;
  const opt = (v, t, hint) => `<label class="opt"><input type="radio" name="mode" value="${v}" ${v === (l?.mode ?? "") ? "checked" : ""}><span><b>${t}</b><small>${hint}</small></span></label>`;
  openSheet(`<div class="stack">${heading("Invite people")}<p class="soft">To ${esc(c.title)}</p>
    ${free.length ? `<form data-form="ask"><input type="hidden" name="id" value="${c.id}">${guestList(free, "Your friends", new Set())}<button class="main wide" data-go></button></form>` : `<p class="note soft small">${state.friends.length ? "All your friends are in or already asked." : "You have no friends on here yet. Send them the link instead."}</p>`}
    ${c.asked.length ? `<p class="soft small">Waiting for ${listNames(c.asked)} to answer.</p>` : ""}
    ${runs ? `<form data-link><fieldset class="optlist"><legend>Or with a link</legend>${opt("", "Only people I pick", "The link is off.")}${opt("ask", "Link, with approval", "Anyone who has it can ask to join. Someone here lets them in.")}${opt("open", "Anyone with the link", "They're in as soon as they tap Join.")}</fieldset></form>` : ""}
    ${l ? `<div class="lnk"><span>${esc(linkUrl(l.code).replace(/^https?:\/\//, ""))}</span><button type="button" class="plain" data-do="copy-link" data-id="${c.id}">Copy</button><button type="button" class="main" data-do="share-link" data-id="${c.id}">Share</button></div>` : ""}
    ${l && runs ? `<form data-link class="stack">${l.mode === "ask" ? (mine ? radios("accept", `Who can let people in${tip("Who sees the requests and can answer them.")}`, [["me", "Only me"], ["admins", "Admins too"], ["all", "Everyone"]], permsOf(c).accept) : "") : ""}
      ${radios("days", "Link works for", [["1", "1 day"], ["7", "7 days"], ["0", "Forever"]], !l.ends ? "0" : left > 1 ? "7" : "1")}${l.ends ? `<p class="soft small">Until ${new Date(l.ends).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })}, ${clockAt(l.ends)}.</p>` : ""}
      ${radios("max", `Most people in the challenge${tip("Nobody else can join once this many are in.")}`, [...new Set(["5", "10", "20", String(l.max)])].filter((n) => n !== "0").sort((a, b) => a - b).map((n) => [n, n]).concat([["0", "No limit"]]), String(l.max), "", 4)}
      <button type="button" class="plain" data-fresh>Make a new link</button><p class="soft small">The old link stops working right away.</p></form>` : ""}
    <p class="soft small">People who aren't friends see each other's nickname, picture and what's logged in this challenge. Nothing else, and they can't send messages.</p></div>`, tint(c));
  const ask_ = $("[data-form=ask]", sheet);
  if (ask_) { wireGuests(ask_, (n) => (n ? `Invite ${n}` : "Pick someone")); }
  const v = (k) => $(`[data-link] [name=${k}]:checked`, sheet)?.value, put = (fresh) => attempt(null, async () => {
    await api("link/set", { id: c.id, mode: v("mode"), days: Number(v("days") ?? 7), max: Number(v("max") ?? 0), accept: v("accept"), fresh });
    await refresh(); const top = sheet.scrollTop; inviteSheet(findC(c.id)); sheet.scrollTop = top; if (fresh) toast("New link made");
  });
  for (const f of $$("[data-link]", sheet)) { f.onsubmit = (e) => e.preventDefault(); f.onchange = () => put(false); }
  const again = $("[data-fresh]", sheet); if (again) again.onclick = () => put(true);
}

// ---- What the link opens ----
async function openLink() {
  const code = store.get("join");
  if (!code || !state) return;
  let got;
  try { got = await api("link/open", { code }); } catch (e) {
    if (!e.status || e.status >= 500) return toast(e.message); // try again next time
    store.set("join", null); return openSheet(`<div class="stack">${heading("This link is closed")}<p class="soft">${esc(e.message)}</p><button class="plain" data-do="close">OK</button></div>`);
  }
  if (got.where === "in") { store.set("join", null); return toast(`You're already in ${got.challenge.title}`); }
  previewSheet(got, "You're invited", `data-do="link-join"`);
  onClose = () => store.set("join", null);
}
// A challenge you're not in: what it is, who's in it, and a button to join.
function previewSheet({ where, mode, count, people, challenge: c }, title, button) {
  const by = people[0], from = c.day > state.today ? c.day : state.today;
  openSheet(`<div class="stack asks">${heading(title)}<div class="row"><span class="stackfaces">${people.slice(0, 4).map((p) => avatar(p, "", false)).join("")}</span><p class="soft">${esc(by.name)} runs this. ${count === 1 ? "Nobody else is in it yet." : `${count} people are in it.`}</p></div>
    <span class="mark" aria-hidden="true">${face(c)}</span><h2>${esc(c.title)}</h2><p>${asksFor(c)}${c.ends ? `, for ${many(days(from, c.ends) + 1, "more day")}` : ""}${c.day > state.today ? ", starting tomorrow" : c.daily ? "" : ", today only"}.</p>
    ${c.stake ? `<p class="soft"><b>At stake:</b> ${esc(c.stake)}</p>` : ""}${termList(terms(c).filter(([i]) => i !== "dice"))}
    <p class="note small">Everyone in it sees your nickname, picture and what you log here. People who aren't your friends don't see your other challenges and can't message you.</p>
    ${where === "waiting" ? `<p><b>You've asked to join.</b> You get a notification when someone answers.</p>` : where === "full" ? `<p><b>It's full right now.</b></p>`
      : `<div class="pair"><button class="plain" data-do="close">Not now</button><button class="main" ${button}>${mode === "open" ? "Join" : "Ask to join"}</button></div>`}</div>`, c.color);
}
async function spot({ id, via }) {
  await attempt(null, async () => {
    const got = await api("challenge/peek", { id, via });
    if (got.where === "in") { await refresh(); return findC(id) ? details(findC(id)) : sheet.close(); }
    previewSheet(got, "Challenge", `data-do="spot-join" data-id="${id}" data-via="${via}"`);
  });
}

// ---- Who's in it, and who can do what ----
const ROLE = { owner: "Owner", admin: "Admin", member: "Member" };
function peopleSheet(c) {
  const list = [...c.people].sort((a, b) => (b.id === c.owner) - (a.id === c.owner) || (roleOf(c, b.id) === "admin") - (roleOf(c, a.id) === "admin"));
  openSheet(`<div class="stack">${heading("People")}<div class="peoplelist">${list.map((p) => { const who = person(p.id), me = p.id === state.me.id;
    return `<button type="button" class="open row wide" ${me ? "disabled" : `data-do="member" data-id="${c.id}" data-who="${p.id}"`}>${avatar(who)}<span class="grow"><b>${esc(nameOf(p.id))}</b><br><span class="small soft">${p.away ? `On a break until ${dayShort(p.away)}` : p.rest ? "Resting today" : `${show(p.amount)} of ${show(p.goal)} ${unitFor(p.goal, c.unit)} today`}${isFriend(p.id) || me ? "" : ", not a friend yet"}</span></span><span class="chip">${ROLE[roleOf(c, p.id)]}</span></button>`; }).join("")}</div>
    ${c.waits.map((w) => `<div class="row">${avatar(w)}<div class="grow"><b>${esc(w.name)}</b><p class="small soft">Wants to join</p></div><button class="plain" data-do="wait-no" data-id="${c.id}" data-who="${w.id}">No</button><button class="main" data-do="wait-yes" data-id="${c.id}" data-who="${w.id}">Let in</button></div>`).join("")}
    ${c.asked.length ? `<p class="soft small">Waiting for ${listNames(c.asked)} to answer.</p>` : ""}
    ${may(c, "invite") ? `<button class="main" data-do="ask" data-id="${c.id}">Invite people</button>` : ""}</div>`, tint(c));
}
function memberSheet(c, id) {
  const who = person(id), p = c.people.find((x) => x.id === id), role = roleOf(c, id), mine = c.owner === state.me.id, kick = may(c, "kick") && role !== "owner" && (mine || role !== "admin"), asked = state.sent.some((r) => r.id === id);
  if (!who || !p) return peopleSheet(c);
  const b = (what, t, cls = "plain") => `<button type="button" class="${cls}" data-do="role" data-v="${what}" data-id="${c.id}" data-who="${id}">${t}</button>`;
  openSheet(`<div class="stack">${heading(esc(who.name))}<div class="row">${avatar(who, "mid")}<p class="grow">${ROLE[role]} of ${esc(c.title)}<br><span class="soft small">${show(p.amount)} of ${show(p.goal)} ${unitFor(p.goal, c.unit)} today${c.daily ? `, ${many(p.streak, "day")} in a row` : ""}</span></p></div>
    ${isFriend(id) ? `<button class="plain" data-do="person" data-id="${id}">See profile</button>` : `<button class="plain" data-do="befriend" data-id="${id}" ${asked ? "disabled" : ""}>${asked ? "Friend request sent" : "Send a friend request"}</button>`}
    ${mine ? `<div class="stack tight"><p class="label">Role</p><div class="seg" role="group">${[["member", "Member"], ["admin", "Admin"]].map(([v, t]) => `<button type="button" data-do="role" data-v="${v}" data-id="${c.id}" data-who="${id}" aria-pressed="${v === role}">${t}</button>`).join("")}</div><p class="soft small">Admins can do what you allow under Permissions.</p></div>${b("owner", "Hand the challenge over")}` : ""}
    ${kick ? `<div class="pair">${b("remove", "Remove", "plain danger")}${b("block", "Block", "plain danger")}</div><p class="soft small">Both keep their own history. Someone you block can't come back with the link.</p>` : ""}<button type="button" class="link danger small" data-do="block" data-id="${id}">Block everywhere</button></div>`, tint(c));
}
const WHO = [["me", "Only me"], ["admins", "Admins"], ["all", "Everyone"]];
const setupOf = (p) => Object.entries(SETUPS).find(([, [, x]]) => Object.keys(PERMS).every((k) => x[k] === p[k]))?.[0] ?? "";
function permsSheet(c) {
  let p = permsOf(c), last = Promise.resolve();
  openSheet(`<form data-perms>${heading("Permissions")}<p class="soft">You made it, so you can always do everything. This is about the others, and it's saved as you tap.</p>
    ${radios("setup", `Start from${tip("A quick way to set everything below.")}`, Object.entries(SETUPS).map(([k, [t]]) => [k, t]), setupOf(p))}
    ${Object.entries(PERMS).map(([k, [t, hint]]) => `<div class="perm">${radios(k, `${t}${tip(hint)}`, WHO, p[k])}</div>`).join("")}
    ${radios("vote", `When someone changes something${tip("Whether the others vote on it first. A new goal always starts the next day, so nobody loses today's flame.")}`, Object.entries(VOTES), p.vote)}
    ${findField(p.find)}</form>`, tint(c));
  const f = $("form", sheet);
  f.onsubmit = (e) => e.preventDefault();
  f.onchange = (e) => {
    const v = (k) => f.elements[k].value;
    if (e.target.name === "setup") for (const [k, x] of Object.entries(SETUPS[v("setup")][1])) f.elements[k].value = x;
    p = Object.fromEntries([...Object.keys(PERMS), "vote", "find"].map((k) => [k, v(k)]));
    for (const r of $$("[name=setup]", f)) r.checked = r.value === setupOf(p);
    const now = p; last = last.then(() => api("challenge/perms", { id: c.id, perms: now })).then(() => { for (const x of [c, findC(c.id)]) if (x) x.perms = JSON.stringify(now); toast("Saved"); }).catch((err) => toast(err.message));
  };
}

// ---- Making and changing a challenge ----
const number = (v) => Number(String(v || 0).replace(",", ".")) || 0;
const toggle = (name, text, hint, on) => `<label class="switch"><span>${text}${tip(hint)}</span><input type="checkbox" role="switch" name="${name}" ${on ? "checked" : ""}></label>`;
const tidy = (n) => Math.round(n * 100) / 100;
const box = (name, label, value, extra = "") => `<label class="field"><span>${label}</span><input name="${name}" inputmode="decimal" autocomplete="off" value="${value || value === 0 ? esc(value) : ""}" ${extra}></label>`;
const ticks = (name, legend, list, now, cls = "") => `<fieldset class="ticks ${cls}"><legend>${legend}</legend>${list.map(([v, i, t, hint]) => `<label><input type="checkbox" name="${name}" value="${v}" ${now.includes(v) ? "checked" : ""}>${glyph(i)}<span class="grow">${t}${hint ? `<small>${hint}</small>` : ""}</span></label>`).join("")}</fieldset>`;
const about = (words) => `<p class="about">${icon.info}<span>${words}</span></p>`; // says what a setting does
const fold = (title, key, pic, hint, body) => `<details class="fold"><summary>${glyph(pic)}<span class="grow"><b>${title}</b><span class="soft small" data-sum="${key}"></span></span></summary><div class="stack">${about(hint)}${body}</div></details>`;
const unitList = () => `<datalist id="units">${myUnits(Object.values(UNITS).flat()).map((u) => `<option value="${u}"></option>`).join("")}</datalist>`;
const myUnits = (list, now) => list.filter((u) => u === now || !swapUnit(u, state.me.units)); // only metric or only imperial
const unitField = (now = "reps") => { const own = !Object.values(UNITS).flat().includes(now); return `<label class="field">Unit<select name="unit">${Object.entries(UNITS).map(([g, list]) => `<optgroup label="${g}">${myUnits(list, now).map((u) => `<option ${u === now ? "selected" : ""}>${u}</option>`).join("")}</optgroup>`).join("")}<option value="custom" ${own ? "selected" : ""}>Your own...</option></select></label>`; };
const ownUnit = (now = "reps") => `<div data-show="!random"><label class="field" data-show="unit=custom"><span>Your unit${tip("What you count. Up to 12 letters, like jumps, songs or cups.")}</span><input name="ownUnit" maxlength="12" required placeholder="jumps" autocomplete="off" autocapitalize="none" value="${Object.values(UNITS).flat().includes(now) ? "" : esc(now)}"></label></div>`;
// How long it runs. n is how many days, 0 for no end. ends is the last day of a challenge that's already running.
const yearEnd = (day) => `${day.slice(0, 4)}-12-31`;
function lastsField(n, label = "Lasts", ends = null) {
  const list = ends === null ? [["0", "Forever"], ["1", "1 day"], ["7", "7 days"]] : [["0", "Forever"], ["7", "7 days"], ["30", "30 days"]], known = list.some(([v]) => v === String(n));
  return `<div class="stack tight">${radios("lasts", label, [...list, ["custom", "Custom"]], known ? String(n) : "custom", "", 4)}
    <div class="stack tight" data-show="lasts=custom">${radios("until", "Until when?", [["days", "Some days"], ["year", "End of year"], ["date", "Pick a date"]], known || !ends ? "days" : ends === yearEnd(state.today) ? "year" : "date")}
      <div data-show="until=days">${box("lastDays", "Number of days", known ? 30 : n, `type="number" min="1" max="1000" required`)}</div>
      <label class="field" data-show="until=date">Last day<input type="date" name="lastDate" min="${state.today}" max="${addDays(state.today, 999)}" value="${!known && ends ? ends : addDays(state.today, 29)}" required></label></div>
    <p class="soft small" data-lasts></p></div>`;
}

// How the goal changes over time. It's part of the basics, because it's half of what a challenge is.
const growField = (c) => `<div class="stack tight" data-show="!random">${radios("grow", `The goal${tip("Going up means it grows by the same amount each time. It never grows on rest days or during a break.")}`, [["", "Stays the same"], ["1", "Goes up"]], c.step > 0 ? "1" : "", "", 2)}
  <div class="trio" data-show="grow">${box("step", `Up by${tip("How much is added each time. 1 means 10 today, 11 tomorrow, 12 after that.")}`, tidy(c.step ?? 0) || 1, "required")}${box("stepEvery", `Every${tip("After how many workout days it goes up. 1 is every day, 7 is about once a week.")}`, c.step_every || 1, `type="number" min="1" max="30" required`)}${box("cap", `Up to${tip("Where it stops growing. Leave it empty and it never stops.")}`, tidy(c.cap ?? 0) || "", `placeholder="No end"`)}</div>
  <p class="soft small" data-show="grow" data-growth></p></div>`;
// One tap that sets everything in the folds. People can still change any of it after.
const SHOP_ALL = Object.keys(SHOP), STYLES = {
  normal: ["Normal", "Tokens, friendly bets and a few days off.", {}],
  relaxed: ["Relaxed", "Long breaks, missed days can be made up, and no betting.", { stack: 1, stackDays: 3, stackRate: 0, breakMax: 14, breakCount: 4, breakSoon: 1, breakGap: 0, bets: 0 }],
  strict: ["Strict", "No days off, no skipping and no lighter days. Miss one and the flame is gone.", { breaks: 0, items: SHOP_ALL.filter((k) => !["skip", "light", "rescue"].includes(k)) }],
  party: ["Chaos", "Head-to-head weeks, bigger bets, sabotage and a bonus exercise on random days.", { h2h: 1, bet: 10, sab: 1, hits: 3, bonusDay: 1, bonusWhen: "random" }],
};
const NORMAL = { stack: 0, stackDays: 1, stackRate: 0, breaks: 1, breakMax: BREAKS.max, breakCount: BREAKS.count, breakSoon: BREAKS.soon, breakGap: BREAKS.gap, breakWho: BREAKS.who, breakOwn: BREAKS.own, breakVote: BREAKS.vote, tokens: 1, items: SHOP_ALL, bets: 1, bet: PLAY.bet, sab: PLAY.sab, hits: PLAY.hits, h2h: 0, teams: 0, bonusDay: 0, bonusWhen: "daily" };
function fill(f, values) {
  for (const [k, v] of Object.entries(values)) {
    const el = f.elements[k], many_ = el && !el.tagName; if (!el) continue;
    if (many_) for (const x of el) x.checked = Array.isArray(v) ? v.includes(x.value) : x.value === String(v); else if (el.type === "checkbox") el.checked = !!v; else el.value = v;
  }
}
// Everything beyond the basics, in folds. c is the challenge to start from, or an empty one. Each fold says what it holds right now, and starts with what it does.
const inGroup = (title, folds) => `<h3 class="group">${title}</h3>${folds.join("")}`;
function advanced(c, editing) {
  const t = tokenRules(c), p = playRules(c), br = breakRules(c), rest = c.rest_every ? "every" : c.rest_days ? "days" : "none", pay = [0, 1, 2, 5].includes(t.pay) ? String(t.pay) : "own", mix = mixOf(c), light = mix.find((n) => n < 100) ?? 50, hard = mix.find((n) => n > 100) ?? 150;
  return `${inGroup("Days", [
    fold("Rest days", "rest", "moon", "Days with no goal. Your flame keeps burning and the goal doesn't grow. Everyone in the challenge has the same ones.", `
      ${radios("rest", "When?", [["none", "None"], ["every", "Every few days"], ["days", "Set weekdays"]], rest)}
      <label class="field" data-show="rest=every"><span>Workout days before each rest day${tip("3 means three days on, one day off, again and again.")}</span><input name="restEvery" type="number" min="1" max="30" value="${c.rest_every || 3}" inputmode="numeric"></label>
      <fieldset class="choose" style="--n:7" data-show="rest=days"><legend>Rest on</legend>${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="restDays" value="${d}" ${c.rest_days?.includes(String(d)) ? "checked" : ""}>${weekdays[d]}</label>`).join("")}</fieldset>`),
    `<div data-show="!random">${fold("Light and hard days", "mix", "barbell", "Some weekdays can ask for less and others for more. With a goal of 40, a light day at 50% asks for 20 and a hard day at 150% asks for 60.", `
      ${toggle("mixed", "Not every weekday is the same", "", !!c.week_mix)}
      <div class="stack" data-show="mixed"><div class="stack tight">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div class="choose mixrow" role="radiogroup" aria-label="${weekdays[d]}"><b>${weekdays[d]}</b>${[["l", "Light"], ["", "Normal"], ["h", "Hard"]].map(([v, x]) => `<label><input type="radio" name="mix${d}" value="${v}" ${v === (mix[d] < 100 ? "l" : mix[d] > 100 ? "h" : "") ? "checked" : ""}>${x}</label>`).join("")}</div>`).join("")}</div>
      <div class="pair">${box("lightPct", "A light day is (%)", light, `type="number" min="10" max="95" required`)}${box("hardPct", "A hard day is (%)", hard, `type="number" min="105" max="300" required`)}</div></div>`)}</div>`,
    fold("Breaks and days off", "breaks", "pause", "For holidays or when someone is sick. Streaks are frozen until the break is over. Turned off, there are no breaks and nobody can buy a skipped day. Rest days stay either way.", `
      ${toggle("breaks", "Days off are allowed", "", br.on)}
      <div class="stack" data-show="breaks">${radios("breakWho", `Who can a break be for?${tip("Just one person: they stop and the others keep going. Everyone: the whole challenge stands still.")}`, [["both", "Both"], ["me", "One person"], ["all", "Everyone"]], br.who)}<div class="pair">${box("breakMax", `Longest break${tip("The most days one break can last, up to 60.")}`, br.max, `type="number" min="1" max="60" required`)}${box("breakCount", `Breaks in 30 days${tip("How many can start within any 30 days. Each person's own breaks are counted on their own.")}`, br.count, `type="number" min="1" max="30" required`)}</div>
      ${toggle("breakSoon", "A break can start the same day", "Leave this off so nobody can use a break to get out of a day that's already going wrong.", br.soon)}
      ${box("breakGap", `Days between two breaks${tip("So nobody can string them together. 0 means there's no minimum.")}`, br.gap, `type="number" min="0" max="30" required`)}
      <div data-show="breakWho!=all">${radios("breakOwn", `Who agrees to a break for one person${tip("Until they say yes, the person who asked keeps going.")}`, Object.entries(OWN).map(([k, x]) => [k, x]), br.own, "", 2)}</div>
      <div data-show="breakWho!=me">${radios("breakVote", `Who agrees to a break for everyone${tip("Anyone can ask for one. This is how many people have to say yes before it starts.")}`, Object.entries(AGREE).map(([k, [x]]) => [k, x]), br.vote)}</div></div>`),
    `<div data-show="!random">${fold("Making up missed days", "stack", "layers", "A missed day can still be done later without losing the flame. Skip 50 on Monday and do 100 on Tuesday. With interest it gets a bit more expensive for every day it's late.", `
      ${toggle("stack", "Missed days can be made up", "", c.stack_days > 0)}
      <div class="pair" data-show="stack">${box("stackDays", `Days to catch up${tip("How many workout days someone has to make up a missed day.")}`, c.stack_days || 1, `type="number" min="1" max="7"`)}${box("stackRate", `Interest a day (%)${tip("How much bigger the missed goal gets for each day it's late.")}`, c.stack_rate || 0)}</div>
      <p class="soft small" data-show="stack" data-debt></p>`)}</div>`,
    `<div data-show="!random">${fold("Bonus exercise", "bonus", "star", "A small extra on top of the goal, for more XP and tokens. Skipping it never costs a flame.", bonusField(c))}</div>`])}
    ${inGroup("The game", [
    fold("Tokens", "tokens", "coins", "Money that only counts in this challenge. People earn it by finishing goals and spend it on power-ups and flames. Turned off, there's no shop and every flame is free.", `
      ${toggle("tokens", "This challenge has tokens", "", t.on)}
      <div class="stack" data-show="tokens">
        ${radios("pay", `For each finished day${tip("What everyone earns for reaching the day's goal.")}`, [["0", "By difficulty"], ["own", "Own number"], ["1", "1 a day"], ["2", "2 a day"], ["5", "5 a day"]], pay, "pays", 6)}
        <div class="trio" data-show="pay=0">${["Light", "Solid", "Hard"].map((x, i) => box(`hard${i}`, `${x} goal`, t.hard[i], `type="number" min="0" max="999" required`)).join("")}</div>
        <div data-show="pay=own">${box("payOwn", "Tokens a day", t.pay || 10, `type="number" min="1" max="999" required`)}</div>
        ${radios("priced", `Prices in the shop${tip("One tap changes every price. You can still change each one below.")}`, [["0", "Free"], ["0.5", "Low"], ["1", "Normal"], ["2", "High"]], priceLevel(t), "", 4)}
        <p class="soft small" data-worth></p>
        <details class="fold sub"><summary><span class="grow"><b>Power-ups</b><span class="soft small" data-sum="items"></span></span></summary><div class="stack">${priceList("items", "Uncheck something to take it out of the shop.", Object.entries(SHOP).map(([k, x]) => [k, glyph(x.icon), x.name, x.text, t.prices[k], t.items.includes(k)]))}</div></details>
        <details class="fold sub"><summary><span class="grow"><b>Flames</b><span class="soft small" data-sum="fl"></span></span></summary><div class="stack">${priceList("fl", "Colors are always free. These are bought once and then yours in this challenge.", Object.entries(FLAMES).map(([k, [name, cost, text]]) => [k, flame(30, k, 26), name, text, t.flames[k] ?? cost, k in t.flames]))}</div></details>
        <details class="fold sub"><summary><span class="grow"><b>Bonuses and limits</b><span class="soft small" data-sum="limits"></span></span></summary><div class="stack">
        ${toggle("bonus", "Bonus tokens", "Extra for streaks, records, perfect weeks and finishing first.", t.bonus)}
        <div data-show="bonusDay">${box("gift", `The bonus exercise pays${tip("Tokens for doing the bonus.")}`, t.gift, `type="number" min="0" max="999" required`)}</div>
        <div class="pair">${box("max", `Wallet limit${tip("Whoever is at the limit earns nothing until they spend some.")}`, t.max || "", `type="number" min="1" max="99999" placeholder="No limit"`)}${box("week", `Power-ups a week${tip("How many things from the shop one person can buy in a week.")}`, t.week || "", `type="number" min="1" max="999" placeholder="No limit"`)}</div></div></details></div>`),
    fold("Bets", "bets", "swords", "One person starts a bet, whoever wants joins with the same number of tokens, and the most done by midnight takes it all. Without tokens, bets are just for bragging.", `
      ${toggle("bets", "Bets are allowed", "", p.bets)}
      <div data-show="bets"><div data-show="tokens">${box("bet", "Most tokens each person can put in", p.bet, `type="number" min="1" max="999" required`)}</div></div>`),
    fold("Weekly head-to-head and stakes", "duel", "trophy", "Whoever does the most from Monday to Sunday wins the week, and the next one starts from zero. You can also write down something real for the loser. The app only reminds everyone of it.", `
      ${toggle("h2h", "Weekly head-to-head", "", c.h2h)}<div data-show="h2h">${toggle("teams", "Play in two teams", "Everyone's numbers are added up. New people go to the smaller team, and you can move anyone later.", c.teams)}</div>
      <label class="field"><span>What's at stake (optional)</span><input name="stake" maxlength="60" placeholder="Loser buys the coffee" value="${esc(c.stake ?? "")}" autocomplete="off"></label>`),
    fold("Sabotage", "sab", "bomb", "People spend tokens to make a friend's day a little harder, like 25% more reps or a dial hidden in fog. It ends at midnight, and an umbrella from the shop blocks one.", `
      <p class="soft" data-show="!tokens">Sabotage is paid for with tokens, so turn those on first.</p>
      <div class="stack" data-show="tokens">${toggle("sab", "Friends can sabotage each other", "", p.sab)}
      <div class="stack" data-show="sab">${priceList("sabs", "Uncheck what you don't want in this challenge.", Object.entries(SABOTAGE).map(([k, x]) => [k, glyph(x.icon), x.name, x.text, t.prices[k], p.sabs.includes(k)]))}
      <div class="pair">${box("heavy", `Extra weight (%)${tip("How much higher the goal gets for the person it hits.")}`, p.heavy, `type="number" min="5" max="200" required`)}${box("hits", `Hits a day${tip("How often one person can be sabotaged in a day.")}`, p.hits, `type="number" min="1" max="20" required`)}</div></div></div>`)])}
    ${editing ? "" : inGroup("The people", [fold("Who's in control", "setup", "shield", "You always control everything. This decides who else can invite people, change the goal or end it. You can set each of those on its own later, under Permissions.", `${radios("setup", "Who can change things and let people in", Object.entries(SETUPS).map(([k, [t]]) => [k, t]), "team")}
      ${radios("vote", `When someone changes something${tip("Whether the others vote on it first.")}`, Object.entries(VOTES), "now")}${findField("ask")}`)])}`;
}
const lookFold = (c) => fold("Icon and color", "look", "palette", "How everyone sees this challenge. Each person can still give it their own dial style and color on their phone.", `<div data-show="!random">${iconPicker(c.face)}</div>${colorPicker(c.color)}`);
const findField = (now) => radios("find", `When friends see it on a profile${tip("Your friends can see the flames on your profile. This decides if they can join from there, or don't see this challenge at all.")}`, Object.entries(FIND), now);
// A list of things that can be sold, each with its own price. rows: key, picture, name, text, price, on.
const priceList = (name, hint, rows) => `<fieldset class="prices" data-prices><p class="soft small">${hint}</p>
  ${rows.map(([k, pic, title, text, cost, on]) => `<div><label class="grow"><input type="checkbox" name="${name}" value="${k}" ${on ? "checked" : ""}><span class="pic">${pic}</span><b>${title}${tip(text)}<small data-wait="${k}"></small></b></label><span class="stepper"><button type="button" data-do="price" data-v="-1" aria-label="${title} cheaper">−</button><input type="number" name="p_${k}" min="0" max="9999" value="${cost}" aria-label="Price of ${title}" inputmode="numeric"><button type="button" data-do="price" data-v="1" aria-label="${title} more expensive">+</button></span><small class="bad" data-over="${k}"></small></div>`).join("")}</fieldset>`;
// Which of the price buttons fits the prices as they are. None, if someone picked their own.
const atLevel = (k, x) => (x ? Math.max(1, Math.round(normalPrice(k) * x)) : 0), priceLevel = (t) => ["0", "0.5", "1", "2"].find((x) => Object.entries({ ...t.prices, ...t.flames }).every(([k, n]) => Number(n) === atLevel(k, Number(x)))) ?? "";
const normalPrice = (k) => FLAMES[k]?.[1] ?? (SHOP[k] ?? SABOTAGE[k]).cost;
// Lists of exercises people put together themselves: for the bonus (b) and for surprise challenges (s).
const exRow = (p, [name, n, unit] = ["", "", ""]) => `<div class="brow"><input name="${p}n" maxlength="30" placeholder="Stretching" aria-label="Exercise" value="${esc(name)}" autocomplete="off"><input name="${p}a" inputmode="decimal" placeholder="5" aria-label="Amount" value="${n}" autocomplete="off"><input name="${p}u" list="units" maxlength="12" placeholder="min" aria-label="Unit" value="${esc(unit)}" autocomplete="off" autocapitalize="none"><button type="button" class="icon" data-do="ex-less" data-p="${p}" aria-label="Remove">${icon.close}</button></div>`;
const exList = (p, list, more = "") => `<div class="stack tight" data-ex="${p}">${(list.length ? list : [undefined]).map((x) => exRow(p, x)).join("")}</div><div class="ideas">${more}${BONUS_IDEAS.map((x, i) => `<button type="button" class="chip" data-do="ex-idea" data-p="${p}" data-v="${i}">${x[0]}</button>`).join("")}</div><button type="button" class="plain" data-do="ex-more" data-p="${p}">Add another</button>`;
const exRead = (d, p) => d.getAll(`${p}n`).map((x, i) => [x.trim(), number(d.getAll(`${p}a`)[i]), cleanUnit(d.getAll(`${p}u`)[i])]).filter(([a, b, c]) => a || b || c);
// The bonus: a surprise or people's own list, every day or on random days.
const bonusField = (c) => { const own = myList(bonusList(c), state.me.units), r = bonusRules(c); return `<div class="stack tight">${toggle("bonusDay", "There's a bonus exercise", "", c.extra > 0)}
  <div class="stack tight" data-show="bonusDay">${radios("bonusWhen", `How often?${tip("Random days are drawn new every week. Everyone gets the same ones, and nobody knows them in advance.")}`, [["daily", "Every day"], ["random", "Random days"]], r.when, "", 2)}
    <div data-show="bonusWhen=random">${radios("bonusTimes", "Days a week", ["1", "2", "3", "4", "5", "6"].map((n) => [n, n]), String(r.times), "", 6)}</div>
    ${radios("bonusKind", "Which one?", [["surprise", "Surprise me"], ["own", "My own"]], own.length ? "own" : "surprise", "", 2)}
    <div data-show="bonusKind=surprise">${radios("extra", "How hard", Object.entries(LEVELS).map(([k, x]) => [k, x[0]]), String(c.extra || 1))}</div>
    <div class="stack tight" data-show="bonusKind=own"><p class="label">Your list${tip("One of these comes up each time. With a single one, it's always the same.")}</p>${exList("b", own, `<button type="button" class="chip" data-do="ex-idea" data-p="b" data-v="same">More of the same</button>`)}
      ${radios("bonusMix", "Order", [["", "As listed"], ["1", "Shuffled"]], r.mix ? "1" : "", "", 2)}</div></div></div>`; };
const surpriseFields = (c) => { const own = myList(ownPool(c), state.me.units); return `${radios("level", `Difficulty${tip("How much of the ready-made exercises. Your own keep the amount you type.")}`, Object.entries(LEVELS).map(([k, x]) => [k, x[0]]), String(c.random || 2))}
  ${ticks("pool", "Pick from", Object.entries(EXERCISES).filter(([k]) => OFFERED.includes(k) || (c.pool ?? "").split(",").includes(k)).map(([k, x]) => [k, x[0], x[1]]), c.pool === NONE ? [] : c.pool ? c.pool.split(",") : OFFERED, "two")}
  <div class="stack tight">${toggle("ownPool", "Add my own exercises", "They're mixed in with the ones you picked above. Uncheck all of those to use only yours.", own.length > 0)}<div class="stack tight" data-show="ownPool">${exList("s", own)}</div></div>
  <p class="soft small">Everyone gets the same exercise each day. Nothing repeats until the list has been through.</p>`; };

// The first page of a new challenge: start with something ready-made or from nothing.
const presetFace = (c) => glyph(c.random ? "dice" : c.face);
const presetTile = (id) => { const c = presetOf(id); return `<button type="button" class="preset" data-do="preset" data-id="${id}" data-key="preset-${id}" data-color="${c.color}"><span class="mark" aria-hidden="true">${presetFace(c)}</span><b>${PRESETS[id][3]}</b><small>${c.line}</small></button>`; };
// ---- The global event: one challenge a year that everybody can join and nobody can change ----
const evInfo = (c) => (state.event?.id === c.id ? state.event : null), evDay = (c) => days(c.day, state.today) + 1, evDays = (c) => days(c.day, c.ends) + 1;
const mostIn = (c) => (isEvent(c) ? c.target : Infinity); // nobody can log more than the day's number
const evSign = (c, side) => `<div class="evsign">${glyph("globe")}<b class="grow">Global event ${c.day.slice(0, 4)}</b><span>${side}</span></div>`;
const evSteps = (c) => { const now = evDay(c), n = 30; return `<div class="evsteps" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${(i / n) * evDays(c) < now ? "on" : ""}" style="height:${6 + (i / (n - 1)) * 94}%"></i>`).join("")}</div>`; };
// Twelve months, each as full as it is over.
const evMonths = (c) => { const now = state.today.slice(0, 7), y = c.day.slice(0, 4); return `<div class="evmonths" role="img" aria-label="Day ${evDay(c)} of ${evDays(c)}">${[..."JFMAMJJASOND"].map((m, i) => { const k = `${y}-${String(i + 1).padStart(2, "0")}`, full = k < now ? 100 : k > now ? 0 : (Number(state.today.slice(8)) / new Date(Date.UTC(Number(y), i + 1, 0)).getUTCDate()) * 100; return `<span class="${k === now ? "now" : ""}"><i><b style="width:${full}%"></b></i>${m}</span>`; }).join("")}</div>`; };
const evPeople = (e) => `${many(e.count, "person").replace("persons", "people")} in, ${show(e.done)} finished today`;
// where: today, new or tour. The tour has its own buttons.
function eventCard(where) {
  const e = state.event, near = e.friends.map((id) => esc(nameOf(id)));
  return `<div class="card event evjoin" data-color="${e.color}">${evSign(e, "Open to everyone")}<div class="evhead"><div class="grow"><h2>${esc(e.title)}</h2><p>One push-up on January 1, two on January 2, and one more every day until you do ${evDays(e)}.</p></div><div class="evnum"><span class="num">${show(e.target)}</span><span>today</span></div></div>${evSteps(e)}
    <ul class="terms"><li>${glyph("target")}<span>Same number for everyone. Nobody can do more than that.</span></li><li>${glyph("trophy")}<span>A ranking for everyone, and one for just your friends</span></li><li>${glyph("users")}<span>${near.length ? `${near.length > 3 ? `${near.slice(0, 3).join(", ")} and ${near.length - 3} more of your friends` : near.length > 1 ? `${near.slice(0, -1).join(", ")} and ${near.at(-1)}` : near[0]} ${near.length > 1 ? "are" : "is"} in. ` : ""}${evPeople(e)}</span></li></ul>
    ${where === "tour" ? "" : `<button type="button" class="main wide" data-do="event-join" data-key="ev-join-${where}">Join</button>`}
    <p class="small soft">Everyone in it can see your nickname, character and push-ups in the ranking.${where === "today" ? ` <button type="button" class="link" data-do="event-off" data-key="ev-off">Not now</button>` : ""}</p></div>`;
}
// The ranking: the first 50, my friends and me.
let evSpan = "month", evWho = "all";
async function eventRanks(c) {
  const old = $("[data-evranks]", sheet); if (!old) openSheet(`<div class="stack" data-evranks>${heading("Ranking")}<p class="soft">Loading…</p></div>`, tint(c));
  const span = evSpan; let got;
  if (!(await attempt(null, async () => { got = await api("event/ranks", { id: c.id, span }); }))) return;
  const box = $("[data-evranks]", sheet); if (!box || span !== evSpan) return; // closed, or another tab by now
  const draw = () => {
    const list = evWho === "all" ? got.people : got.people.filter((p) => p.friend || p.id === state.me.id); let place = 0;
    const rows = list.map((p, i) => { if (evWho === "all") place = p.place; else if (!i || p.amount !== list[i - 1].amount) place = i + 1; return { ...p, place }; }), me = rows.findIndex((p) => p.id === state.me.id);
    const row = (p) => `<${p.friend ? `button type="button" data-do="person" data-id="${p.id}"` : "div"} class="rank ${p.place === 1 && p.amount ? "top" : ""} ${p.id === state.me.id ? "mine" : ""}"><span class="num place">${show(p.place)}</span>${avatar(p)}<span><span class="nm">${p.id === state.me.id ? "You" : esc(p.name)}</span><span class="tagline soft">${p.days ? `${many(p.days, "day")} finished` : "Just joined"}</span></span><span class="pts"><span class="num">${show(p.amount)}</span><br><span class="small soft">${p.amount === 1 ? "push-up" : "push-ups"}</span></span></${p.friend ? "button" : "div"}>`;
    box.innerHTML = `${heading("Ranking")}<div class="event evtotal">${evSign(c, `Day ${evDay(c)} of ${evDays(c)}`)}<div class="tiles"><div class="tile"><span class="num">${show(got.total)}</span><span>push-ups together</span></div><div class="tile"><span class="num">${show(got.count)}</span><span>${got.count === 1 ? "person" : "people"} in</span></div><div class="tile"><span class="num">${me < 0 ? "–" : `#${show(rows[me].place)}`}</span><span>your place</span></div></div></div>
      ${segment("ev-span", evSpan, [["month", datePart(state.today, { month: "long" })], ["year", "All year"]])}${segment("ev-who", evWho, [["all", "Everyone"], ["friends", "Friends"]])}
      <div class="ranklist">${rows.map(row).join("")}</div>${evWho === "friends" && rows.length < 2 ? `<p class="soft">None of your friends are in yet. Tell them to join, it takes one tap.</p>` : ""}
      <p class="soft small">${evWho === "all" && got.count > 50 ? "The first 50, your friends and you. " : ""}Everyone has the same number each day, so whoever misses the fewest days wins. A new month starts from zero.</p>`;
  };
  box.onclick = (e) => { const b = e.target.closest("[data-do=ev-span], [data-do=ev-who]"); if (!b) return; e.stopPropagation(); if (b.dataset.do === "ev-who") { evWho = b.dataset.v; draw(); } else if (b.dataset.v !== evSpan) { evSpan = b.dataset.v; eventRanks(c); } };
  draw();
}
const joinEvent = (b) => attempt(b ?? null, async () => {
  const { id } = await api("event/join"); store.set("event-off", ""); await refresh(); refreshBoard().catch(() => {}); if (sheet.open) sheet.close(); tab = "today"; render();
  buzz([40, 40, 80]); confetti(); toast(`You're in. Today's number is ${show(findC(id)?.target ?? 1)}.`); $(`[data-card="${id}"]`, app)?.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
});
function startPage() {
  const ids = (g) => Object.keys(PRESETS).filter((k) => PRESETS[k][0] === g);
  openSheet(`<div class="stack">${heading("New challenge")}<button type="button" class="plain wide own" data-do="preset" data-id="own" data-key="preset-own">${icon.plus}Make my own</button><button type="button" class="plain wide own" data-do="shared" data-key="shared">${glyph("layers")}Shared goal<span class="soft small">one number, all of you</span></button>
    ${state.event && !state.event.joined ? eventCard("new") : ""}
    <div><h3 class="group">${GROUPS.top}</h3><div class="presets">${ids("top").map(presetTile).join("")}</div></div>
    <details class="fold"><summary><b>More to pick from</b><span class="soft small">${Object.keys(PRESETS).length - ids("top").length}</span></summary><div class="stack">${Object.entries(GROUPS).slice(1).map(([g, t]) => `<div><h3 class="group">${t}</h3><div class="presets">${ids(g).map(presetTile).join("")}</div></div>`).join("")}</div></details>
    <p class="soft small center">You can change everything before it starts, and most of it later.</p></div>`);
}
// In the units this person uses. 5 km becomes 3 miles, not 3.11.
function presetIn(id) {
  const c = presetOf(id) ?? { daily: 1, tokens: "", play: "", length: 0 }, to = swapUnit(c.unit, state.me.units), round = (n) => (n ? (n < 3 ? Math.round(n * to[1] * 10) / 10 || 0.1 : Math.round(n * to[1])) : n);
  return to ? { ...c, unit: to[0], base: round(c.base), step: round(c.step), cap: round(c.cap) } : c;
}
// The setup itself. from: an old challenge to copy. Otherwise start is a preset, or an empty one.
function builder(from = null, start = {}) {
  const c = from ?? start, mine = from?.owner === state.me.id, was = from ? new Set(from.members) : null, length = from ? (c.daily ? (c.ends ? days(c.day, c.ends) + 1 : 0) : 1) : c.length ?? 0;
  openSheet(`<form data-form="challenge">${heading(from ? "Set it up again" : start.title ? "Make it yours" : "New challenge")}${mine ? `<input type="hidden" name="from" value="${c.id}">` : ""}
    <div class="preview" data-preview aria-live="polite"></div>
    ${radios("random", `What kind?${tip("One exercise is the same thing every day. A surprise is a different one each day, the same for everybody.")}`, [["", "One exercise"], ["1", "Daily surprise"]], c.random ? "1" : "", "", 2)}
    <label class="field"><span>Name</span><input name="title" maxlength="40" required placeholder="Push-ups" value="${esc(c.title ?? "")}" autocomplete="off"></label>
    <div class="pair" data-show="!random">${box("target", `Goal a day${tip("How much everyone does each day. With a goal that goes up, this is the first day.")}`, c.base ? tidy(c.base) : "", `required placeholder="30"`)}
    ${unitField(c.random ? "reps" : c.unit)}</div>${ownUnit(c.random ? "reps" : c.unit)}${unitList()}
    <div data-show="lasts!=1">${growField(c)}</div>
    <div class="stack" data-show="random">${surpriseFields(c)}</div>
    ${lastsField(length)}
    ${radios("start", "Starts", [["today", "Today"], ["tomorrow", "Tomorrow"]], "today", "", 2)}
    <div class="stack" data-show="lasts!=1">${radios("style", `How do you want to play?${tip("One tap sets everything below. You can still change any of it.")}`, Object.entries(STYLES).map(([k, [t]]) => [k, t]), !from && !c.play && !c.breaks && !c.h2h ? "normal" : "", "", 4)}
      <p class="soft small" data-style></p>
      <div><h3>Everything else</h3><p class="soft small">It's all set already. Open what you want to change.</p></div>
      <div class="advanced">${advanced(c, false)}</div></div>
    <div class="advanced">${lookFold(c)}</div>
    ${state.friends.length ? guestList(state.friends, "Who do you want to ask?", was) : `<p class="note soft">No friends added yet. Start on your own and invite them later.</p>`}
    <div class="savebar on">${cancel}<button class="main" data-go></button></div></form>`, c.color);
  const f = $("form", sheet);
  wireGuests(f, (n) => (n ? `Add and invite ${n}` : state.friends.length ? "Add just for me" : "Add challenge"));
  f.addEventListener("change", (e) => {
    if (e.target.name === "style") fill(f, { ...NORMAL, ...STYLES[e.target.value][2] });
    else if (e.target.closest(".advanced") && !["icon", "color"].includes(e.target.name)) for (const r of $$("[name=style]", f)) r.checked = false; // it's their own mix now
  });
  wire(f);
  const typed = () => JSON.stringify([...new FormData(f)].filter(([, v]) => typeof v === "string")), was_ = typed();
  dirty = () => f.isConnected && typed() !== was_;
}
// Shows the fields that matter right now, and says in a few words what each closed fold holds.
function wire(f) {
  const update = () => {
    const d = new FormData(f);
    for (const el of $$("[data-show]", f)) {
      const [, not, name, , value] = el.dataset.show.match(/^(!?)(\w+)(!?=(.*))?$/), differs = el.dataset.show.includes("!="), v = d.get(name) ?? "";
      const on = value === undefined ? !!v !== !!not : (v === value) !== differs;
      el.hidden = !on;
    }
    // A hidden field can't stop the form from being sent.
    for (const i of $$("input, select", f)) if (i.name) i.disabled = false;
    for (const el of $$("[data-show][hidden]", f)) for (const i of $$("input[required], input[type=number]", el)) i.disabled = true;
    const b = collect(f), say = (k, t) => { const el = $(`[data-sum=${k}]`, f); if (el) { el.textContent = t; el.closest(".fold").classList.toggle("off", ["Off", "None", "Every day the same"].includes(t)); } };
    if (b.random && f.elements.title && !f.elements.title.value.trim()) f.elements.title.placeholder = "Daily surprise"; else if (f.elements.title) f.elements.title.placeholder = "Push-ups";
    if (f.elements.title) f.elements.title.required = !b.random;
    say("rest", b.rest === "every" ? `After every ${many(Math.max(1, b.restEvery), "workout day")}` : b.rest === "days" && b.restDays ? [...b.restDays].map((x) => weekdays[x]).join(", ") : "None");
    say("mix", cleanMix(b.mix) ? mixText({ week_mix: cleanMix(b.mix) }) : "Every day the same"); say("bonus", b.extra ? (b.bonusWhen.when === "random" ? `${many(Number(b.bonusWhen.times), "day")} a week` : "Every day") : "Off");
    say("stack", b.stack ? `${many(b.stackDays, "day")} late, ${show(b.stackRate)}%` : "Off"); say("tokens", b.tokens.on ? (b.tokens.pay ? `${b.tokens.pay} a day` : "By difficulty") : "Off"); say("breaks", b.breaks.on ? `Up to ${many(Number(b.breaks.max) || BREAKS.max, "day")}` : "Off");
    if (b.tokens.on) {
      const rate = perDay({ pay: b.tokens.pay, hard: b.tokens.hard.map(Number), bonus: b.tokens.bonus }), wait = (n) => (!Number(n) ? "Free" : rate ? `About ${many(Math.max(1, Math.round(n / rate)), "day")}` : ""), on = Object.values(b.tokens.flames).map(Number);
      for (const el of $$("[data-wait]", f)) el.textContent = wait(raw_(f, `p_${el.dataset.wait}`));
      const worth = $("[data-worth]", f); if (worth) worth.textContent = rate ? `A solid goal every day brings in about ${Math.round(rate * 7)} tokens a week.${on.length && Math.max(...on) ? ` The most expensive flame takes ${wait(Math.max(...on)).toLowerCase()} to earn.` : ""}` : "Nobody earns anything like this.";
      say("items", b.tokens.items.length ? `${b.tokens.items.length} of ${SHOP_ALL.length} in the shop` : "None"); say("fl", on.length ? `${on.length} for sale` : "None"); say("limits", [b.tokens.bonus ? "Bonus tokens" : "No bonus tokens", b.tokens.max ? `wallet holds ${b.tokens.max}` : "", b.tokens.week ? `${b.tokens.week} power-ups a week` : ""].filter(Boolean).join(", "));
    }
    say("bets", b.play.bets ? (b.tokens.on ? `Up to ${b.play.bet} each` : "For bragging") : "Off"); say("setup", b.perms ? SETUPS[f.elements.setup?.value]?.[0] ?? "" : "");
    for (const el of $$("[data-over]", f)) el.textContent = b.tokens.max && Number(b.tokens.prices[el.dataset.over] ?? b.tokens.flames[el.dataset.over]) > b.tokens.max ? "Over this challenge's limit" : ""; say("sab", b.play.sab && b.tokens.on ? "On" : "Off"); say("duel", b.teams ? "Two teams" : b.h2h ? "On" : b.stake ? "Stakes" : "Off"); say("look", b.color ? b.color[0].toUpperCase() + b.color.slice(1) : "");
    const debt = $("[data-debt]", f), goal = b.target || 50;
    if (debt) debt.textContent = `Miss a day with a goal of ${show(goal)} and you owe ${show(Math.ceil(goal * (1 + b.stackRate / 100)))} the next day, on top of that day's goal. Your flame keeps burning while you can still pay.`;
    for (const el of $$(".tinted", f)) el.dataset.color = b.color || "green";
    const runs = $("[data-lasts]", f); if (runs) runs.textContent = b.length > 0 ? `Last day: ${dateText(until(startOf(f), b.length))}${b.length > 1 ? `, ${many(b.length, "day")}` : ""}.` : b.length < 0 ? "Pick a day that's still to come." : "";
    const style = $("[data-style]", f); if (style) style.textContent = STYLES[d.get("style")]?.[1] ?? "Your own mix.";
    const grow = $("[data-growth]", f); if (grow) grow.textContent = b.target > 0 && b.step > 0 ? growthText(b) : "";
    preview(f, b);
  };
  f.addEventListener("input", (e) => {
    if (e.target.name === "priced") for (const i of $$("[data-prices] input[type=number]", f)) i.value = atLevel(i.name.slice(2), Number(e.target.value));
    else if (/^p_/.test(e.target.name ?? "")) { const now = priceLevel(tokenRules({ tokens: cleanTokens(collect(f).tokens) })); for (const r of $$("[name=priced]", f)) r.checked = r.value === now; }
    update();
  }); f.addEventListener("change", update);
  update();
}
// Reads the whole form into what the server expects.
const raw_ = (f, k) => f.elements[k]?.value;
const startOf = (f) => (f.elements.start?.value === "tomorrow" ? addDays(state.today, 1) : f.dataset.from || state.today);
function lengthOf(f, v) {
  if (v("lasts") !== "custom") return Number(v("lasts") ?? 0);
  if (v("until") === "days") return Math.round(number(v("lastDays"))) || -1;
  const from = startOf(f), n = days(from, v("until") === "year" ? yearEnd(from) : f.elements.lastDate.value || from) + 1;
  return n > 0 ? n : -1;
}
function collect(f) {
  const d = new FormData(f), v = (k) => d.get(k), n = (k) => number(v(k)), raw = (k) => f.elements[k]?.value; // raw also reads fields that are hidden right now
  const own = v("bonusKind") === "own" ? exRead(d, "b") : [], blank = [["", 0, ""]];
  return { title: v("title") || (v("random") ? "Daily surprise" : ""), target: n("target"), unit: v("unit") === "custom" ? raw("ownUnit") : v("unit"), icon: v("icon"), length: lengthOf(f, v), start: v("start"), random: !!v("random"), level: Number(v("level")), pool: d.getAll("pool"),
    extra: v("bonusDay") && !v("random") ? Number(v("extra")) : 0, bonus: v("bonusKind") === "own" && !own.length ? blank : own, bonusWhen: { when: v("bonusWhen"), times: v("bonusTimes"), mix: !!v("bonusMix") }, customs: !v("ownPool") ? [] : exRead(d, "s").length ? exRead(d, "s") : blank,
    color: v("color"), stake: v("stake") ?? "", step: v("grow") ? n("step") : 0, stepEvery: number(raw("stepEvery")) || 1, cap: v("grow") ? n("cap") : 0, rest: v("rest"), restEvery: n("restEvery"), restDays: d.getAll("restDays").join(""), h2h: !!v("h2h"), teams: !!v("h2h") && !!v("teams"), stack: !!v("stack") && !v("random"), stackDays: n("stackDays"), stackRate: n("stackRate"),
    mix: v("mixed") ? [0, 1, 2, 3, 4, 5, 6].map((i) => ({ l: number(raw("lightPct")), h: number(raw("hardPct")) })[v(`mix${i}`)] ?? 100) : "",
    breaks: { on: !!v("breaks"), max: raw("breakMax"), count: raw("breakCount"), vote: v("breakVote"), who: v("breakWho"), own: v("breakOwn"), soon: !!v("breakSoon"), gap: raw("breakGap") },
    tokens: { on: !!v("tokens"), pay: v("pay") === "own" ? number(raw("payOwn")) : n("pay"), hard: [0, 1, 2].map((i) => raw(`hard${i}`)), bonus: !!v("bonus"), gift: raw("gift"), max: number(raw("max")), week: number(raw("week")), items: d.getAll("items"),
      flames: Object.fromEntries(d.getAll("fl").map((k) => [k, raw(`p_${k}`)])), prices: Object.fromEntries([...Object.keys(SHOP), ...Object.keys(SABOTAGE)].map((k) => [k, raw(`p_${k}`)])) },
    perms: v("setup") ? { ...SETUPS[v("setup")][1], vote: v("vote"), find: v("find") } : undefined,
    play: { bets: !!v("bets"), bet: raw("bet"), sab: !!v("sab"), hits: raw("hits"), heavy: raw("heavy"), sabs: d.getAll("sabs") } };
}
// Shows at the top what's being made: the name, what it asks for, and how the goal moves until the end.
function preview(f, b) {
  const el = $("[data-preview]", f); if (!el) return;
  const day = startOf(f), c = { daily: b.length === 1 ? 0 : 1, day, title: b.title, unit: b.unit, target: b.target, step: b.step, step_every: b.stepEvery, cap: b.cap, week_mix: cleanMix(b.mix), rest_every: b.rest === "every" ? Math.max(1, b.restEvery) : 0, rest_days: b.rest === "days" ? b.restDays : "" }, ok = b.random || b.target > 0, n = b.length > 0 ? Math.min(b.length, 1000) : 28;
  const when = `${b.length === 1 ? "One day" : b.length > 1 ? many(b.length, "day") : "No end"}, starts ${b.start === "tomorrow" ? "tomorrow" : "today"}`, top = `<div class="row"><span class="mark" aria-hidden="true">${glyph(b.random ? "dice" : b.icon)}</span><div class="grow"><b>${esc(b.title || "Your challenge")}</b><p class="soft small">${ok ? `${b.random ? `${LEVELS[b.level]?.[0] ?? "Medium"} surprise every day` : b.step > 0 && b.length !== 1 ? `Starts at ${esc(many2(b.target, b.unit || "reps"))} a day and goes up` : `${esc(many2(b.target, b.unit || "reps"))}${b.length === 1 ? "" : " a day"}`}. ${when}.` : "Type a goal and you'll see here how it goes."}</p></div></div>`;
  el.dataset.color = b.color || "green";
  const open = $("details", el)?.open;
  if (b.random || !ok || b.length === 1 || b.length < 0) { el.innerHTML = top; return; }
  const all = Array.from({ length: n }, (_, i) => addDays(day, i)).map((d) => (isRest(c, d) ? 0 : goalOn(c, d))), high = Math.max(...all), bars = Math.min(n, 40), at = (i) => Math.round((i * (n - 1)) / Math.max(1, bars - 1)), last = all.findLastIndex((x) => x > 0), total = all.reduce((x, y) => x + y, 0), half = Math.floor(n / 2), mid = all.slice(half).findIndex((x) => x > 0) + half, rated = effort(b.title, b.unit, all[0] || b.target), later = effort(b.title, b.unit, all[last] || b.target);
  const ends = b.length > 0 || b.step > 0 || c.week_mix ? [0, mid, last].filter((x, i, l) => x >= 0 && l.indexOf(x) === i) : [];
  el.innerHTML = `${top}<div class="bars" aria-hidden="true">${Array.from({ length: bars }, (_, i) => all[at(i)]).map((x) => `<i class="${x ? "" : "off"}" style="height:${x ? Math.max(6, Math.round((x / high) * 100)) : 6}%"></i>`).join("")}</div>
    ${ends.length ? `<div class="marks">${ends.map((i) => `<span><b class="num">${show(all[i] || b.target)}</b> day ${i + 1}</span>`).join("")}</div>` : ""}
    <p class="soft small">${b.length > 0 ? `${many2(tidy(total), esc(b.unit))} in total. ` : ""}${later > rated ? `It starts ${EFFORT[rated].toLowerCase()} (${XP.quest[rated]} XP) and gets ${EFFORT[later].toLowerCase()} (${XP.quest[later]} XP).` : `${EFFORT[rated]} goal: ${XP.quest[rated]} XP if it's your hardest quest of the day.`}</p>
    <details ${open ? "open" : ""}><summary class="small">Show the first two weeks</summary><div class="plan">${planCells(c, day, b.length > 0 ? Math.min(14, b.length) : 14)}</div></details>`;
}
// What the goal does over time, in one sentence.
const pace = (c) => { const n = c.step_every ?? c.stepEvery ?? 1; return n > 1 ? `every ${n} workout days` : "every workout day"; };
const growthText = (b) => { const steps = b.cap > b.target ? Math.ceil((b.cap - b.target) / b.step) : 0; return `${show(b.target)} at first, then ${show(tidy(b.target + b.step))}, then ${show(tidy(b.target + b.step * 2))}. It goes up ${pace(b)}${steps ? ` and reaches ${show(b.cap)} after ${many(steps * (b.stepEvery || 1), "workout day")}` : ""}.`; };
const mixText = (c) => { const m = mixOf(c), on = (test, word) => { const d = [1, 2, 3, 4, 5, 6, 0].filter((i) => test(m[i])); return d.length ? `${word} on ${d.map((i) => weekdays[i]).join(", ")} (${m[d[0]]}%)` : ""; }; const t = [on((x) => x < 100, "Light"), on((x) => x > 100, "Hard")].filter(Boolean).join(", "); return t && t[0] + t.slice(1).replace("Hard on", "hard on"); };
const planCells = (c, from, n) => Array.from({ length: n }, (_, i) => addDays(from, i)).map((d) => (isRest(c, d) ? `<div class="rest"><b>Rest</b>${dayName(d)}</div>` : `<div><b>${show(goalOn(c, d))}</b>${dayName(d)}</div>`)).join("");

function details(c) {
  const me = mineIn(c), mine = c.owner === state.me.id, last = c.lastWeek, from = state.today > c.day ? state.today : c.day, t = tokenRules(c), alone = othersIn(c).length === 0;
  const left = c.ends ? Math.min(14, days(from, c.ends) + 1) : 14, p = c.pref ?? { friend: true, play: true, week: true, streak: true, remind: "" };
  const tool = (what, i, t, n = "") => `<button type="button" class="plain" data-do="${what}" data-id="${c.id}">${i === "chat" ? icon.chat : glyph(i)}<span>${t}</span>${n ? `<span class="dot">${n}</span>` : ""}</button>`, edits = may(c, "edit") || may(c, "look");
  openSheet(`<div class="stack">${heading(`${face(c)} ${esc(c.title)}`)}<p class="soft">${goalLine(c)}</p>
    <div class="tools">${isEvent(c) ? tool("event-ranks", "trophy", "Ranking") : tool("people", "users", `People (${c.people.length})`, c.waits.length || "")}${may(c, "invite") ? tool("ask", "mail", "Invite people") : ""}${alone || isEvent(c) ? "" : tool("room", "chat", "Chat", c.room || "")}${c.teams ? tool("teams", "swords", "Teams") : ""}${c.shared ? "" : tool("dial", "target", "Dial style")}${c.daily && !c.shared ? tool("flame", "flame", "Flame") : ""}${c.daily && t.on ? tool("shop", "coins", `Shop (${me.tokens})`) : ""}
      ${(edits || c.daily) && !isEvent(c) ? tool("edit", "swap", edits ? "Change it" : "Suggest a change") : ""}${c.daily && (breakRules(c).on || nextPause(c, state.today)) ? tool("pause", "pause", nextPause(c, state.today) ? "The break" : "Take a break") : ""}${mine ? tool("perms", "shield", "Permissions") : ""}</div>
    ${c.stake ? `<div class="note"><b>At stake:</b> ${esc(c.stake)}</div>` : ""}
    ${last ? `<div class="note">${last.team?.length ? `${last.team.includes(state.me.id) ? "Your team" : "The other team"} won last week.` : last.winner ? `${nameOf(last.winner) === "You" ? "You" : esc(nameOf(last.winner))} won last week.` : "Nobody won last week."} </div>` : ""}
    ${c.edit ? `<div class="note"><b>${c.edit.by === state.me.id ? "Your suggestion" : `${esc(nameOf(c.edit.by))}'s suggestion`}</b>${termList(changesIn(c).map((x) => ["bulletin", x]))}<p class="soft small">${waiting(c).length ? `Waiting for ${listNames(waiting(c))}.` : ""}</p>${c.edit.by === state.me.id ? `<button class="plain wide" data-do="edit-no" data-id="${c.edit.id}">Take it back</button>` : ""}</div>` : ""}
    ${termList(terms(c))}
    ${c.daily && !c.random && !c.shared ? `<div><h3 style="margin-bottom:8px">Coming up</h3><div class="plan">${planCells(asRule(c), from, left)}</div></div>` : ""}
    <details class="fold"><summary><b>Notifications</b><span class="soft small">${p.remind === "off" ? "No reminders" : p.remind ? clockOf(p.remind) : "Normal"}</span></summary><form data-prefs="${c.id}">
      ${alone ? "" : toggle("friend", "A friend finishes", "When someone in it reaches their goal.", p.friend)}${alone || !c.daily || c.shared || isEvent(c) ? "" : toggle("play", "Bets, sabotage and brags", "When someone starts a bet, sabotages you or brags.", p.play)}${alone || isEvent(c) ? "" : toggle("chat", "Chat messages", "When a friend writes in this challenge's chat.", p.chat !== false)}${c.h2h ? toggle("week", "Weekly results", "Who won, every Monday.", p.week) : ""}${c.daily && !c.shared ? toggle("streak", isEvent(c) ? "My streak" : "Streaks, mine and theirs", isEvent(c) ? "The last call before yours ends." : "The last call before yours ends, and when someone else's goes out.", p.streak) : ""}
      ${radios("remind", `Reminder${tip("Normal uses the time from Settings.")}`, [["", "Normal"], ["own", "Own time"], ["off", "Off"]], p.remind === "off" ? "off" : p.remind ? "own" : "")}
      <div data-show="remind=own">${timeField("at", "Remind me at", p.remind && p.remind !== "off" ? p.remind : state.me.remindAt)}</div></form></details>
    ${may(c, "end") ? `<button class="link danger" data-do="end" data-id="${c.id}">End this challenge</button>` : ""}
    ${mine ? (alone ? "" : `<p class="soft small">To leave without ending it, hand it to someone else first. Tap their name under People.</p>`) : `<button class="link danger" data-do="leave" data-id="${c.id}">Leave this challenge</button>`}</div>`, tint(c));
  const f = $("form[data-prefs]", sheet);
  wire0(f);
  f.addEventListener("change", () => { if (!f.reportValidity()) return; const d = new FormData(f); const on = (k) => (f.elements[k] ? !!d.get(k) : p[k]);
    const body = { friend: on("friend"), play: on("play"), week: on("week"), streak: on("streak"), chat: f.elements.chat ? !!d.get("chat") : p.chat !== false, remind: d.get("remind") === "own" ? d.get("at") : d.get("remind") };
    attempt(null, async () => { await api("challenge/notify", { id: c.id, ...body }); for (const x of [c, findC(c.id)]) if (x) x.pref = body; toast("Saved"); }); });
}
// A small form that only needs its fields shown and hidden.
function wire0(f) {
  const update = () => { const d = new FormData(f); for (const el of $$("[data-show]", f)) { const [name, value] = el.dataset.show.split("="); el.hidden = d.get(name) !== value; } };
  f.addEventListener("change", update); update();
}
function editSheet(c) {
  if (c.shared) return sharedForm(c, true);
  const from = state.today > c.day ? state.today : c.day, alone = othersIn(c).length === 0, soon = changesFrom(c, state.today), goal = c.random ? c.target : goalOn(asRule(c), soon, true), base = { ...c, base: goal };
  const vote = permsOf(c).vote, free = alone || !c.daily || (may(c, "edit") && may(c, "look") && vote === "now"), who = vote === "now" ? "Someone who runs this challenge has to say yes first." : vote === "most" ? "More than half have to say yes first." : "Everyone has to say yes first.";
  openSheet(`<form data-form="edit" data-from="${from}" data-shade="${c.color || "green"}">${unitList()}<input type="hidden" name="id" value="${c.id}"><input type="hidden" name="random" value="${c.random ? 1 : ""}">${heading(free ? "Change challenge" : "Suggest a change")}
    ${free ? "" : `<p class="soft">${who}${may(c, "look") ? " Name, look and stakes change right away." : ""}</p>`}
    <label class="field"><span>Name</span><input name="title" maxlength="40" required value="${esc(c.title)}" autocomplete="off"></label>
    ${c.daily ? `${c.random ? surpriseFields(c) : box("target", `Goal from ${soon === c.day ? "the first day" : "tomorrow"} (${c.unit})`, tidy(goal), "required") + growField(c)}
    <p class="soft small">A new goal or new rest days start ${soon === c.day ? "with the challenge" : "tomorrow, so today stays fair"}. Streaks stay.</p>
    ${lastsField(c.ends ? days(from, c.ends) + 1 : 0, "Lasts from today", c.ends)}
    <div class="advanced">${advanced(base, true)}${inGroup("The look", [lookFold(c)])}</div>` : `<label class="field">What's at stake (optional)<input name="stake" maxlength="60" value="${esc(c.stake)}" autocomplete="off"></label>${iconPicker(c.icon)}${colorPicker(c.color)}`}
    ${saveBar(free ? "Save" : "Send")}</form>`, tint(c));
  wire($("form", sheet)); guard($("form", sheet));
}

// ---- Logging with the dial: one full turn is one daily goal ----
const stepFor = (goal) => [0.05, 0.1, 0.25, 0.5, 1, 5, 10, 50, 100, 500, 1000].find((s) => goal / s <= 130) ?? 1000;
function logSheet(c) {
  const me = mineIn(c), goal = me.goal, whole = isWhole(c.unit, goal), tick = Math.max(stepFor(goal), whole ? 1 : 0);
  const day = state.today; let raw = me.amount, value = me.amount, angle = null;
  const jump = [5, 10, 25, 50, 100, 250, 500, 1000, 2500].findLast((s) => s <= goal / 4 && s > tick);
  const debt = me.owed ?? [], all = Math.round((goal + debt.reduce((n, o) => n + o.amount, 0)) * 100) / 100;
  openSheet(`<div class="stack">${heading(nameToday(c))}<div class="wheel" role="slider" tabindex="0" aria-label="${c.unit} done today" aria-valuemin="0" aria-valuemax="${Math.min(goal * 3, mostIn(c))}">
      <svg viewBox="0 0 200 200" aria-hidden="true"><circle class="rim" cx="100" cy="100" r="91"/><circle class="under" cx="100" cy="100" r="91"/><circle class="lap gap" cx="100" cy="100" r="91" pathLength="100"/><circle class="lap" cx="100" cy="100" r="91" pathLength="100"/>
      <g data-turn><circle class="knob" cx="100" cy="100" r="78"/><circle class="ridge" cx="100" cy="100" r="72" pathLength="356"/><circle class="grip" cx="100" cy="34" r="13"/></g></svg>
      <div class="read"><span class="num" data-value></span><span class="soft" data-left></span></div></div>
    <p class="soft small" style="text-align:center">${c.shared ? "Turn the dial. One full turn is an equal part for today." : debt.length ? `${show(goal)} is today's goal. ${show(all)} also pays off ${debt.map((o) => dayName(o.day)).join(" and ")}.` : isEvent(c) ? `Turn the dial. ${show(c.target)} is today's number for everyone, and the most you can log.` : "Turn the dial. One full turn is your goal."}</p>
    <div class="nudge">${[-tick, tick, ...(jump && jump < mostIn(c) ? [jump] : [])].map((n) => `<button type="button" class="plain" data-nudge="${n}">${n < 0 ? "−" : "+"}${show(Math.abs(n))}</button>`).join("")}<button type="button" class="plain" data-nudge="goal">Full goal</button>${debt.length ? `<button type="button" class="plain" data-nudge="all">${show(all)}</button>` : ""}</div>
    ${timerButton(c, "wide icontext")}<button class="main wide" data-save></button></div>`, tint(c));
  const wheel = $(".wheel", sheet), laps = $$(".lap", sheet), under = $(".under", sheet), max = Math.min(1e6, goal * 20, mostIn(c));
  const draw = () => {
    const pct = (value / goal) * 100, over = pct > 100;
    $("[data-turn]", sheet).setAttribute("transform", `rotate(${(raw / goal) * 360} 100 100)`);
    const n = over ? Math.ceil(pct / 100 - 1e-9) - 1 : 0, part = pct - n * 100;
    for (const l of laps) { l.style.strokeDasharray = `${part} 200`; l.style.opacity = pct && (n || !l.classList.contains("gap")) ? 1 : 0; }
    wheel.style.setProperty("--dial", lapColor(n)); under.style.stroke = lapColor(n - 1); under.style.opacity = n ? 1 : 0;
    $("[data-value]", sheet).textContent = show(value);
    $("[data-left]", sheet).textContent = value < goal ? `${show(Math.round((goal - value) * 100) / 100)} to go` : over ? `${show(Math.round((value - goal) * 100) / 100)} over goal` : "Goal reached";
    $("[data-save]", sheet).textContent = `Save ${show(value)} ${unitFor(value, c.unit)}`;
    wheel.setAttribute("aria-valuenow", value); wheel.setAttribute("aria-valuetext", `${show(value)} ${unitFor(value, c.unit)}`);
  };
  const set = (next, snap = true) => {
    raw = Math.min(max, Math.max(0, next));
    let v = snap ? Math.round(raw / tick) * tick : raw;
    if (snap && Math.abs(raw - goal) <= tick / 2) v = goal; // odd goals are always reachable
    v = Math.round(v * 100) / 100;
    if (Math.abs(v - goal) < 0.0051) v = goal; // 5 km is 3.1069 miles, not 3.11
    if (v !== value) buzz(value < goal && v >= goal ? [30, 40, 60] : 6);
    value = v; draw();
  };
  const at = (e) => { const b = wheel.getBoundingClientRect(); return (Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180) / Math.PI; };
  wheel.onpointerdown = (e) => { angle = at(e); wheel.setPointerCapture(e.pointerId); };
  wheel.onpointermove = (e) => {
    if (angle === null) return;
    const now = at(e), turn = ((now - angle + 540) % 360) - 180;
    angle = now; set(raw + (turn / 360) * goal);
  };
  wheel.onpointerup = wheel.onpointercancel = () => { angle = null; raw = value; draw(); };
  wheel.onkeydown = (e) => {
    const by = { ArrowUp: tick, ArrowRight: tick, ArrowDown: -tick, ArrowLeft: -tick, PageUp: goal / 4, PageDown: -goal / 4 }[e.key];
    if (by) { e.preventDefault(); set(value + by); }
  };
  for (const b of $$("[data-nudge]", sheet)) b.onclick = () => (b.dataset.nudge === "goal" ? set(Math.max(goal, value), false) : b.dataset.nudge === "all" ? set(Math.max(all, value), false) : set(value + Number(b.dataset.nudge), false));
  $("[data-save]", sheet).onclick = (e) => saveAmount(c, value, e.currentTarget, day);
  draw(); wheel.focus({ preventScroll: true });
}
const xpLine = (res) => [...(res.xp ? [`<div class="earned"><b>Quest of the day${res.boost > 1 ? `, ${show(res.boost)}× streak` : ""}</b><span class="xp">+${res.xp} XP</span></div>`] : []), ...(res.achievements ?? []).map((a) => `<div class="earned"><b>${glyph(a.icon)} ${a.name}</b><span class="xp">+${a.xp} XP</span></div>`)].join("");
// Adds what the stopwatch or the tap counter measured to what's already logged today.
function timeIt(c) {
  const me = mineIn(c), sec = timed(c.unit) || 1, at = { title: nameToday(c), color: tint(c), unit: c.unit, save: (n) => saveAmount(findC(c.id) ?? c, Math.round((mineIn(findC(c.id) ?? c).amount + n) * 100) / 100) };
  if (canTime(c)[0] === "timer") stopwatch({ ...at, goal: me.goal * sec, done: me.amount * sec, per: sec }); else counter({ ...at, goal: Math.max(1, Math.ceil(me.goal)), done: me.amount, most: mostIn(c) });
}
// day: the day the amount belongs to. A dial left open overnight still shows yesterday's number, so it's never saved as today's.
async function saveAmount(c, amount, button, day = state.today) {
  amount = Math.min(amount, mostIn(c));
  const before = mineIn(c).done;
  return attempt(button, async () => { quiet = true; try {
    const was = level(state.me.xp).n, me = mineIn(c), then = mineIn(c.was ?? c), all = (p) => p.goal + (p.owed ?? []).reduce((n, o) => n + o.amount, 0);
    const real = original(c, amount, [[me.goal, then.goal], [me.amount, then.amount], [all(me), all(then)]]), res = await api("log", { id: c.id, amount: real, day }).catch(async (e) => { if (e.offline) { keepForLater(c, real, day); return { off: true, earned: [], xp: 0, paid: [], achievements: [] }; } if (e.status === 409) { await refresh().catch(() => {}); if (!isFull()) sheet.close(); } throw e; }), done = amount >= me.goal - 0.0051;
    if (res.off) { const now = findC(c.id) ?? c; buzz(30); if (done && !before) celebrate(now, res, done, null); else sheet.close(); toast("No internet. Saved on this phone and sent later."); return; }
    const older = waitingNow(); if (older.length) store.set("queue", JSON.stringify(older.filter((q) => q.id !== c.id || q.day !== day))); // what was waiting is out of date now
    await refresh().catch(() => {});
    for (const k of cals.keys()) if (k.startsWith(`${state.me.id}:`)) cals.delete(k);
    earnedMedals(res.medals ?? []); if (res.goal) news.push({ kind: "goal", title: c.title, xp: res.goal.xp, text: asksFor(c) });
    refreshBoard().catch(() => {}); if (tab === "profile") loadCal(state.me.id).then(render).catch(() => {}); profiles.delete(state.me.id); if (tab === "profile" || (done && !before) || res.achievements.length) loadProfile(state.me.id).then(render).catch(() => {});
    const now = level(state.me.xp), up = now.n > was ? now : null;
    if ((done && !before) || res.achievements.length || up) celebrate(findC(c.id) ?? c, res, done, up);
    else { sheet.close(); toast(res.paid.length ? `Saved. ${res.paid.map(dayName).join(" and ")} paid off.` : res.earned.length ? `+${res.earned.reduce((n, x) => n + x.tokens, 0)} tokens: ${res.earned.map((x) => x.why).join(", ")}` : "Saved"); }
  } finally { quiet = false; showNew(); } });
}
// ---- Something new: a window with confetti for whatever was just unlocked, bought or earned ----
// What was already unlocked when this phone first looked isn't news. news waits until nothing else is open.
let news = [], quiet = false;
const seen = () => { try { return JSON.parse(store.get("seen")) ?? {}; } catch { return {}; } }, sawIt = (more) => store.set("seen", JSON.stringify({ ...seen(), ...more }));
const looksAt = (n) => [["banner", BANNERS], ["frame", FRAMES], ["dial", DIALS]].flatMap(([kind, all]) => Object.entries(all).filter(([, [, need]]) => need === n).map(([k]) => ({ kind, k, level: n })));
function noticeLevel() {
  const { lv } = seen(), { n } = level(state.me.xp); if (lv >= n) return;
  if (lv) for (let i = lv + 1; i <= n; i++) news.push(...looksAt(i));
  sawIt({ lv: n });
}
function noticeGear(gear) {
  const { gear: old } = seen(), more = gear.filter((g) => !old?.includes(g)); if (old && !more.length) return;
  if (old) news.push(...more.map((g) => g.split(":")).filter(([part, k]) => !RETIRED.includes(`${part}:${k}`) && PARTS[part][k]?.[1]).map(([part, k]) => ({ kind: "gear", part, k })));
  sawIt({ gear: [...(old ?? []), ...more] });
}
// A medal is only mentioned once it's earned.
const earnedMedals = (list) => { for (const m of list) { news.push({ kind: "medal", k: m.ref, xp: m.xp }); if (m.ref.length === 4) news.push({ kind: "flame", k: YEAR_FLAME }); } if (list.length) profiles.delete(state.me.id); };
const KINDS = { medal: ["New medal"], goal: ["Shared goal"], flame: ["New flame"], banner: ["New banner", "edit-me", "Edit my card"], frame: ["New frame", "edit-me", "Edit my card"], dial: ["New dial", "looks", "Open Appearance"], gear: ["New gear", "character", "Put it on"] };
function newPic({ kind, k, part }, big) {
  const m = state.me;
  if (kind === "flame") return flame(30, k, big ? 150 : 54);
  if (kind === "medal") return `<span class="bigmedal">${glyph(k.length === 4 ? "crown" : "medal")}</span>`;
  if (kind === "goal") return `<span class="bigmedal">${glyph("trophy")}</span>`;
  if (kind === "banner") return `<span class="cd">${banner({ style: k, color: bannerOf(m).color })}</span>`;
  if (kind === "dial") return `<span class="dialface full" data-dial="${k}">${gauge(`new${k}`, 72, k, true)}</span>`;
  if (kind === "gear") return `<span class="face">${figure(charText({ ...charOf(m.char), [part]: k }))}</span>`;
  return `<span class="av"><span>${figure(m.char)}</span>${ring({ style: k, color: frameOf(m).color })}</span>`;
}
const newName = ({ kind, k, part, title }) => (kind === "medal" ? (k.length === 4 ? `All of ${k}` : monthName(k)) : kind === "goal" ? esc(title) : kind === "flame" ? flameName(k) : kind === "gear" ? PARTS[part][k][0] : { banner: BANNERS, frame: FRAMES, dial: DIALS }[kind][k][0]);
const gotNew = (items, now) => { news.unshift(...items); showNew(now); };
function showNew(now) {
  if (!news.length || (!now && (quiet || sheet.open || isFull() || state?.me.toured === false))) return;
  const list = news, [x] = list, one = list.length === 1, secret = x.kind === "flame" && isMine(x.k), runs = [...state.challenges, ...state.upcoming].some((c) => c.daily && !c.shared), lv = list.every((i) => i.level) && Math.max(...list.map((i) => i.level));
  news = []; trail = []; here = null; buzz([40, 50, 90]);
  const why = x.kind === "medal" ? `You didn't miss a single day. +${x.xp} XP` : x.kind === "goal" ? `You reached it: ${x.text}.${x.xp ? ` +${x.xp} XP` : ""}` : x.kind === "gear" ? PARTS[x.part][x.k][1] : lv ? `You reached level ${lv}` : secret ? (x.k === YEAR_FLAME ? "Nobody can buy this one. It's yours in every challenge." : "A secret flame. It's yours in every challenge.") : x.where ? `Yours for good in ${esc(x.where)}` : "";
  openSheet(one ? `<div class="stack party newone"><p class="newkind">${KINDS[x.kind][0]}</p><div class="newpic" data-kind="${x.kind}">${newPic(x, true)}</div><div><h2 tabindex="-1">${newName(x)}</h2><p class="soft">${why}</p></div>
      ${secret ? (runs ? `<button class="main" data-do="wear-all" data-v="${x.k}">Use it everywhere</button><p class="soft small">Or pick it for one challenge by tapping the flame on its card.</p>` : `<p class="soft small">Tap the flame on any challenge to put it on.</p>`) : KINDS[x.kind][1] ? `<button class="main" data-do="${KINDS[x.kind][1]}">${KINDS[x.kind][2]}</button>` : ""}<button class="${(x.kind === "flame" && !secret) || ["medal", "goal"].includes(x.kind) ? "main" : "plain"}" data-do="close">Done</button></div>`
    : `<div class="stack party newone"><div><h2 tabindex="-1">${list.length} new things</h2><p class="soft">${lv ? `You reached level ${lv}. ` : ""}Tap one to use it.</p></div>
      <div class="newgrid">${list.map((i) => `<button type="button" class="tile2" data-do="${KINDS[i.kind][1] ?? "close"}"><span class="newpic" data-kind="${i.kind}">${newPic(i)}</span><span>${newName(i)}</span><span class="soft">${KINDS[i.kind][0].slice(4).replace(/^./, (x) => x.toUpperCase())}</span></button>`).join("")}</div><button class="main" data-do="close">Done</button></div>`);
  confetti(); $("h2", sheet).focus({ preventScroll: true });
}
function celebrate(c, res, done, up) {
  const me = mineIn(c), brag = done && toBrag(c)[0];
  buzz([60, 40, 60, 40, 160]); confetti(); trail = []; here = null;
  const card = $(`[data-card="${c.id}"]`, app); card?.classList.add("just"); setTimeout(() => card?.classList.remove("just"), 900);
  openSheet(`<div class="stack party">${done && c.daily && !c.shared ? flame(me.streak, me.flame, 130) : `<span class="medal">${glyph("medal")}</span>`}<div><h2>${!done ? "Nice work" : c.shared ? "Your part is done" : c.daily && me.streak > 1 ? `${me.streak} days and burning` : "Goal smashed"}</h2><p class="soft">${show(me.amount)} ${unitFor(me.amount, c.unit)} of ${nameToday(c)} done.</p></div>
    ${up ? `<div class="earned levelup">${emblem(up.i)}<b class="grow">Level ${up.n}${up.i && TIERS[up.i][0] === up.n ? `. You're ${up.tier} now` : ""}</b></div>` : ""}
    ${res.paid.length ? `<div class="earned"><b>${res.paid.map(dayName).join(" and ")} paid off</b>${glyph("layers")}</div>` : ""}${xpLine(res)}
    ${res.earned.map((x) => `<div class="earned"><b>${esc(x.why)}</b><span>${coin} +${x.tokens}</span></div>`).join("")}
    ${brag ? `<div class="stack tight"><button class="main" data-do="brag" data-id="${c.id}" data-who="${brag.p.id}">Brag to ${esc(nameOf(brag.p.id))}</button><p class="soft small">${brag.why}.</p></div>` : ""}<button class="plain" data-do="close">Done</button></div>`, tint(c));
}

// ---- Bragging: to someone who hasn't finished, or who finished with less ----
let closeTo = {}; // how much I have to do with each friend: messages, bets and sabotage. Fetched once when the app opens
const bragged = () => { try { const b = JSON.parse(store.get("bragged")); return b.day === state.today ? b.ids : []; } catch { return []; } };
// Who to brag to, best first: friends who aren't done before friends who did less, and in each group whoever I'm in touch with the most.
function toBrag(c) {
  const me = mineIn(c), told = bragged();
  if (!me.done || isEvent(c) || c.shared) return [];
  const list = othersIn(c).filter((p) => isFriend(p.id) && !p.rest && !(p.skip && !p.amount) && (!p.done || p.amount < me.amount) && !told.includes(`${c.id}:${p.id}`));
  const near = (p) => closeTo[p.id] ?? 0, top = Math.max(0, ...list.map(near));
  return list.sort((a, b) => a.done - b.done || near(b) - near(a) || a.amount - b.amount).map((p) => ({ p, why: `${p.done ? `Finished, but did ${show(Math.round((me.amount - p.amount) * 100) / 100)} less than you` : p.amount ? `${show(p.amount)} of ${show(p.goal)} so far` : "Hasn't started yet"}${top && near(p) === top && list.length > 1 ? ". You two are in touch the most" : ""}` }));
}
// Lines that fit what really happened. m is my amount, t theirs, u the unit.
function bragLines(c, p) {
  const to = swapUnit(c.unit, person(p.id).units ?? state.me.units), k = to?.[1] ?? 1, u = to?.[0] ?? c.unit; // they read it in their own units
  const me = mineIn(c), show = (n) => show_2(n * k), m = show(me.amount), t = show(p.amount), gap = show(Math.round((me.amount - p.amount) * 100) / 100), left = show(Math.round((p.goal - p.amount) * 100) / 100);
  if (p.done) return [`${m} ${u} for me, ${t} for you. Cute.`, `You finished? So did I, plus ${gap} more.`, `Nice ${t}. That was my warm-up.`, `We both finished. One of us did ${gap} ${u} more. Guess who.`, `${gap} ${u}. That's the gap. Mind it.`, `Second place suits you.`];
  const both = [`${m} ${u} done. What's your excuse today?`, "I finished. You're still looking for your shoes.", "One of us trained today. Hint: not you.", ...(me.streak > 2 ? [p.streak ? `Day ${me.streak} for me. Yours is still waiting.` : `Day ${me.streak} for me. Day none for you?`] : []), ...(p.streak > 2 ? [`Your ${p.streak}-day streak called me. It's scared.`] : [])];
  return p.amount ? [`${t} ${u}? I did that on the way to ${m}.`, `Only ${left} to go. I'd wait, but I'm done.`, ...both] : [`${m} for me, 0 for you. Want me to do yours too?`, "Done. The couch says hi, by the way.", "I can hear your excuses warming up.", ...both];
}
function bragSheet(c, who) {
  const list = toBrag(c), on = list.find((x) => x.p.id === who) ?? list[0];
  if (!on) return openSheet(`<div class="stack">${heading("Brag")}<p class="soft">${mineIn(c).done ? "Nobody left to brag to today. They've all done as much as you, are resting, or have heard it already." : "Finish yours first, then brag."}</p><button class="plain" data-do="close">OK</button></div>`, tint(c));
  openSheet(`<form data-form="brag"><input type="hidden" name="challenge" value="${c.id}"><input type="hidden" name="id" value="${on.p.id}">${heading("Brag")}
    ${list.length > 1 ? `<div class="faces">${list.map(({ p }) => `<button type="button" data-do="brag" data-id="${c.id}" data-who="${p.id}" data-key="bw-${p.id}" aria-pressed="${p === on.p}">${avatar(person(p.id))}<span>${esc(nameOf(p.id))}</span></button>`).join("")}</div>` : ""}
    <p><b>${esc(nameOf(on.p.id))}</b><br><span class="soft">${on.why}.</span></p>
    <div class="stack" data-lines style="gap:8px"></div><label class="field">Or write your own<textarea name="text" rows="2" maxlength="200" required></textarea></label>
    <div class="pair"><button type="button" class="plain" data-shuffle>More lines</button><button class="main">Send it</button></div></form>`, tint(c));
  const box = $("[data-lines]", sheet), words = $("textarea", sheet), lines = bragLines(c, on.p).sort(() => Math.random() - 0.5); let from = 0;
  const deal = () => { const three = [0, 1, 2].map((i) => lines[(from + i) % lines.length]); from += 3; box.innerHTML = three.map((l) => `<button type="button" class="plain" style="text-align:left;padding-block:10px">${esc(l)}</button>`).join(""); words.value = three[0]; };
  box.onclick = (e) => { const b = e.target.closest("button"); if (b) words.value = b.textContent; };
  $("[data-shuffle]", sheet).onclick = deal; deal();
}

// ---- Token shop ----
function shop(c) {
  const me = mineIn(c), t = tokenRules(c), p = playRules(c), full = t.week && c.used >= t.week, has = (k) => t.items.includes(k) && (k !== "skip" || maySkip(c));
  const buy = (kind, text, extra = "", off = false) => { const no = off || me.tokens < priceOf(c, kind) || full; return `<button class="${no ? "plain" : "main"}" data-do="buy" data-kind="${kind}" data-id="${c.id}" ${extra} ${no ? "disabled" : ""}>${text}</button>`; };
  const row = (kind, button, extra = "") => (has(kind) ? `<div class="goods"><span class="em" aria-hidden="true">${glyph(SHOP[kind].icon)}</span><div><b>${SHOP[kind].name}</b><p class="soft">${SHOP[kind].text}</p></div>${button}${extra ? `<div class="extra">${extra}</div>` : ""}</div>` : "");
  const price = (kind) => (priceOf(c, kind) ? `${coin} ${priceOf(c, kind)}` : "Free"), group = (title, rows) => (rows.trim() ? `<div><h3>${title}</h3>${rows}</div>` : ""), used = t.week ? `${c.used} of ${t.week} power-ups used this week. ` : "";
  openSheet(`<div class="stack">${heading("Token shop")}
    <div class="purse"><span class="num">${coin}${me.tokens}${t.max ? `<small> / ${t.max}</small>` : ""}</span><p class="soft">For ${esc(c.title)} only.${used ? `<br>${used}` : ""}${t.max && me.tokens >= t.max ? "<br>Your wallet is full. Spend some to earn more." : ""}</p></div>
    ${group("For today", row("light", buy("light", me.light ? "Active" : price("light"), "", me.light || me.done || me.rest))
      + row("skip", `<span>${price("skip")}</span>`, buy("skip", me.skip ? "Skipping today" : "Today", `data-day="today"`, me.skip || me.done || me.rest) + buy("skip", me.skipTomorrow ? "Skipping tomorrow" : "Tomorrow", `data-day="tomorrow"`, me.skipTomorrow)))}
    ${group("Protection", row("rescue", buy("rescue", price("rescue"), "", !me.rescue)) + (p.sab ? row("guard", buy("guard", me.guard ? "Ready" : price("guard"), "", me.guard)) : ""))}
    ${canPrank(c) && othersIn(c).length ? `<div><h3>Trouble</h3><div class="goods"><span class="em" aria-hidden="true">${glyph("bomb")}</span><div><b>Sabotage</b><p class="soft">Make a friend's day a little harder.</p></div><button class="main" data-do="prank" data-id="${c.id}">Pick</button></div></div>` : ""}
    <div><h3>Flames</h3><div class="flameshop">${flameTiles(c, me.flame)}</div><p class="soft small">Tap one to see it up close and watch it grow.</p></div>
    <details class="fold"><summary><b>How to earn tokens</b></summary><div>${howEarn(c)}</div></details>
    ${c.owner === state.me.id || may(c, "edit") ? `<button class="plain own" data-do="shop-edit" data-id="${c.id}">${glyph("coins")}Change prices and rewards</button>` : ""}</div>`, tint(c));
}
// ---- Flames: colors are free, the rest is bought per challenge ----
const flameName = (k) => HUES[k] ?? (FLAMES[k] ?? SECRET[k])[0], isMine = (k) => !!state.me.secret?.includes(k); // one of the secret flames that I have
const ownsFlame = (c, k) => isMine(k) || flamePrice(c, k) === 0 || mineIn(c).flames.includes(k);
const flameList = (c) => [...Object.keys(HUES), ...Object.keys(SECRET).filter(isMine), ...Object.keys(FLAMES).filter((k) => flamePrice(c, k) !== null || mineIn(c).flames.includes(k))];
const worn = (c) => (mineIn(c).flame === "duck" ? "orange" : mineIn(c).flame);
const flameTiles = (c, now) => flameList(c).map((k) => `<button type="button" class="tile2 ${ownsFlame(c, k) ? "" : "buyable"}" data-do="flame" data-id="${c.id}" data-v="${k}" data-key="fl-${k}" aria-pressed="${k === now}"><span class="flamepic">${flame(30, k, 54)}</span><span>${flameName(k)}</span><span class="soft">${k === worn(c) ? "On" : ownsFlame(c, k) ? (!isMine(k) && (Object.hasOwn(HUES, k) || !tokenRules(c).on) ? "Free" : "Yours") : `${coin}${flamePrice(c, k)}`}</span></button>`).join("");
function flameSheet(c, k = worn(c)) {
  const me = mineIn(c), t = tokenRules(c), cost = flamePrice(c, k), own = ownsFlame(c, k), on = k === worn(c), over = t.max && cost > t.max, at = $(".flameshop.strip", sheet)?.scrollLeft ?? 0, again = !!$(".flameshop.strip", sheet);
  openSheet(`<div class="stack">${heading(`Flame${tip("How your streak looks in this challenge. Everyone in it sees it. It gets bigger the longer you keep it.")}`, t.on ? `<span class="chip">${coin}${me.tokens}</span>` : "")}
    <div class="flamehero">${flame(Math.max(me.streak, 1), k, 150)}<div><h3>${flameName(k)}</h3><p class="soft">${SECRET[k]?.[1] ?? FLAMES[k]?.[2] ?? "A color for your fire"}</p><p class="small soft">${me.streak ? `Your day ${me.streak}` : "On day 1"}</p></div></div>
    <div class="growth">${[1, 7, 30, 100].map((n) => `<div>${flame(n, k, 74)}<span class="soft small">Day ${n}</span></div>`).join("")}</div>
    <div class="strip flameshop">${flameTiles(c, k)}</div>
    ${on ? `<button class="plain wide" disabled>This is your flame</button>` : own ? `<button class="main wide" data-do="wear" data-id="${c.id}" data-v="${k}">Use it</button>` : `<button class="main wide" data-do="wear" data-id="${c.id}" data-v="${k}" ${over || me.tokens < cost ? "disabled" : ""}>${over ? "Over this challenge's limit" : `Buy for ${many(cost, "token")}`}</button>`}
    <p class="soft small center">${isMine(k) ? "It's yours in every challenge, and nobody can buy it." : !t.on ? "This challenge has no tokens, so every flame is free." : own ? `Only for ${esc(c.title)}. Everyone in it sees it.` : over ? `The wallet here holds ${t.max} at most.` : me.tokens < cost ? `You need ${many(cost - me.tokens, "more token")}.` : `Once bought it's yours in ${esc(c.title)}.`}</p></div>`, tint(c));
  const strip = $(".flameshop.strip", sheet); strip.scrollLeft = at; if (!again) $("[aria-pressed=true]", strip)?.scrollIntoView({ inline: "center", block: "nearest" });
}

// ---- Dials: seven styles, each with its own preview. Locked ones can be looked at, not used ----
const dialTiles = (now, lv, id) => `<div class="grid3 dialgrid">${Object.entries(DIALS).map(([k, [t, need]]) => `<button type="button" class="pick" data-pick="${k}" data-key="${id}-${k}" aria-pressed="${k === now}"><span class="dialface full" data-dial="${k}">${gauge(`${id}${k}`, 72, k, true)}</span><b>${t}</b>${need > lv ? `<small>${icon.lock}Level ${need}</small>` : ""}</button>`).join("")}</div>`;
const dialShow = (k, id) => `<div class="sample"><div class="dialface full" data-dial="${k}">${gauge(id, 100, k, true)}<div class="mid"><span class="num">50</span><span class="donebadge">${icon.check}Goal reached</span></div></div></div>`;
function dialSheet(c, look = dialOf(c)) {
  const lv = level(state.me.xp).n, need = DIALS[look][1], own = dials()[c.id] ?? {}, locked = need > lv && look !== own.dial;
  openSheet(`<div class="stack">${heading(`Dial style${tip("How the big dial on this challenge looks. Only you see it, on this phone.")}`)}${dialShow(look, "own")}
    <p class="lockline" role="status">${locked ? `${icon.lock}Preview. ${DIALS[look][0]} unlocks at level ${need}` : ""}</p>${dialTiles(look, lv, "dl")}
    <form>${colorPicker(tint(c))}</form>${own.dial || own.color ? `<button type="button" class="plain" data-reset>Back to normal</button>` : ""}</div>`, tint(c));
  const put = (more) => { const all = dials(); all[c.id] = { ...all[c.id], ...more }; if (!more) delete all[c.id]; store.set("dials", JSON.stringify(all)); lastHtml = ""; render(); };
  const stay = (next) => { const top = sheet.scrollTop; dialSheet(c, next); sheet.scrollTop = top; };
  sheet.firstElementChild.onclick = (e) => {
    const b = e.target.closest("[data-pick], [data-reset]"); if (!b) return;
    if ("reset" in b.dataset) { put(null); return stay(); }
    if (DIALS[b.dataset.pick][1] <= lv) put({ dial: b.dataset.pick });
    stay(b.dataset.pick); $(`[data-key="dl-${b.dataset.pick}"]`, sheet)?.focus({ preventScroll: true });
  };
  $("form", sheet).onchange = (e) => { put({ color: e.target.value }); stay(look); };
}
function howEarn(c) {
  const t = tokenRules(c), p = playRules(c), rows = [[t.pay ? "Finish a day's goal" : "Finish a day's goal, by difficulty", t.pay || t.hard.join(", ")]];
  if (t.bonus) rows.push(["Each day on a 7-day streak", 1], ["Each day on a 30-day streak", 2], ...Object.entries(EARN.streak).map(([n, x]) => [`Reach a ${n}-day streak`, x]), ...(c.h2h ? [["Win a head-to-head week", EARN.win]] : []), ["Finish every workout day from Monday to Sunday", EARN.perfect],
    ...(c.random || isEvent(c) ? [] : [["Beat your record and today's goal (once a week)", EARN.record]]), ...(isEvent(c) ? [] : [["Finish first that day", EARN.first]]));
  if (c.extra && t.gift) rows.push(["Do the bonus exercise", t.gift]);
  if (p.bets) rows.push(["Win a bet: everything the others put in", `1 to ${p.bet} each`]);
  return rows.map(([x, n]) => `<div class="row" style="min-height:40px"><span class="grow">${x}</span><b>${coin} +${n}</b></div>`).join("");
}
// Sabotage: first who, then what.
function prankSheet(c, who) {
  const p = playRules(c), t = tokenRules(c), me = mineIn(c), open = othersIn(c).filter((x) => !x.done && !x.rest && !x.skip), target = open.find((x) => x.id === who) ?? open[0];
  if (!target) return openSheet(`<div class="stack">${heading("Trouble")}<p class="soft">Nobody left to bother today. They're all done or resting.</p><button class="plain" data-do="close">OK</button></div>`, c.color);
  const row = (kind) => { const x = SABOTAGE[kind], cost = priceOf(c, kind), off = me.tokens < cost; return `<div class="goods"><span class="em" aria-hidden="true">${glyph(x.icon)}</span><div><b>${x.name}</b><p class="soft">${sabotageText(kind, p)}</p></div><button class="${off ? "plain" : "main"}" data-do="prank-go" data-kind="${kind}" data-id="${c.id}" data-who="${target.id}" ${off ? "disabled" : ""}>${cost ? `${coin} ${cost}` : "Free"}</button></div>`; };
  openSheet(`<div class="stack">${heading("Sabotage", t.on ? `<span class="chip">${coin}${me.tokens}</span>` : "")}
    <div class="faces">${open.map((x) => `<button type="button" data-do="prank" data-id="${c.id}" data-who="${x.id}" aria-pressed="${x === target}">${avatar(person(x.id))}<span>${esc(nameOf(x.id))}</span></button>`).join("")}</div>
    <div>${p.sabs.map(row).join("")}<p class="soft small" style="margin-top:12px">No asking first. Each person can be hit ${p.hits === 1 ? "once" : `${p.hits} times`} a day, and an umbrella blocks one.</p></div></div>`, tint(c));
}

// ---- Chat. Messages are locked and unlocked right here on the phone ----
const talks = new Map(); // what's been read stays in memory until the app closes, so a chat opens right away
const REACT = ["❤️", "💪", "🔥", "😂", "😮", "👍"], QUICK = ["Your turn", "Nice work 💪", "Race you today?", "Done yet?", "No excuses"];
// Everything typed is shown as plain text first. Then *bold*, _italic_, ~crossed out~, <b> and <i>, and links get their look.
const style_ = (t, sign, tag) => t.replace(new RegExp(`(^|[\\s(])\\${sign}(\\S(?:[^\\n]*?\\S)?)\\${sign}(?=$|[\\s.,!?:)])`, "g"), `$1<${tag}>$2</${tag}>`);
const rich = (words) => style_(style_(style_(esc(words).replace(/&lt;(b|i)&gt;([^\n]*?)&lt;\/\1&gt;/gi, "<$1>$2</$1>"), "*", "b"), "_", "i"), "~", "s").replace(/https?:\/\/(?:(?!&(?:quot|lt|gt|#39);)[^\s<])*(?!&(?:quot|lt|gt|#39);)[^\s<.,!?:;)]/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const plain = (words) => words.replace(/<\/?[bi]>/gi, "").replace(/(^|\s)[*_~](\S.*?)[*_~](?=$|\s)/g, "$1$2");
const onlyEmoji = (words) => words.length < 24 && /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\s]+$/u.test(words);
const touchy = () => matchMedia("(pointer: coarse)").matches;
function chat(f) {
  if (!f.pub) return openSheet(`<div class="stack">${heading(esc(f.name))}<p class="soft">Chats are private now, and ${esc(f.name)} hasn't turned them on yet. They just need to open the new version of RepQuest and log in or tap a chat once.</p><button class="plain" data-do="close">OK</button></div>`);
  const mine = chatKey();
  if (!mine) return unlockSheet(() => chat(person(f.id)));
  if (!talks.has(f.id)) talks.set(f.id, { list: [], last: 0, seen: 0, theirs: f.pub, draft: "" });
  const t = talks.get(f.id), known = `pub${f.id}`, warn = store.get(known) && store.get(known) !== f.pub;
  let busy = false, pulling = null, answering = 0, loaded = t.last > 0, drawn = "";
  store.set(known, f.pub);
  openSheet(`<div class="chat"><div class="row">${backButton()}${avatar(f, "small")}<div class="grow"><h2>${esc(f.name)}</h2><p class="lock">${icon.lock}Only you two can read this</p></div><button class="icon" data-do="close" aria-label="Close">${icon.close}</button></div>
    <div class="log" role="log" aria-live="polite"></div>
    <div class="under"><div class="ideas quick"></div><div class="replying" hidden></div>
    <form><textarea name="text" rows="1" maxlength="500" required placeholder="Message" aria-label="Message" enterkeyhint="send"></textarea><button class="main" aria-label="Send">${icon.send}</button></form></div></div>`);
  const log = $(".log", sheet), form = $("form", sheet), field = form.elements.text, quick = $(".quick", sheet), reply = $(".replying", sheet);
  const short = (m) => (!m ? "An older message" : m.text === null ? "A message that can't be opened" : plain(m.text).slice(0, 80)), whose = (m) => (!m ? "" : m.mine ? "You" : esc(f.name));
  const draw = () => {
    if (pulling?.on) return; // not under someone's finger
    const talk = t.list.filter((m) => m.kind !== "react"), by = new Map(t.list.map((m) => [m.id, m])), marks = new Map(), lastSeen = talk.findLast((m) => m.mine && m.id <= t.seen)?.id;
    for (const r of t.list) if (r.kind === "react" && REACT.includes(r.text)) { const k = Number(r.ref); marks.set(k, { ...marks.get(k), [r.mine ? "me" : "them"]: r.text }); }
    const date = (m) => new Date(m.at).toDateString(), joined = (a, b) => a && b && a.mine === b.mine && date(a) === date(b) && b.at - a.at < 3e5;
    let html = warn ? `<p class="soft small center">${esc(f.name)}'s chat key changed. That happens after a new password. If they didn't set one, compare safety numbers on their profile.</p>` : "";
    talk.forEach((m, i) => {
      const at = new Date(m.at), before = talk[i - 1], after = talk[i + 1], on = marks.get(m.id), old = m.kind === "msg" && m.ref ? by.get(Number(m.ref)) : 0;
      if (!before || date(before) !== date(m)) html += `<p class="soft small center">${date(m) === new Date().toDateString() ? "Today" : at.toLocaleDateString("en", { weekday: "long", day: "numeric", month: "short" })}</p>`;
      html += `<div class="msg ${m.mine ? "mine" : ""} ${m.kind} ${m.text === null ? "shut" : onlyEmoji(m.text) && !m.ref ? "big" : ""} ${joined(before, m) ? "cont" : ""} ${on ? "marked" : ""}" data-id="${m.id}" tabindex="0" role="button" aria-haspopup="menu">${m.kind === "brag" ? `<span class="tag">${glyph("trophy")}Brag</span>` : ""}${old !== 0 ? `<button type="button" class="quote" ${old ? `data-jump="${old.id}"` : "disabled"}><b>${whose(old)}</b> ${esc(short(old))}</button>` : ""}<span class="words">${m.text === null ? "This one can't be opened any more" : rich(m.text)}</span>${joined(m, after) && m.id !== lastSeen ? "" : `<time>${clockAt(m.at)}${m.id === lastSeen ? " · Seen" : ""}</time>`}${on ? `<span class="marks">${[...new Set([on.them, on.me])].filter(Boolean).join("")}</span>` : ""}<span class="hov"><button type="button" data-hold tabindex="-1" aria-label="React">${icon.smile}</button><button type="button" data-reply tabindex="-1" aria-label="Reply">${icon.reply}</button></span></div>`;
    });
    if (!talk.length) html += loaded ? `<div class="hello">${avatar(f, "mid", false)}<p><b>Say hi to ${esc(f.name)}</b></p><p class="soft small">${touchy() ? "Hold a message to react, swipe it to the right to reply." : "Point at a message to react or reply."} *Stars* make it bold.</p></div>` : `<p class="soft center">Loading…</p>`;
    if (html !== drawn) { const top = log.scrollTop; log.innerHTML = drawn = html; log.scrollTop = top; }
    const last = talk.at(-1); quick.hidden = !loaded || !!field.value || !!answering || !!last?.mine;
    if (answering && !by.has(answering)) answering = 0; // it was deleted in the meantime
    const to = answering && by.get(answering); reply.hidden = !to; if (to) reply.innerHTML = `<span class="grow"><b>${whose(to)}</b> ${esc(short(to))}</span><button type="button" class="icon" data-stop aria-label="Don't reply">${icon.close}</button>`;
  };
  const down = () => { log.scrollTop = log.scrollHeight; };
  const pull = async () => {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const got = await api("chat", { id: f.id, after: t.last }); t.theirs = got.pub; t.seen = got.seen;
      const texts = await Promise.all(got.messages.map((m) => unseal(mine, t.theirs, m.mine, m.text).catch(() => null))), gone = new Set(got.gone), have = new Set(t.list.map((m) => m.id));
      t.list = [...t.list, ...got.messages.map((m, i) => ({ ...m, text: texts[i] })).filter((m) => !have.has(m.id))].filter((m) => !gone.has(m.id));
      if (got.messages.length) t.last = got.messages.at(-1).id;
      if (!log.isConnected) return;
      const low = !loaded || log.scrollHeight - log.scrollTop - log.clientHeight < 80; loaded = true; draw(); if (low && got.messages.length) down();
    } finally { busy = false; }
  };
  const fresh = async () => { while (busy) await new Promise((r) => setTimeout(r, 40)); await pull(); };
  const post = async (words, more) => { // if their key just changed, lock it again with the new one
    const go_ = async () => api("message", { id: f.id, pub: t.theirs, text: await seal(mine, t.theirs, words), ...more });
    try { await go_(); } catch (e) { if (e.status !== 409) throw e; await fresh(); await go_(); }
  };
  const send = (words, button) => attempt(button, async () => {
    if (!words.trim()) return;
    await post(words.trim(), answering ? { re: answering } : {}); answering = 0;
    if (field.value === words) { field.value = t.draft = ""; grow(); }
    await fresh(); draw(); down();
  });
  const grow = () => { field.style.height = "auto"; field.style.height = `${Math.min(120, field.scrollHeight + 3)}px`; };
  field.oninput = () => { t.draft = field.value; grow(); quick.hidden = true; if (!field.value) draw(); };
  field.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  form.onsubmit = (e) => { e.preventDefault(); send(field.value, e.submitter ?? $("button", form)); };
  quick.innerHTML = QUICK.map((x) => `<button type="button" class="chip">${x}</button>`).join("");
  quick.onclick = (e) => { const b = e.target.closest("button"); if (b) { field.value = b.textContent; field.oninput(); field.focus(); } };
  reply.onclick = (e) => { if (e.target.closest("[data-stop]")) { answering = 0; draw(); } };
  const answer = (id) => { answering = id; draw(); field.focus(); };
  // One reaction each. Picking the same one again takes it away.
  const react = (id, x) => attempt(null, async () => {
    const mine_ = t.list.find((r) => r.kind === "react" && r.mine && Number(r.ref) === id), off = mine_?.text === x;
    buzz(12); if (off) await api("message", { id: f.id, on: id, none: true }); else await post(x, { on: id });
    t.list = t.list.filter((r) => r !== mine_); await fresh(); draw();
  });
  // Holding a message lifts it up, with reactions above it and everything else below.
  const hold = (id) => {
    const m = t.list.find((x) => x.id === id), el = $(`.msg[data-id="${id}"]`, log);
    if (!m || !el || $("#held")) return;
    const at = el.getBoundingClientRect(), now = t.list.find((r) => r.kind === "react" && r.mine && Number(r.ref) === id)?.text, opened = Date.now(), layer = Object.assign(document.createElement("div"), { id: "held", popover: "manual" });
    const row = (what, words, cls = "") => `<button type="button" role="menuitem" data-what="${what}" class="${cls}">${words}</button>`;
    layer.innerHTML = `<div class="reacts" role="group" aria-label="React">${REACT.map((x) => `<button type="button" data-react="${x}" aria-label="React with ${x}" aria-pressed="${x === now}">${x}</button>`).join("")}</div><div class="does" role="menu">${row("reply", "Reply")}${m.text === null ? "" : row("copy", "Copy")}${m.mine ? row("gone", "Delete for both", "danger") : ""}</div>`;
    const copy = el.cloneNode(true); copy.removeAttribute("tabindex"); $(".hov", copy)?.remove(); layer.children[0].after(copy);
    sheet.append(layer); layer.showPopover();
    const [reacts, , does] = layer.children, high = Math.min(at.height, innerHeight * 0.4), y = Math.max(74, Math.min(at.top, innerHeight - high - does.offsetHeight - 24)), side = (w) => Math.max(12, Math.min(innerWidth - w - 12, m.mine ? at.right - w : at.left));
    Object.assign(copy.style, { left: `${at.left}px`, top: `${y}px`, width: `${at.width}px`, maxHeight: `${high}px`, transform: "none" });
    Object.assign(reacts.style, { left: `${side(reacts.offsetWidth)}px`, top: `${y - reacts.offsetHeight - 10}px` });
    Object.assign(does.style, { left: `${side(does.offsetWidth)}px`, top: `${y + high + 10}px` });
    const shut = () => { layer.remove(); document.removeEventListener("keydown", key, true); if (!touchy()) $(`.msg[data-id="${id}"]`, log)?.focus({ preventScroll: true }); };
    const key = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut(); } };
    document.addEventListener("keydown", key, true);
    layer.oncontextmenu = (e) => e.preventDefault();
    layer.onclick = (e) => {
      e.stopPropagation();
      const b = e.target.closest("button");
      if (Date.now() - opened < 350 && !b) return; // the finger that held it down is just letting go
      shut();
      if (b?.dataset.react) react(id, b.dataset.react);
      else if (b?.dataset.what === "reply") answer(id);
      else if (b?.dataset.what === "copy") navigator.clipboard?.writeText(plain(m.text)).then(() => toast("Copied")).catch(() => toast("This browser can't copy"));
      else if (b?.dataset.what === "gone") attempt(null, async () => { await api("message/delete", { id }); t.list = t.list.filter((x) => x !== m); draw(); });
    };
    buzz(18); if (!touchy()) $("button", reacts).focus();
  };
  // Hold to react, swipe right to reply, tap twice for a heart.
  let tapped = { id: 0, at: 0 }; const REACH = 58;
  const drop_ = () => { if (!pulling) return; clearTimeout(pulling.wait); const { el, sign, on } = pulling; pulling = null; if (on) { el.classList.remove("pulling"); el.style.transform = ""; sign.remove(); draw(); } };
  log.onpointerdown = (e) => {
    const el = e.target.closest(".msg");
    if (!el || e.pointerType === "mouse" || !e.isPrimary) return;
    const id = Number(el.dataset.id);
    pulling = { el, id, pointer: e.pointerId, x: e.clientX, y: e.clientY, far: false, wait: setTimeout(() => { pulling = null; tapped.at = 0; hold(id); }, 380) };
  };
  log.onpointermove = (e) => {
    const p = pulling; if (!p || p.pointer !== e.pointerId) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.on) {
      if (Math.hypot(dx, dy) < 10) return;
      clearTimeout(p.wait);
      if (dx < 0 || Math.abs(dy) > dx) { pulling = null; return; } // scrolling
      p.on = true; p.el.classList.add("pulling"); log.setPointerCapture(e.pointerId);
      p.sign = Object.assign(document.createElement("span"), { className: "pullsign", innerHTML: icon.reply }); p.el.append(p.sign);
    }
    const by = Math.max(0, dx - 10), x = by < REACH ? by : REACH + (by - REACH) * 0.25, far = by >= REACH;
    p.el.style.transform = `translateX(${x}px)`; p.sign.style.opacity = Math.min(1, by / REACH); p.sign.style.scale = 0.6 + 0.4 * Math.min(1, by / REACH); p.sign.classList.toggle("on", far);
    if (far !== p.far) { p.far = far; if (far) buzz(12); }
  };
  log.onpointerup = (e) => {
    const p = pulling; if (!p || p.pointer !== e.pointerId) return;
    const { id, on, far } = p; drop_();
    if (on) { if (far) answer(id); return; }
    if (e.target.closest("a, button")) return;
    if (tapped.id === id && Date.now() - tapped.at < 320) { tapped.at = 0; react(id, REACT[0]); } else tapped = { id, at: Date.now() };
  };
  log.onpointercancel = drop_;
  log.oncontextmenu = (e) => { const el = e.target.closest(".msg"); if (!el || (e.target.closest("a") && !touchy()) || String(getSelection())) return; e.preventDefault(); if (e.pointerType !== "touch") hold(Number(el.dataset.id)); };
  log.onclick = (e) => {
    const b = e.target.closest("button"), id = Number(e.target.closest(".msg")?.dataset.id);
    if (!b) return;
    if ("hold" in b.dataset) return hold(id);
    if ("reply" in b.dataset) return answer(id);
    const to = $(`.msg[data-id="${b.dataset.jump}"]`, log); // what a reply is about
    if (to) { to.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" }); to.classList.remove("found"); void to.offsetWidth; to.classList.add("found"); }
  };
  log.onkeydown = (e) => { if (["Enter", " "].includes(e.key) && e.target.matches(".msg")) { e.preventDefault(); hold(Number(e.target.dataset.id)); } };
  field.value = t.draft; draw(); down(); if (t.draft) grow();
  attempt(null, pull);
  const timer = setInterval(() => pull().catch(() => {}), 3000);
  onClose = () => { clearInterval(timer); clearTimeout(pulling?.wait); };
}

// ---- What each level unlocks ----
const unlockedAt = (n) => [...Object.values(FRAMES).slice(1).map(([t, need]) => [`${t} frame`, need]), ...Object.values(BANNERS).map(([t, need]) => [`${t} banner`, need]), ...Object.values(DIALS).map(([t, need]) => [`${t} dial`, need])].filter(([, need]) => need === n).map(([t]) => t);
const lastLook = Math.max(...[...Object.values(FRAMES), ...Object.values(BANNERS), ...Object.values(DIALS)].map(([, n]) => n));
const nextLook = (l) => { for (let n = l.n + 1; n <= lastLook; n++) { const list = unlockedAt(n); if (list.length) return `Level ${n} unlocks ${list.join(" and ").toLowerCase()}.`; } return "You've unlocked everything."; };
const FOR_SHOW = { Platinum: "a polished edge and a light running over your card", Diamond: "an icy glow and a cut gem next to your name", Titan: "a burning card, a moving ring around your picture and the horned crest" };
const unlockList = (l) => `<ul class="unlocks">${Array.from({ length: lastLook }, (_, i) => i + 1).map((n) => `<li class="${n <= l.n ? "got" : ""}">${n <= l.n ? icon.check : icon.lock}<b>Level ${n}</b><span>${unlockedAt(n).join(", ")}${n === 1 ? ", every color and character" : ""}</span></li>`).join("")}${TIERS.filter(([n]) => n > lastLook).map(([n, t]) => `<li class="${n <= l.n ? "got" : ""}">${n <= l.n ? icon.check : icon.lock}<b>Level ${n}</b><span>${t}${FOR_SHOW[t] ? `: ${FOR_SHOW[t]}` : " badge"}</span></li>`).join("")}</ul>`;
function unlocks() {
  const l = level(state.me.xp);
  openSheet(`<div class="stack">${heading("What unlocks when")}<p class="soft">You're level ${l.n}, with ${show(l.left)} XP to go to level ${l.n + 1}.</p>${unlockList(l)}
    <div class="stack tight"><p class="label">The top of the ladder</p><div class="seg" role="group">${[4, 5, 6].map((i) => `<button type="button" data-tier="${i}" aria-pressed="${i === 6}">${TIERS[i][1]}</button>`).join("")}</div><div data-top></div><p class="soft small">Everything useful is unlocked by level ${lastLook}. After that it's all about looking good.</p></div><button class="main wide" data-do="edit-me">Edit my card</button></div>`);
  const show3 = (i) => { $("[data-top]", sheet).innerHTML = cardOf(state.me, { level: Math.max(TIERS[i][0], l.i === i ? l.n : 0), mark: "" }); for (const b of $$("[data-tier]", sheet)) b.setAttribute("aria-pressed", Number(b.dataset.tier) === i); };
  for (const b of $$("[data-tier]", sheet)) b.onclick = () => show3(Number(b.dataset.tier));
  show3(6);
  if (!profiles.has(state.me.id)) loadProfile(state.me.id).then(() => { const on = $("[data-tier][aria-pressed=true]", sheet); if (on) show3(Number(on.dataset.tier)); }).catch(() => {});
}
async function safety(b) {
  const f = person(Number(b.dataset.id)), n = await safetyNumber(chatKey().pub, f.pub);
  openSheet(`<div class="stack">${heading("Chat encryption")}<p>Your messages with ${esc(f.name)} are locked on your phone and only open on theirs. RepQuest's server stores them locked and can't read them.</p>
    <p class="soft">If you ever want proof, ask ${esc(f.name)} to open this same page. If both of you see this number, nobody is in between:</p><p class="note center"><b class="num safe">${n}</b></p></div>`);
}

// ---- Editing the character and the card. Undo and Save stay on top, the preview stays in view, and saving keeps it open ----
const strip = (tiles) => `<div class="strip">${tiles}</div>`;
const tile2 = (key, v, on, art, name, locked) => `<button type="button" class="tile2 ${locked ? "lk" : ""}" data-set="${key}" data-v="${v}" data-key="t-${key}-${v}" aria-pressed="${on}">${art}<span>${name}</span>${locked ? `<small>${icon.lock}</small>` : ""}</button>`;
const colorDots = (key, list, now) => `<div class="dots2" role="group" aria-label="Color">${list.map(([v, name, hex]) => `<button type="button" data-set="${key}" data-v="${v}" data-key="d-${key}-${v}" aria-label="${name}" aria-pressed="${v === now}" ${hex ? `style="--d:${hex}"` : `class="k-${v}" style="--d:var(--k2)"`}></button>`).join("")}</div>`;
const tabsOf = (list, now) => `<div class="slots" role="group">${list.map(([k, t]) => `<button type="button" data-part="${k}" data-key="part-${k}" aria-pressed="${k === now}">${t}</button>`).join("")}</div>`;
const edTop = (title) => `<div class="row">${backButton()}<h2 class="grow">${title}</h2><button type="button" class="icon" data-do="close" aria-label="Close">${icon.close}</button></div>`;
const edBar = (changed, locked, was) => `<div class="edtop"><button type="button" class="plain" data-undo ${changed ? "" : "disabled"}>Undo</button><span class="soft small" role="status">${changed ? "Not saved yet" : was ? "Saved" : ""}</span><button type="button" class="main" data-keepit ${changed && !locked ? "" : "disabled"}>Save</button></div>`;
// Draws again without losing the place in the strip or the focused button. fresh: another part was opened, so its strip starts at what's picked.
function redraw(el, html, fresh) {
  const at = $(".strip", el)?.scrollLeft ?? 0, key = document.activeElement?.dataset?.key;
  el.innerHTML = html;
  const s = $(".strip", el);
  if (s) { s.scrollLeft = fresh ? 0 : at; if (fresh) { const on = $("[aria-pressed=true]", s); if (on) s.scrollLeft = on.offsetLeft - s.clientWidth / 2 + on.offsetWidth / 2; } }
  if (key) $(`[data-key="${CSS.escape(key)}"]`, el)?.focus({ preventScroll: true });
}

// From the whole person down to the details, and what's behind them last.
const CHAR_GROUPS = [["ready", "Ready", "users", [["ready", "Ready"]]], ["face", "Face", "smile", [["skin", "Skin"], ["shape", "Eyes"], ["mood", "Mood"], ["eyes", "Details"]]], ["hair", "Hair", "scissors", [["hair", "Hair"], ["beard", "Beard"]]], ["top", "Clothes", "shirt", [["top", "Clothes"]]],
  ["extras", "Extras", "crown", [["head", "Head"], ["face", "Face"], ["neck", "Neck"]]], ["back", "Backdrop", "palette", [["pattern", "Backdrop"]]]];
const ZOOM = { shape: "near", eyes: "near", mood: "near", beard: "near", face: "near", neck: "low" };
const faceOf = (text) => `<span class="face">${figure(text)}</span>`;
// The tiles and colors for one part of a character. have: characters whose retired parts still show.
function charTools(text, part, gear, have = [text], grid = false) {
  const c = charOf(text), pic = (v) => faceOf(charText({ ...c, [part]: v }));
  const shut = (v) => ["head", "face", "neck"].includes(part) && !gear.includes(`${part}:${v}`);
  const tiles = part === "ready" ? readyMade.map((t, i) => tile2("ready", i, t === text, faceOf(t), `Style ${i + 1}`)).join("")
    : Object.entries(PARTS[part]).filter(([v, x]) => !(shut(v) && x[3] && x[3] !== Number(state.today.slice(5, 7)) && c[part] !== v)).filter(([v]) => !RETIRED.includes(`${part}:${v}`) || have.some((t) => charOf(t)[part] === v)).sort(([a, x], [b, y]) => shut(a) - shut(b) || (shut(a) && !!y[3] - !!x[3])).map(([v, x]) => tile2(part, v, c[part] === v, pic(v), x[0], shut(v))).join("");
  const color = { hair: "hairc", beard: "hairc", top: "wear", head: "gearc", pattern: "bg", shape: "iris" }[part], list = color === "iris" ? Object.entries(PARTS.iris).map(([k, x]) => [k, x[0], TONES.iris[k]]) : color === "bg" ? Object.entries(PALETTE) : color === "hairc" ? Object.entries(PARTS.hairc).map(([k, x]) => [k, x[0], TONES.hairc[k][0]]) : Object.entries(WEAR).map(([k, hex]) => [k, k, hex]);
  const dots = color ? colorDots(color, list, c[color]) : "";
  return grid ? `${dots}<div class="tiles ${ZOOM[part] ?? ""}">${tiles}</div>` : `${strip(tiles)}${dots}`;
}
async function saveChar(d) {
  const { achievements } = await api("me/char", d); Object.assign(state.me, { slots: [...d.slots], slot: d.slot }); buzz(30); store.set("skipChar", "1");
  await refresh().catch(() => {}); toast(achievements.length ? `Saved. New: ${achievements.map((a) => `${a.name}, +${a.xp} XP`).join(". ")}` : "Saved");
}
async function charSheet(b) {
  const m = state.me;
  if (!profiles.get(m.id)?.gear && !(await attempt(b, () => loadProfile(m.id)))) return;
  const gear = profiles.get(m.id).gear; let d = { slots: [...m.slots], slot: m.slot }, clean = JSON.stringify(d), group = CHAR_GROUPS[0], part = "ready", kept = false;
  const last = {}; // where each group was left
  openSheet(`<div class="stack">${edTop("Your character")}<div class="edhead" data-head></div><div class="stack" data-tools></div></div>`);
  const head = $("[data-head]", sheet), tools = $("[data-tools]", sheet), changed = () => JSON.stringify(d) !== clean;
  // Gear that isn't earned yet can be tried on. A slot with some can't be saved.
  const locked = (text, i) => { const was = lockedGear(m.slots[i], gear); return lockedGear(text, gear).filter((g) => !was.includes(g)); };
  const draw = (fresh) => {
    const text = d.slots[d.slot], stop = d.slots.map(locked), no = stop[d.slot][0], other = stop.findIndex((x) => x.length);
    redraw(head, `${edBar(changed(), other >= 0, kept)}<div class="standing">${banner(bannerOf(m))}<span class="who3">${figure(text, true)}</span>
        <div class="threes" role="group" aria-label="Your three characters. Everyone sees the one you pick">${d.slots.map((t, i) => `<button type="button" data-slot="${i}" data-key="slot-${i}" aria-pressed="${i === d.slot}" aria-label="Character ${i + 1}">${faceOf(t)}</button>`).join("")}</div>
        <button type="button" class="dicebtn" data-dice data-key="dice" aria-label="Surprise me">${glyph("dice")}</button>
        <p class="lockline" role="status">${no ? `${icon.lock}${no[0]}: ${no[1].toLowerCase()}` : other >= 0 ? `${icon.lock}Character ${other + 1} wears something you haven't unlocked` : ""}</p></div>
      <div class="groups" role="group" aria-label="What to change">${CHAR_GROUPS.map((g) => `<button type="button" data-group="${g[0]}" data-key="group-${g[0]}" aria-pressed="${g === group}">${g[2] === "smile" ? icon.smile : glyph(g[2])}${g[1]}</button>`).join("")}</div>`);
    redraw(tools, `${group[3].length > 1 ? `<div class="subs" role="group">${group[3].map(([k, t]) => `<button type="button" data-part="${k}" data-key="part-${k}" aria-pressed="${k === part}">${t}</button>`).join("")}</div>` : ""}${charTools(text, part, gear, [...d.slots, ...m.slots], true)}${part === "ready" ? `<p class="soft small center">You have three characters. Everyone sees the one you pick.</p>` : ""}`);
    if (fresh) sheet.scrollTop = Math.min(sheet.scrollTop, head.offsetTop); // the new part starts at its top
  };
  sheet.firstElementChild.onclick = (e) => {
    const x = e.target.closest("[data-set], [data-part], [data-group], [data-dice], [data-slot], [data-undo], [data-keepit]"); if (!x) return;
    const { set, v, slot } = x.dataset;
    if (x.dataset.group) { group = CHAR_GROUPS.find((g) => g[0] === x.dataset.group); part = last[group[0]] ?? group[3][0][0]; return draw(true); }
    if (x.dataset.part) { part = last[group[0]] = x.dataset.part; return draw(true); }
    if ("dice" in x.dataset) { d.slots[d.slot] = surprise(d.slots[d.slot]); buzz(15); return draw(); }
    if (slot) d.slot = Number(slot);
    else if (set === "ready") d.slots[d.slot] = readyMade[v];
    else if (set) d.slots[d.slot] = charText({ ...charOf(d.slots[d.slot]), [set]: v });
    else if ("undo" in x.dataset) d = JSON.parse(clean);
    else return attempt(x, async () => {
      await saveChar(d); Object.assign(m, { slots: [...d.slots], slot: d.slot }); clean = JSON.stringify(d); kept = true;
    }).then(() => { if (head.isConnected) draw(); });
    draw();
  };
  draw(true); dirty = () => head.isConnected && changed();
}

function editMe() {
  const m = state.me, l = level(m.xp), split = (v) => ({ style: v.style, color: v.color });
  let d = { frame: split(frameOf(m)), banner: split(bannerOf(m)), name: m.full, nick: m.name, bio: m.bio, photo: "" }, clean = JSON.stringify(d), part = "banner", kept = false;
  if (!profiles.has(m.id)) loadProfile(m.id).then(() => { if (head.isConnected) top(); }).catch(() => {});
  openSheet(`<form class="stack"><div class="stack" data-main>${edTop("Your card")}<div class="edhead" data-head></div><div class="stack" data-tools></div><input type="file" accept="image/*" hidden></div><div class="stack" data-crop hidden></div></form>`);
  const f = $("form", sheet), head = $("[data-head]", f), tools = $("[data-tools]", f), file = $("[type=file]", f), main = $("[data-main]", f), cropBox = $("[data-crop]", f), changed = () => JSON.stringify(d) !== clean;
  const small = () => (d.photo && d.photo !== "none" ? `<img src="${d.photo}" alt="">` : d.photo !== "none" && m.avatar?.[0] === "p" && photos.get(`${m.id}:${m.avatar}`) ? `<img src="${esc(photos.get(`${m.id}:${m.avatar}`))}" alt="">` : figure(m.char));
  const small_ = (style) => `<span class="av"><span>${small()}</span>${ring({ style, color: d.frame.color })}</span>`;
  const need = (k, all) => { const n = all[d[k].style][1]; return n > l.n && JSON.parse(clean)[k].style !== d[k].style ? n : 0; };
  const top = () => { const n = Math.max(need("frame", FRAMES), need("banner", BANNERS));
    redraw(head, `${edBar(changed(), n, kept)}${cardOf(m, { name: d.nick || "?", bio: d.bio, banner: d.banner, frame: d.frame })}<div class="inlist">${small_(d.frame.style)}<span><b>${esc(d.nick)}</b><small class="soft">How you look in lists</small></span><span class="lockline" role="status">${n ? `${icon.lock}Unlocks at level ${n}` : ""}</span></div>`); };
  const draw = (fresh) => {
    top();
    const colors = (k) => colorDots(`${k}Color`, Object.entries(PALETTE), d[k].color);
    const body = part === "banner" ? strip(Object.entries(BANNERS).map(([k, [t, n]]) => tile2("banner", k, d.banner.style === k, `<span class="cd">${banner({ style: k, color: d.banner.color })}</span>`, t, n > l.n)).join("")) + colors("banner")
      : part === "frame" ? strip(Object.entries(FRAMES).map(([k, [t, n]]) => tile2("frame", k, d.frame.style === k, small_(k), t, n > l.n)).join("")) + colors("frame")
      : part === "photo" ? `<p class="soft">Your photo is the small round picture in lists and chats. Your character stays on your card. Without a photo, your character is used for both.</p><div class="pair"><button type="button" class="main" data-choose>Choose a photo</button><button type="button" class="plain" data-nophoto ${d.photo === "none" || (!d.photo && m.avatar?.[0] !== "p") ? "disabled" : ""}>Remove it</button></div>`
      : `${nickField(d.nick)}<label class="field">Name<input name="name" maxlength="24" value="${esc(d.name)}" required autocomplete="off"><small>Only on your profile, for friends.</small></label><label class="field">Description<textarea name="bio" rows="3" maxlength="160" placeholder="Early bird. Loud loser. Will do push-ups for pizza.">${esc(d.bio)}</textarea></label>`;
    redraw(tools, `${tabsOf([["banner", "Banner"], ["frame", "Frame"], ["photo", "Photo"], ["text", "Name and text"]], part)}${body}<p class="soft small">You're level ${l.n}. ${nextLook(l)} <button type="button" class="link" data-do="character">Edit your character</button></p>`, fresh);
    const nick = $("[name=nick]", tools); if (nick) nick.dataset.nick = m.name;
  };
  const save = (x) => attempt(x, async () => {
    if (d.nick.trim().length < 3 || !d.name.trim()) throw new Error("Nickname and name can't be empty.");
    await api("me/save", { name: d.name, nick: d.nick, bio: d.bio, frame: `${d.frame.style}-${d.frame.color}`, banner: `${d.banner.style}-${d.banner.color}`, photo: d.photo });
    const shot = d.photo; d.photo = ""; clean = JSON.stringify(d); kept = true;
    await refresh().catch(() => {}); if (shot && shot !== "none") photos.set(`${state.me.id}:${state.me.avatar}`, shot);
    Object.assign(m, state.me); render(); toast("Saved");
  }).then(() => { if (head.isConnected) draw(); });
  f.onsubmit = (e) => { e.preventDefault(); if (!main.hidden && changed() && !$("[data-keepit]", f).disabled) save($("[data-keepit]", f)); };
  main.onclick = (e) => {
    const x = e.target.closest("[data-set], [data-part], [data-undo], [data-keepit], [data-choose], [data-nophoto]"); if (!x) return;
    const { set, v } = x.dataset;
    if (x.dataset.part) { part = x.dataset.part; return draw(true); }
    if ("choose" in x.dataset) return file.click();
    if ("keepit" in x.dataset) return save(x);
    if ("nophoto" in x.dataset) d.photo = m.avatar?.[0] === "p" ? "none" : "";
    else if ("undo" in x.dataset) d = JSON.parse(clean);
    else if (set.endsWith("Color")) d[set.slice(0, -5)].color = v; else d[set].style = v;
    draw();
  };
  tools.addEventListener("input", (e) => { if (["nick", "name", "bio"].includes(e.target.name)) { d[e.target.name] = e.target.value; top(); } });
  const swap = (on) => { main.hidden = on; cropBox.hidden = !on; sheet.scrollTop = 0; };
  file.onchange = () => attempt(null, async () => {
    if (!file.files[0]) return;
    const img = await openPhoto(file.files[0]); file.value = ""; swap(true);
    crop(cropBox, img, d.frame, (result) => { swap(false); if (result) d.photo = result; draw(); });
  });
  draw(true); dirty = () => head.isConnected && changed();
}
// The full photo never leaves the phone, only the finished circle does.
async function openPhoto(file) {
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw new Error("That picture couldn't be opened. Try a JPG or PNG."); }
  const s = Math.min(1, 1600 / Math.max(img.width, img.height));
  if (s === 1) return img;
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * s), height: Math.round(img.height * s) });
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
}
// Move with one finger, zoom with two or with the slider. The circle always stays inside the photo.
function crop(el, img, frame, finish) {
  const SIDE = 640; let zoom = 1, turn = 0, x = 0, y = 0; // x and y: how far the photo's middle is from the circle's middle, in circle widths
  el.innerHTML = `${`<div class="row"><h2 class="grow">Fit your photo</h2></div>`}<div class="stage" tabindex="0" role="img" aria-label="Your photo. Drag to move it, arrow keys work too"><canvas width="${SIDE}" height="${SIDE}"></canvas></div>
    <label class="field">Zoom<input type="range" min="1" max="5" step="0.01" value="1"></label>
    <div class="row"><button type="button" class="plain" data-turn>Rotate</button><span class="grow"></span><span class="soft small">How friends see it</span><span class="av"><span><canvas width="176" height="176"></canvas></span>${ring(frame)}</span><span class="av small"><span><canvas width="136" height="136"></canvas></span>${ring(frame)}</span></div>
    <div class="pair"><button type="button" class="plain" data-no>Cancel</button><button type="button" class="main" data-ok>Use photo</button></div>`;
  const stage = $(".stage", el), [big, ...small] = $$("canvas", el), range = $("[type=range]", el), fingers = new Map();
  const size = () => { const side = turn % 2 ? [img.height, img.width] : [img.width, img.height], fit = zoom / Math.min(...side); return [side[0] * fit, side[1] * fit]; };
  const paint = (cv, circle) => {
    const g = cv.getContext("2d"), n = cv.width, d = n * circle, s = (zoom * d) / Math.min(img.width, img.height);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#101c15"; g.fillRect(0, 0, n, n); g.imageSmoothingQuality = "high";
    g.translate(n / 2 + x * d, n / 2 + y * d); g.rotate((turn * Math.PI) / 2); g.scale(s, s); g.drawImage(img, -img.width / 2, -img.height / 2);
  };
  const draw = () => {
    const [w, h] = size(), mx = (w - 1) / 2, my = (h - 1) / 2;
    x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
    paint(big, 0.86); for (const s of small) paint(s, 1);
  };
  const zoomTo = (z, px = 0, py = 0) => { const old = zoom; zoom = Math.max(1, Math.min(5, z)); x = px + ((x - px) * zoom) / old; y = py + ((y - py) * zoom) / old; range.value = zoom; draw(); };
  const spot = (e) => { const b = stage.getBoundingClientRect(), d = b.width * 0.86; return { x: (e.clientX - b.left - b.width / 2) / d, y: (e.clientY - b.top - b.height / 2) / d }; };
  stage.onpointerdown = (e) => { stage.setPointerCapture(e.pointerId); fingers.set(e.pointerId, spot(e)); };
  stage.onpointermove = (e) => {
    if (!fingers.has(e.pointerId)) return;
    const was = [...fingers.values()], old = fingers.get(e.pointerId), now = spot(e);
    fingers.set(e.pointerId, now);
    if (fingers.size === 1) { x += now.x - old.x; y += now.y - old.y; return draw(); }
    const pts = [...fingers.values()].slice(0, 2), mid = (p) => ({ x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }), gap = (p) => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), a = mid(was), b = mid(pts);
    x += b.x - a.x; y += b.y - a.y;
    zoomTo((zoom * gap(pts)) / Math.max(0.01, gap(was)), b.x, b.y);
  };
  stage.onpointerup = stage.onpointercancel = (e) => fingers.delete(e.pointerId);
  stage.onwheel = (e) => { e.preventDefault(); const p = spot(e); zoomTo(zoom * Math.exp(-e.deltaY / 500), p.x, p.y); };
  stage.onkeydown = (e) => { const by = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key]; if (by) { e.preventDefault(); x += by[0]; y += by[1]; draw(); } };
  range.oninput = () => zoomTo(Number(range.value));
  $("[data-turn]", el).onclick = () => { turn = (turn + 1) % 4; [x, y] = [-y, x]; draw(); };
  $("[data-no]", el).onclick = () => finish("");
  $("[data-ok]", el).onclick = () => { const out = Object.assign(document.createElement("canvas"), { width: 360, height: 360 }); paint(out, 1); finish(out.toDataURL("image/jpeg", 0.84)); };
  draw();
}

// ---- How the app looks on this phone. Every tap shows right away and is kept ----
function looks(look = document.documentElement.dataset.dial) {
  const now = document.documentElement.dataset, lv = level(state.me.xp).n, need = DIALS[look][1], locked = need > lv && look !== now.dial;
  openSheet(`<form data-looks>${heading("Appearance")}<div data-show-dial>${dialShow(look, "sample")}</div>
    <div><p class="label">Mode${tip("Automatic follows your phone.")}</p>${segment("theme", store.get("theme") || "auto", [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]])}</div>
    ${radios("accent", `Color theme${tip("The color of buttons and highlights. Challenges keep their own.")}`, Object.entries(THEMES).map(([k, t]) => [k, `<span class="sw t-${k}"></span>${t}`]), now.accent, "swatches", 4)}
    ${radios("bg", `Background${tip("How much of the color theme is in the background.")}`, [["plain", "Neutral"], ["tint", "Tinted"], ["deep", "Deep color"]], now.bg)}
    ${radios("head", `Top bar${tip("The bar with the page name.")}`, [["plain", "Neutral"], ["color", "In color"]], now.head, "", 2)}
    <div><p class="label">Default dial${tip("Used for every challenge without its own dial style. New styles unlock as you level up.")} <span class="soft small">You're level ${lv}</span></p>${dialTiles(look, lv, "ap")}<p class="lockline" role="status">${locked ? `${icon.lock}Preview. ${DIALS[look][0]} unlocks at level ${need}` : ""}</p></div>
    <p class="soft small">This is only for this phone. Each challenge can also have its own dial and color. Tap the dots on its card, then Dial style.</p></form>`);
  const f = $("form", sheet), keepLook = (dial) => { store.set("look", JSON.stringify({ ...Object.fromEntries(["accent", "bg", "head"].map((k) => [k, f.elements[k].value])), dial })); window.applyTheme(); lastHtml = ""; };
  f.onsubmit = (e) => e.preventDefault();
  f.addEventListener("change", () => keepLook(now.dial));
  f.addEventListener("click", (e) => {
    const k = e.target.closest("[data-pick]")?.dataset.pick, top = sheet.scrollTop; if (!k) return;
    if (DIALS[k][1] <= lv) keepLook(k);
    looks(k); sheet.scrollTop = top; $(`[data-key="ap-${k}"]`, sheet)?.focus({ preventScroll: true });
  });
}

// ---- Settings ----
const prefFields = () => `${radios("units", `Units${tip("Only for you. Every challenge is shown in these units, whatever the others use, and you log in them too.")}`, [["metric", "Metric (km, kg)"], ["imperial", "Imperial (miles, lb)"]], state.me.units, "", 2)}${radios("clock", "Clock", [["24", "24-hour"], ["12", "12-hour"]], String(state.me.clock), "", 2)}`;
const setRow = (pic, hue, title, now, go, cls = "") => `<button type="button" class="setrow ${cls}" data-do="${go}"><span class="setic h-${hue}">${glyph(pic)}</span><span class="grow"><b>${title}</b>${now ? `<small>${now}</small>` : ""}</span>${icon.next}</button>`;
function settings() {
  const m = state.me, look = document.documentElement.dataset, l = level(m.xp);
  const kinds = [["nMessage", "chat", "Messages", "The text itself stays private."], ["nBrag", "megaphone", "Brags", "Someone finished before you and rubs it in."], ["nFriend", "flag", "A friend finishes", "In a challenge you share."], ["nBreak", "sad", "A friend's streak dies", "In a challenge you share."], ["nInvite", "mail", "Requests and invitations", "Friends, new challenges, breaks and votes."], ["nDare", "swords", "Bets and sabotage", "Someone starts a bet or sabotages you."], ["nWeek", "trophy", "Weekly results", "Who won the week, every Monday."], ["nRemind", "calendar", "Daily reminder", "What's left today."], ["nStreak", "flame", "Last call", "Before a streak goes out, and if it does."]];
  const phone = !canPush() ? `<p class="setnote">${isIphone() ? "On iPhone, notifications only work once RepQuest is on your home screen. In Safari, tap Share, then Add to Home Screen." : "This browser can't show notifications. Open RepQuest in Chrome."}</p>`
    : Notification.permission === "denied" ? `<p class="setnote">Notifications are blocked. Turn them on for RepQuest in your phone's settings, then come back.</p>`
    : `<div class="setrow"><span class="setic h-${pushOn ? "green" : "gray"}">${glyph("bell")}</span><span class="grow"><b>${pushOn ? "On for this phone" : "Off on this phone"}</b>${pushOn ? `<small><button type="button" class="link" data-do="push-test">Send a test</button></small>` : "<small>Get a nudge before your flame goes out</small>"}</span><button type="button" class="${pushOn ? "plain" : "main"}" data-do="${pushOn ? "push-off" : "push-on"}">Turn ${pushOn ? "off" : "on"}</button></div>`;
  const pics = { chat: icon.chat };
  openSheet(`<form data-auto class="settings">${heading("Settings")}
    <button type="button" class="sethero" data-do="edit-me">${banner(bannerOf(m))}${avatar(m, "mid", false)}<span class="grow"><b>${esc(m.name)}</b><small>Level ${l.n} ${l.tier}</small></span><span class="pill">Edit card</span></button>
    <h3>Look</h3><div class="setbox">${setRow("palette", "violet", "Appearance", `${THEMES[look.accent] ?? THEMES.green}, ${{ light: "light", dark: "dark" }[store.get("theme")] ?? "automatic"}, ${(DIALS[look.dial] ?? DIALS.classic)[0].toLowerCase()} dial`, "looks")}${setRow("shirt", "orange", "My character", "Hair, clothes and gear", "character")}</div>
    <h3>Units and time</h3><div class="setbox pad">${prefFields()}</div>
    <h3>Notifications</h3><div class="setbox">${phone}
      <details class="setmore"><summary class="setrow"><span class="setic h-blue">${glyph("mail")}</span><span class="grow"><b>What to send</b><small data-count>${kinds.filter(([k]) => m[k]).length} of ${kinds.length} on</small></span></summary>${kinds.map(([k, pic, t, hint]) => `<label class="setrow switch">${pics[pic] ?? glyph(pic)}<span class="grow"><b>${t}</b><small>${hint}</small></span><input type="checkbox" role="switch" name="${k}" ${m[k] ? "checked" : ""}></label>`).join("")}</details>
      <div class="settimes">${timeField("remindAt", "Reminder at", m.remindAt)}${timeField("streakAt", "Last call at", m.streakAt)}<p class="soft small">A challenge can have its own time. Tap the dots on its card, then Notifications.</p></div></div>
    <h3>Privacy</h3><div class="setbox"><label class="setrow switch"><span class="setic h-blue">${glyph("users")}</span><span class="grow"><b>People can find me</b><small>By my nickname. My friend code and link always work.</small></span><input type="checkbox" role="switch" name="findable" ${m.findable ? "checked" : ""}></label>${setRow("shield", "gray", "Blocked people", state.blocked.length ? many(state.blocked.length, "person").replace("persons", "people") : "Nobody", "blocked")}</div>
    <h3>More</h3><div class="setbox">${setRow("gift", "pink", "Enter a code", m.secret?.length ? `${many(m.secret.length, "secret")} found` : "Unlock something secret", "code")}${setRow("rocket", "green", "Show the tour", "A quick look around", "tour")}</div>
    <h3>Account</h3><div class="setbox">${setRow("key", "gray", "Change password", `Logged in as ${esc(m.login)}`, "account")}${setRow("out", "gray", "Log out", "", "logout")}${setRow("bin", "red", "Delete my account", "", "delete", "danger")}</div></form>`);
  const f = $("form", sheet); f.addEventListener("change", () => { $("[data-count]", f).textContent = `${$$(".setmore [role=switch]:checked", f).length} of ${kinds.length} on`; });
}

// ---- Secret codes: a locked flame in the dark. Typing wakes it up, without showing how long a code is ----
function vaultSheet() {
  const have = state.me.secret ?? [];
  openSheet(`<form data-form="code" class="stack vault">${heading("Secret code")}
    <div class="vaultpic" aria-hidden="true"><span class="rays"></span><span class="shadow">${flame(30, "orange", 104)}</span><span class="padlock"><svg viewBox="0 0 40 44"><path class="shackle" d="M11 20v-7a9 9 0 0 1 18 0v7"/><rect x="5" y="19" width="30" height="22" rx="6"/><circle cx="20" cy="28" r="3.200"/><path class="slot" d="M20 29v6"/></svg></span></div>
    <p class="center" role="status" data-hint>Something is locked in here. Got a code?</p>
    <input class="codein" name="code" required maxlength="20" placeholder="YOUR CODE" aria-label="Your code" autocapitalize="characters" autocomplete="off" spellcheck="false" enterkeyhint="go"><button class="main">Unlock</button>
    ${have.length ? `<div class="foundrow"><span class="soft small">Found so far</span>${have.map((k) => `<span>${flame(30, k, 34)}<b>${flameName(k)}</b></span>`).join("")}</div>` : ""}</form>`);
  $(".codein", sheet).addEventListener("compositionend", (e) => e.target.oninput({}));
  const pic = $(".vaultpic", sheet), input = $(".codein", sheet); let was = "";
  // Capital letters and numbers only, whatever the keyboard sends.
  input.oninput = (e) => { if (e.isComposing) return; const at = input.selectionStart, caps = (t) => t.toUpperCase().replace(/[^A-Z0-9]/g, ""), next = caps(input.value); if (next !== input.value) { const to = caps(input.value.slice(0, at)).length; input.value = next; input.setSelectionRange(to, to); } pic.classList.remove("no"); pic.classList.toggle("lit", !!next); if (next !== was) { was = next; $(".padlock", pic).animate?.([{ rotate: "0deg" }, { rotate: "-7deg" }, { rotate: "6deg" }, { rotate: "0deg" }], calm.matches ? 0 : 200); } };
}

// ---- The tour: a few pages about what matters most. Any page and the whole thing can be skipped ----
const TOUR_TABS = [["ready", "Ready"], ["skin", "Skin"], ["hair", "Hair"], ["beard", "Beard"], ["top", "Clothes"], ["mood", "Mood"]];
function surprise(text) {
  const any = (k) => { const l = Object.keys(PARTS[k]).filter((v) => !RETIRED.includes(`${k}:${v}`)); return l[Math.floor(Math.random() * l.length)]; };
  return charText({ ...charOf(text), ...Object.fromEntries(["skin", "hair", "hairc", "mood", "top", "wear", "bg", "pattern", "shape", "iris"].map((k) => [k, any(k)])), beard: Math.random() < .3 ? any("beard") : "none" });
}
function tour(done = () => {}) {
  const m = state.me, dial = document.documentElement.dataset.dial, join = state.event && !state.event.joined, own = !untouched(), GOAL = 30;
  let i = 0, next = "", reps = 10, text = m.slots[m.slot], part = "ready";
  const say = (who, words, mine) => `<div class="say ${mine ? "mine" : ""}">${`<span class="face">${figure(who)}</span>`}<span>${words}</span></div>`;
  const pages = [
    { t: "Welcome to RepQuest", w: "Set a daily goal and do it with friends. Every day you finish, your flame grows. Miss a day and it goes out.", cls: "night", pic: () => `<div class="grow3">${[[1, 52], [7, 76], [30, 108]].map(([n, size]) => `<span>${flame(n, "orange", size)}<b>Day ${n}</b></span>`).join("")}</div>` },
    { t: () => (reps >= GOAL ? "Goal done. That's it" : "Log what you did"), w: () => (reps >= GOAL ? "In a real challenge, this is when your flame grows." : "Turn the dial, use the stopwatch or count by tapping. Try it here:"), cls: "", pic: () => `<div class="dialface ${reps >= GOAL ? "full" : ""}" data-dial="${dial}">${gauge("tour", (reps / GOAL) * 100, dial, true)}<div class="mid"><span class="num">${reps}</span><span class="soft">of ${GOAL} reps</span></div></div>`,
      more: () => `<div class="try"><button type="button" class="plain" data-rep="-5" data-key="rep-less" ${reps ? "" : "disabled"}>-5</button><button type="button" class="plain" data-rep="5" data-key="rep-more" ${reps >= GOAL ? "disabled" : ""}>+5</button></div>` },
    { t: own ? "Your character" : "Make your character", w: "This is how friends see you. Hats, glasses and more gear are in your Profile.", cls: "me", char: true, pic: () => `${banner(bannerOf(m))}<span class="who3">${figure(text, true)}</span><button type="button" class="icon dice" data-dice data-key="dice" aria-label="Surprise me">${glyph("dice")}</button>`,
      more: () => `<div class="looktools">${tabsOf(TOUR_TABS, part)}${charTools(text, part, [])}</div>` },
    { t: "Tokens and XP", w: "Finished goals earn tokens to spend in that challenge. Your profile earns XP and climbs from Rookie to Titan.", cls: "", pic: () => `<div class="earn"><div><span class="paid">${coin}<b>+2</b></span>${icon.next}${["ice", "bolt", "dragon"].map((k) => flame(7, k, 50)).join("")}</div><div class="tiers">${TIERS.map((_, k) => emblem(k)).join("")}</div></div>` },
    { t: "Days off are fine", w: "Sick or on holiday? Tap the three dots on a challenge, then Take a break. Your flame waits for you.", cls: "", pic: () => `<div class="offweek">${flame(12, "ice", 84)}<div>${[..."MTWTFSS"].map((d, k) => `<span class="${k > 1 && k < 5 ? "off" : ""}">${k > 1 && k < 5 ? icon.moon : icon.check}<small>${d}</small></span>`).join("")}</div></div>` },
    { t: "Better with friends", w: `Invite them with a link or by nickname. Compete, bet and brag. In chats, ${touchy() ? "hold a message to react and swipe it to reply" : "point at a message to react or reply"}.`, cls: "", pic: () => `<div class="says">${say(readyMade[1], "30 push-ups before breakfast. You?")}${say(text, "Still in bed. 5 tokens say I beat you.", true)}${say(readyMade[2], "I want to see this")}</div>` },
    { t: "Units and time", w: "You can change these later in Settings.", more: () => `<form data-auto class="stack">${prefFields()}</form>` },
    join ? { t: "Join the global event", w: "Easy to start, hard to finish. You can have your own challenges next to it.", more: () => eventCard("tour") } : { t: "Your first challenge", w: "Pick a ready-made one or make your own.", cls: "night", pic: () => `<div class="picks">${["pushup", "run", "plank", "yoga", "bike", "swim"].map((k) => `<span>${glyph(k)}</span>`).join("")}</div>` },
  ];
  openSheet(`<div class="tour"></div>`);
  const box_ = $(".tour", sheet), changed = () => text !== m.slots[m.slot];
  const draw = (fresh) => {
    const p = pages[i], last = i === pages.length - 1, look = changed();
    redraw(box_, `<div class="tourtop">${i ? `<button type="button" class="icon" data-prev aria-label="Back">${icon.back}</button>` : "<span></span>"}<div class="tourbars" role="img" aria-label="Page ${i + 1} of ${pages.length}">${pages.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div><button type="button" class="link" data-end>${last ? "Close" : "Skip"}</button></div>
      <div class="stack page ${fresh ? "in" : ""}">${p.pic ? `<div class="pic ${p.cls}">${p.pic()}</div>` : ""}<h2 tabindex="-1">${typeof p.t === "function" ? p.t() : p.t}</h2><p class="soft">${typeof p.w === "function" ? p.w() : p.w}</p>${p.more?.() ?? ""}</div>
      <div class="tourend">${last ? `<button type="button" class="main wide" data-end="${join ? "event-join" : "new"}">${join ? "Join" : "Pick one"}</button><div class="pair">${join ? `<button type="button" class="plain" data-end="new">Pick another</button>` : ""}<button type="button" class="plain" data-end>Just look around</button></div>`
        : p.char ? `<div class="pair"><button type="button" class="plain" data-next>${own ? "Leave it" : "I'll do it later"}</button>${look ? `<button type="button" class="main" data-keepme>Keep this look</button>` : `<button type="button" class="main" data-dice>Surprise me</button>`}</div>`
        : `<button type="button" class="main wide" data-next>${i ? "Next" : "Show me"}</button>`}</div>`, fresh);
    if (fresh) { sheet.scrollTop = 0; $("h2", box_).focus({ preventScroll: true }); }
  };
  const turn_ = (by) => { if (pages[i].char) text = m.slots[m.slot]; i = Math.max(0, Math.min(pages.length - 1, i + by)); draw(true); };
  box_.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return; const { set, v, rep } = b.dataset;
    if ("next" in b.dataset) turn_(1); else if ("prev" in b.dataset) turn_(-1);
    else if ("end" in b.dataset) { next = b.dataset.end; sheet.close(); }
    else if (rep) { reps = Math.max(0, Math.min(GOAL, reps + Number(rep))); buzz(reps >= GOAL ? [40, 40, 80] : 12); if (reps >= GOAL) confetti(); draw(); }
    else if (b.dataset.part) { part = b.dataset.part; draw(); const on = $(".strip [aria-pressed=true]", box_); if (on) on.parentElement.scrollLeft = on.offsetLeft - 120; }
    else if ("dice" in b.dataset) { text = surprise(text); buzz(15); draw(); }
    else if (set) { text = set === "ready" ? readyMade[v] : charText({ ...charOf(text), [set]: v }); draw(); }
    else if ("keepme" in b.dataset) attempt(b, async () => { const slots = [...m.slots]; slots[m.slot] = text; await saveChar({ slots, slot: m.slot }); m.slots = slots; if (box_.isConnected) turn_(1); });
  };
  // A swipe to the side turns the page, except over things that scroll sideways themselves.
  let from = null;
  box_.ontouchstart = (e) => { const t = e.touches[0]; from = e.touches.length === 1 && !e.target.closest(".strip, .slots, .dots2, input, select") ? [t.clientX, t.clientY] : null; };
  box_.ontouchend = (e) => { if (!from) return; const t = e.changedTouches[0], dx = t.clientX - from[0], dy = t.clientY - from[1]; from = null; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy) && (dx < 0 ? i < pages.length - 1 : i > 0)) turn_(dx < 0 ? 1 : -1); };
  draw(true);
  onClose = () => { if (!state?.me.toured) { state.me.toured = true; api("toured").catch(() => {}); } done(next); };
}

// ---- Notifications ----
const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const keyBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function subscribe() {
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(state.pushKey) }));
  const { endpoint, keys } = sub.toJSON();
  await api("push", { endpoint, ...keys });
  pushOn = true;
}
async function pushOff() {
  const sub = canPush() && (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription());
  if (sub) { await api("push/off", { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
  pushOn = false;
}

// ---- Buttons ----
const reopen = (id) => { const c = findC(id); if (c) shop(c); else sheet.close(); };
const letIn = (b, yes) => attempt(b, async () => {
  const { id, who } = b.dataset, name = findC(id).waits.find((w) => w.id === Number(who))?.name; await api("wait/answer", { id, user: Number(who), accept: yes }).finally(() => refresh()); refreshBoard().catch(() => {});
  if (yes) buzz(40); toast(yes ? `${name} is in` : "Request declined"); if (sheet.open) here?.do === "bell" ? bell() : peopleSheet(findC(id));
});
const tourEnd = (next) => { if (next) setTimeout(() => { trail = []; here = null; next === "event-join" ? joinEvent() : view({ dataset: { do: next } }); }); }; // once the tour has closed
const doing = {
  close: () => leave(), "go-back": goBack, "never-mind": () => (here ? show_(here) : sheet.close()),
  menu: () => {
    menu.innerHTML = [["settings", "Settings"], ["looks", "Appearance"], ["invite", "Invite a friend"], ["how", "How it works"], ["logout", "Log out"]].map(([k, t]) => `<button data-do="${k}">${t}</button>`).join("");
    menu.togglePopover();
  },
  bell, later: (b) => { store.set("later", JSON.stringify([...laters(), b.dataset.v].slice(-60))); render(); toast("It's in the bell at the top"); },
  "clap-open": (b) => { const row = b.closest(".newsrow"), old = $(".clappick", sheet); old?.remove(); if (old && old.dataset.id === b.dataset.id) return; row.insertAdjacentHTML("beforeend", `<div class="clappick" data-id="${b.dataset.id}">${CLAPS.map((x) => `<button type="button" data-do="clap" data-id="${b.dataset.id}" data-v="${x}" aria-label="React with ${x}" aria-pressed="${b.textContent === x}">${x}</button>`).join("")}</div>`); },
  clap: (b) => attempt(b, async () => { const e = feed.list.find((x) => x.id === Number(b.dataset.id)), me = state.me.id, off = e.claps.some((c) => c.user === me && c.x === b.dataset.v); await api("clap", { id: e.id, x: off ? "" : b.dataset.v }); e.claps = [...e.claps.filter((c) => c.user !== me), ...(off ? [] : [{ user: me, x: b.dataset.v }])]; buzz(12); bell(); }),
  recap: recapSheet, "recap-off": () => { store.set("recap", recapFrom()); render(); toast("It's on your profile until Sunday"); },
  "cal-set": calSet, "cal-day": (b) => { const id = Number(b.dataset.id); stepCal(id, { day: calView(id).day === b.dataset.v ? "" : b.dataset.v }); }, "cal-step": (b) => { const id = Number(b.dataset.id); stepCal(id, { day: "", month: monthBy(calView(id).month, Number(b.dataset.by)) }); },
  "cal-on": (b) => attempt(b, async () => { await api("calendar/set", { hide: [] }); state.me.cal = ""; cals.clear(); await loadCal(state.me.id); render(); }),
  shared: () => sharedForm(), room: (b) => room(findC(b.dataset.id)), blocked: blockedSheet,
  unblock: (b) => attempt(b, async () => { await api("block", { id: Number(b.dataset.id) }); await refresh(); blockedSheet(); toast("Unblocked"); }),
  block: (b) => { const id = Number(b.dataset.id), name = esc(nameOf(id)); ask(`Block ${name}?`, `${isFriend(id) ? "You stop being friends and leave each other's challenges. " : ""}They can't find you, write to you or invite you any more, and they aren't told. You can undo it in Settings.`, "Block", async () => { await api("block", { id, on: true }); profiles.delete(id); await refresh(); refreshBoard().catch(() => {}); }, () => { sheet.close(); toast(`${nameOf(id) === "Someone" ? "They're" : `${nameOf(id)} is`} blocked`); }); },
  mute: (b) => attempt(b, async () => { const f = person(Number(b.dataset.id)), on = !f.mute; await api("friend/mute", { id: f.id, on }); await refresh(); toast(on ? `${f.name} is muted` : `${f.name} can reach you again`); doing.person({ dataset: { id: String(f.id) } }); }),
  settings, looks: () => looks(), unlocks, character: (b) => charSheet(b), safety: (b) => attempt(b, () => safety(b)), back: (b) => attempt(b, () => stepBack(b.dataset.v, Number(b.dataset.by))),
  bonus: (b) => attempt(b, async () => {
    const on = b.getAttribute("aria-pressed") !== "true", res = await api("bonus", { id: b.dataset.id, done: on });
    await refresh(); refreshBoard().catch(() => {}); profiles.delete(state.me.id); buzz(on ? 30 : 8);
    toast(on ? `Bonus done${[res.xp && `+${res.xp} XP`, res.tokens && `+${many(res.tokens, "token")}`].filter(Boolean).map((x, i) => (i ? `, ${x}` : `. ${x}`)).join("")}${res.achievements.length ? `. New: ${res.achievements.map((a) => a.name).join(", ")}` : ""}` : "Undone");
  }),
  "event-join": joinEvent, "event-off": () => { store.set("event-off", String(state.event.id)); render(); toast("You can still join under New challenge"); }, "event-ranks": (b) => eventRanks(findC(b.dataset.id)),
  tour: () => tour(tourEnd), new: startPage, preset: (b) => builder(null, presetIn(b.dataset.id)), "edit-me": editMe,
  how: () => openSheet(`<div class="stack">${heading("How it works")}<button type="button" class="plain" data-do="tour">Take the tour</button><p>Finish a challenge's goal and its flame grows. Miss a workout day and it goes out. Rest days and skipped days keep it burning without opening the app.</p>
    <h3>XP and levels</h3><p>Your profile gets ${XP.login} XP a day just for opening the app, plus XP for one quest a day (the hardest one you finish: ${Object.entries(XP.quest).map(([k, n]) => `${n} for a ${EFFORT[k].toLowerCase()} goal`).join(", ")}) and for achievements. More quests on the same day don't add XP.</p>
    <p>A streak multiplies the daily XP. It grows a little every day, up to 2× after ${BOOST_DAYS} days. Levels unlock frames, banners and dials until level ${lastLook}. From ${TIERS[4][1]} up to ${TIERS.at(-1)[1]} it's only about how cool your card looks.</p>
    <h3>Days off</h3><p>Take a few days off just for yourself: your streak is frozen and the others keep going. Or ask for a break for everyone, and if enough people agree the whole challenge stands still. Whoever makes the challenge picks if days off are allowed, who has to agree, how long and how often. Normally a break starts the next day and there are 3 days between two of them.</p>
    <h3>Bets</h3><p>Start a bet in a challenge and ask one friend or everyone. Whoever joins puts in the same number of tokens, and the most done by midnight takes them all. A tie splits it. If nobody joins, you get your tokens back.</p>
    <h3>Running a challenge</h3><p>Whoever makes a challenge controls it, and can let admins or everyone help under Permissions. A link lets in people who aren't friends yet. New goals always start the next day.</p>
    <h3>Shared goals</h3><p>One big number and a last day. Everyone adds what they do, and once you reach it, everyone who did at least a small part gets XP. Find it under New challenge.</p>
    <h3>No internet?</h3><p>Log as usual. It waits on your phone and is sent when you're back online, as long as that's within two days.</p>
    <h3>Being left alone</h3><p>Nobody can ask you the same thing over and over: a no is remembered. You can mute a friend, block someone, and choose in Settings if people can find you by nickname.</p>
    <h3>Tokens</h3><p>Each daily challenge has its own wallet and its own rules, picked by whoever made it. Tap the coin on its card to spend and to see how to earn more. Tap the flame to change how it looks.</p>
    <h3>Private chats</h3><p>Only friends can write to each other. In a challenge's chat, your friends in it can read you and nobody else. Messages are locked on your phone and can only be opened by you and your friend. Your password is the key, so there's no way to get old messages back if you forget it.</p></div>`),
  period: (b) => { period = b.dataset.v; dayBack = 0; render(); },
  "pick-day": (b) => { pickedDay = b.dataset.v; render(); },
  "me-tab": () => go("profile"),
  theme: (b) => { store.set("theme", b.dataset.v); window.applyTheme(); for (const x of $$("[data-do=theme]", sheet)) x.setAttribute("aria-pressed", x === b); },
  pin: (b) => { const on = togglePin(Number(b.dataset.id)); buzz(20); toast(on ? "Pinned to the top" : "Unpinned"); if (on) scrollTo({ top: 0, behavior: "smooth" }); },
  log: (b) => logSheet(findC(b.dataset.id)), timer: (b) => timeIt(findC(b.dataset.id)),
  teams: (b) => teamSheet(findC(b.dataset.id)), people: (b) => peopleSheet(findC(b.dataset.id)), member: (b) => memberSheet(findC(b.dataset.id), Number(b.dataset.who)), perms: (b) => permsSheet(findC(b.dataset.id)), dial: (b) => dialSheet(findC(b.dataset.id)),
  code: () => vaultSheet(),
  "wear-all": (b) => attempt(b, async () => {
    for (const c of [...state.challenges, ...state.upcoming].filter((x) => x.daily && !x.shared && worn(x) !== b.dataset.v)) await api("perk", { id: c.id, kind: "flame", color: b.dataset.v });
    await refresh(); refreshBoard().catch(() => {}); buzz(30); sheet.close(); if (tab !== "today") go("today"); toast(`Burning in ${flameName(b.dataset.v)}`);
  }),
  flame: (b) => flameSheet(findC(b.dataset.id), b.dataset.v),
  wear: (b) => attempt(b, async () => {
    const { id, v } = b.dataset, bought = !ownsFlame(findC(id), v); await api("perk", { id, kind: "flame", color: v }); await refresh(); refreshBoard().catch(() => {}); buzz(30);
    if (bought) return gotNew([{ kind: "flame", k: v, where: findC(id).title }], true);
    toast(`Burning in ${flameName(v)}`); flameSheet(findC(id), v);
  }),
  price: (b) => { const i = $("input", b.parentElement); i.value = Math.min(9999, Math.max(0, Math.round(number(i.value)) + Number(b.dataset.v))); i.dispatchEvent(new Event("input", { bubbles: true })); },
  "ex-more": (b) => { const { p } = b.dataset, list = $(`[data-ex=${p}]`, b.closest("form")); if (list.children.length >= 14) return toast("14 is the most."); list.insertAdjacentHTML("beforeend", exRow(p)); list.lastElementChild.firstElementChild.focus(); },
  "ex-less": (b) => { const { p } = b.dataset, f = b.closest("form"), list = $(`[data-ex=${p}]`, f); b.parentElement.remove(); if (!list.children.length) list.innerHTML = exRow(p); f.dispatchEvent(new Event("input")); },
  "ex-idea": (b) => {
    const { p, v } = b.dataset, f = b.closest("form"), now = collect(f), goal = now.target || 20, list = $(`[data-ex=${p}]`, f), blank = [...list.children].find((r) => !r.children[0].value.trim()), part = isWhole(now.unit, goal) ? Math.max(1, Math.round(goal / 4)) : Math.max(0.1, Math.round(goal * 2.5) / 10);
    if (!blank && list.children.length >= 14) return toast("14 is the most.");
    const row = exRow(p, v === "same" ? [`Extra ${(now.title || f.elements.title?.value || "reps").toLowerCase()}`.slice(0, 30), part, now.unit || "reps"] : BONUS_IDEAS[v]);
    if (blank) blank.outerHTML = row; else list.insertAdjacentHTML("beforeend", row);
    f.dispatchEvent(new Event("input"));
  },
  bet: (b) => betSheet(findC(b.dataset.id)),
  "bet-yes": (b) => attempt(b, async () => { await api("bet/answer", { id: b.dataset.id, yes: true }); await refresh(); buzz(40); toast("You're in. Most done by midnight wins."); }),
  "bet-no": (b) => attempt(b, async () => { await api("bet/answer", { id: b.dataset.id }); await refresh(); toast("You stayed out. It costs nothing."); }),
  "wait-yes": (b) => letIn(b, true), "wait-no": (b) => letIn(b, false),
  "copy-link": (b) => attempt(b, async () => { const url = linkUrl(findC(b.dataset.id).link.code); try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { toast(url); } }),
  "share-link": (b) => { const c = findC(b.dataset.id); return shareLink(linkUrl(c.link.code), `Join ${c.title} on RepQuest`); },
  "link-join": (b) => attempt(b, async () => {
    const { in: inside } = await api("link/join", { code: store.get("join") }); store.set("join", null); await refresh(); refreshBoard().catch(() => {}); buzz(40); sheet.close();
    toast(inside ? "You're in. Good luck." : "Request sent. You get a notification when someone answers."); if (tab !== "today") go("today");
  }),
  flames: (b) => flamesSheet(person(Number(b.dataset.id))), spot: (b) => spot(b.dataset),
  "spot-join": (b) => attempt(b, async () => {
    const { id, via } = b.dataset, { in: inside } = await api("challenge/join", { id, via }); profiles.delete(Number(via)); await refresh(); refreshBoard().catch(() => {}); buzz(40); loadProfile(Number(via)).catch(() => {});
    if (!inside) { toast("Request sent. You get a notification when someone answers."); return spot({ id, via }); }
    sheet.close(); toast("You're in. Good luck."); if (tab !== "today") go("today");
  }),
  befriend: (b) => attempt(b, async () => { const { name, friends } = await api("friend", { id: Number(b.dataset.id) }); await refresh(); b.textContent = friends ? "You're friends now" : "Friend request sent"; toast(friends ? `You and ${name} are connected` : `Request sent to ${name}`); }),
  role: (b) => {
    const { id, who, v } = b.dataset, c = findC(id), name = esc(nameOf(Number(who))), work = async () => { await api("member", { id, user: Number(who), do: v }); await refresh(); refreshBoard().catch(() => {}); };
    if (v === "admin" || v === "member") return attempt(b, async () => { await work(); toast("Saved"); memberSheet(findC(id), Number(who)); });
    const [title, text, yes] = { remove: [`Remove ${name}?`, `They're out of ${esc(c.title)} and their flame there stops. You can invite them again.`, "Remove"], block: [`Block ${name}?`, `They're out of ${esc(c.title)} and can't come back with the link. Inviting them yourself undoes it.`, "Block"], owner: [`Hand ${esc(c.title)} to ${name}?`, "They control everything from then on, and you become an admin. Only they can give it back.", "Hand it over"] }[v];
    ask(title, text, yes, work, goBack);
  },
  "skip-char": () => { store.set("skipChar", "1"); render(); },
  finish: (b) => { const c = findC(b.dataset.id); return saveAmount(c, Math.max(Number(b.dataset.amount) || mineIn(c).goal, mineIn(c).amount), b); },
  details: (b) => details(findC(b.dataset.id)), edit: (b) => editSheet(findC(b.dataset.id)), "shop-edit": (b) => { editSheet(findC(b.dataset.id)); const box = $("[data-sum=tokens]", sheet).closest("details"); box.open = true; box.scrollIntoView({ block: "start" }); }, shop: (b) => shop(findC(b.dataset.id)),
  brag: (b) => bragSheet(findC(b.dataset.id), Number(b.dataset.who)),
  chat: (b) => chat(person(Number(b.dataset.id))),
  async person(b) {
    const f = person(Number(b.dataset.id));
    const draw = () => openSheet(`<div class="stack">${heading("Profile")}${profileView(f)}<div class="pair"><button class="plain danger" data-do="remove-friend" data-id="${f.id}">Remove friend</button><button class="main" data-do="chat" data-id="${f.id}">Message</button></div><div class="pair"><button type="button" class="plain danger" data-do="block" data-id="${f.id}">Block</button><button type="button" class="plain" data-do="mute" data-id="${f.id}" aria-pressed="${!!f.mute}">${f.mute ? "Unmute" : "Mute"}</button></div><p class="soft small center">${f.mute ? "Muted: nothing from them makes your phone buzz." : "Mute stops their notifications. You stay friends."}</p>${f.pub && chatKey() ? `<button class="link soft small" data-do="safety" data-id="${f.id}">Check chat encryption</button>` : ""}</div>`);
    draw(); const box = sheet.firstElementChild;
    await attempt(null, async () => { await Promise.all([loadProfile(f.id), loadCal(f.id), board ? 0 : refreshBoard()]); if (box.isConnected) { const top = sheet.scrollTop; draw(); sheet.scrollTop = top; } });
  },
  buy: (b) => {
    const { id, kind, day } = b.dataset, item = SHOP[kind], c = findC(id), cost = priceOf(c, kind);
    const work = async () => { await api("perk", { id, kind, day }); await refresh(); refreshBoard().catch(() => {}); buzz(30); toast(kind === "rescue" ? "Your flame is back" : `${item.name}: done`); };
    const what = kind === "skip" ? `Skip ${day}?` : `${item.name}?`;
    ask(what, `${item.text} ${cost ? `It costs ${many(cost, "token")} and you have ${mineIn(c).tokens}.` : "It's free here."}`, cost ? `Spend ${cost}` : "Use it", work, () => reopen(id));
  },
  prank: (b) => prankSheet(findC(b.dataset.id), Number(b.dataset.who)),
  "prank-go": (b) => attempt(b, async () => {
    const { id, kind, who } = b.dataset, { blocked } = await api("prank", { id, kind, who });
    buzz(30); await refresh(); toast(blocked ? `${nameOf(Number(who))} had an umbrella. Blocked.` : `${SABOTAGE[kind].name} sent`); sheet.close();
  }),
  "edit-yes": (b) => attempt(b, async () => { const { applied } = await api("edit/answer", { id: b.dataset.id, accept: true }); await refresh(); settledAsk(); toast(applied ? "Agreed. It's changed." : "You said yes"); }),
  pause: (b) => pauseSheet(findC(b.dataset.id)),
  "break-yes": (b) => attempt(b, async () => { const { on } = await api("break/answer", { id: b.dataset.id, accept: true }); await refresh(); settledAsk(); buzz(30); toast(!on ? "You said yes" : b.dataset.own ? "They can take their break" : "The break is on. Your streak is safe."); }),
  "break-no": (b) => attempt(b, async () => { const { over } = await api("break/answer", { id: b.dataset.id }); await refresh(); settledAsk(); toast(over ? "No break then" : "You said no"); }),
  "break-end": (b) => attempt(b, async () => { await api("break/end", { id: b.dataset.id, who: b.dataset.who }); await refresh(); sheet.close(); toast(mineIn(findC(b.dataset.id)).rest ? "The break ends tonight" : "The break is over"); }),
  "edit-no": (b) => attempt(b, async () => { const { over } = await api("edit/answer", { id: b.dataset.id }); await refresh(); settledAsk(); toast(over ? "It stays as it was" : "You said no"); }),
  end: (b) => { const c = findC(b.dataset.id); ask(`End ${esc(c.title)}?`, c.day > state.today ? "It hasn't started yet, so it just disappears." : "It leaves everyone's Today page. Flames, tokens and settings are kept, and you can continue it or start over under Old quests on your profile.", "End it", async () => { await api("challenge/end", { id: c.id }); refreshBoard().catch(() => {}); }); },
  old: (b) => oldSheet(state.old.find((c) => c.id === Number(b.dataset.id))), again: (b) => { const c = state.old.find((x) => x.id === Number(b.dataset.id)); c.shared ? sharedForm(c) : builder(c); },
  "friend-yes": (b) => attempt(b, async () => { const { achievements } = await api("friend/answer", { id: b.dataset.id, accept: true }); await refresh(); refreshBoard().catch(() => {}); buzz(40); toast(`You're connected${achievements?.length ? `. New: ${achievements.map((a) => a.name).join(", ")}` : ""}`); }),
  "friend-no": (b) => attempt(b, async () => { await api("friend/answer", { id: b.dataset.id }); await refresh(); toast("Request declined"); }),
  "friend-cancel": (b) => attempt(b, async () => { await api("friend/cancel", { id: b.dataset.id }); await refresh(); toast("Request cancelled"); }),
  unlock: () => unlockSheet(null),
  ask: (b) => inviteSheet(findC(b.dataset.id)),
  "invite-yes": (b) => attempt(b, async () => { await api("challenge/answer", { id: b.dataset.id, accept: true }); await refresh(); refreshBoard().catch(() => {}); buzz(40); toast("You're in. Good luck."); }),
  "invite-no": (b) => attempt(b, async () => { await api("challenge/answer", { id: b.dataset.id }); await refresh(); toast("Invitation declined"); }),
  leave: (b) => {
    const c = findC(b.dataset.id) ?? state.old.find((x) => x.id === Number(b.dataset.id));
    ask(`Leave ${esc(c.title)}?`, isEvent(c) ? "You disappear from the ranking. If you join again, what you did is still there." : `Your flame stops here. ${esc(nameOf(c.owner))} can invite you again.`, "Leave", async () => { await api("challenge/leave", { id: c.id }); refreshBoard().catch(() => {}); });
  },
  "remove-challenge": (b) => {
    const c = state.old.find((x) => x.id === Number(b.dataset.id));
    ask(`Delete ${esc(c.title)}?`, "It's gone from everyone's old quests, along with its flames and tokens. XP and achievements stay.", "Delete", async () => { await api("challenge/remove", { id: c.id }); refreshBoard().catch(() => {}); });
  },
  "remove-friend": (b) => {
    const f = person(Number(b.dataset.id));
    ask(`Remove ${esc(f.name)}?`, "You won't see each other's progress or messages any more, and each of you leaves the challenges the other one made. Challenges someone else made go on.", "Remove", async () => { await api("friend/remove", { id: f.id }); refreshBoard().catch(() => {}); });
  },
  "add-friend": () => codeSheet("Find someone", "Type their nickname, or the code from their Friends page. They get a request to accept.", "Nickname or code", "friend"),
  async invite() {
    const url = `${location.origin}/?add=${state.me.code}`;
    if (navigator.share) return navigator.share({ title: "RepQuest", text: "Join my workout challenges on RepQuest", url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); toast("Invite link copied"); } catch { toast(url); }
  },
  async install() { const p = installPrompt; installPrompt = null; await p.prompt(); render(); },
  "skip-push": () => { store.set("skipPush", "1"); render(); },
  "skip-install": () => { store.set("skipInstall", "1"); render(); },
  "push-on": (b) => attempt(b, async () => {
    if ((await Notification.requestPermission()) !== "granted") { render(); throw new Error("Notifications are off. You can turn them on later in Settings."); }
    try { await subscribe(); } catch (e) { throw e.status ? e : new Error("This phone couldn't turn on notifications. Check that your browser is up to date."); }
    render(); if (sheet.open) settings(); toast("Notifications are on");
  }),
  "push-off": (b) => attempt(b, async () => { await pushOff(); store.set("skipPush", "1"); settings(); toast("Notifications are off on this phone"); }),
  "push-test": (b) => attempt(b, async () => { await api("push/test"); toast("Test sent"); }),
  account,
  auth: (b) => { joining = b.dataset.v === "join"; const typed = Object.fromEntries(new FormData($("form", app))); welcome(); for (const [k, v] of Object.entries(typed)) if ($("form", app).elements[k]) $("form", app).elements[k].value = v; },
  peek: (b) => { const i = b.previousElementSibling, on = i.type === "password"; i.type = on ? "text" : "password"; b.textContent = on ? "Hide" : "Show"; },
  logout: () => ask("Log out?", `You'll need your password to get back in as ${esc(state.me.login)}.${waitingNow().length ? " What you logged without internet hasn't been sent yet and would be lost." : ""}`, "Log out", async () => { await pushOff(); await api("logout"); signOut(); }),
  delete: () => ask("Delete your account?", "Your progress, streaks, XP, tokens, messages and challenges are erased for good.", "Delete", async () => { await pushOff(); await api("delete"); store.set("known", null); signOut(); }),
};
function signOut() { token = state = board = null; pushOn = false; tab = "today"; lastTab = ""; back = rankBack = dayBack = 0; boardFrom = ""; joining = !store.get("known"); profiles.clear(); photos.clear(); talks.clear(); rooms.clear(); cals.clear(); calAt.clear(); feed = null; closeTo = {}; for (const k of ["token", "state", "state2", "state3", "state4", "state5", "state7", "chatkey", "skipPush", "bragged", "queue", "later", "recap"]) store.set(k, null); render(); }
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (menu.contains(b)) menu.hidePopover();
  if (b.dataset.tab) { if (b.dataset.tab === tab && !slide) scrollTo({ top: 0, behavior: "smooth" }); else go(b.dataset.tab); }
  else if (b.dataset.do) { if (!sheet.open) { trail = []; here = null; } VIEWS.has(b.dataset.do) ? view(b) : doing[b.dataset.do](b); }
});

const skippedText = (names) => `${names.join(" and ")} ${names.length > 1 ? "weren't" : "wasn't"} asked. They said no or got a lot of invitations lately.`;
const forms = {
  async code(d, f) {
    const pic = $(".vaultpic", f), hint = $("[data-hint]", f); let k; pic.classList.remove("no");
    try { ({ flame: k } = await api("code", { code: d.code })); } catch (e) { void pic.offsetWidth; pic.classList.add("no"); buzz([40, 60, 40]); hint.textContent = e.message; $(".codein", f).select(); return; } // said right here, because a toast would cover the field
    hint.textContent = "That's the one!";
    await refresh(); pic.classList.add("open"); buzz([30, 60, 30, 60, 120]); await new Promise((r) => setTimeout(r, calm.matches ? 0 : 1100));
    if (f.isConnected) gotNew([{ kind: "flame", k }], true);
  },
  async join(d) {
    const k = await passKeys(d.login, d.password), { mine, vault } = await newChatKey(k.lock);
    const { token: t } = await api("join", { name: d.name, nick: d.nick, login: d.login, key: k.key, pub: mine.pub, vault, invite: invite ?? "", tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
    keepKey(mine); keep(t); await enter();
  },
  async login(d) {
    const k = await passKeys(d.login, d.password), { token: t, pub, vault } = await api("login", { login: d.login, key: k.key });
    keep(t); await setUpChat(k, pub, vault).catch(() => {}); await enter(); // if the key can't be set up now, chats ask for the password later
  },
  async unlock(d) {
    const k = await passKeys(d.login, d.password), then = afterUnlock, { pub, vault } = await api("chat/keys", { key: k.key });
    await setUpChat(k, pub, vault); await refresh(); sheet.close(); toast("Private chats are on"); then?.();
  },
  async account(d) {
    const k = await passKeys(d.login, d.password), mine = chatKey(), next = mine ? { mine, vault: await lockAgain(mine, k.lock) } : await newChatKey(k.lock);
    keep((await api("account", { key: k.key, pub: next.mine.pub, vault: next.vault })).token); keepKey(next.mine);
    if (pushOn) await subscribe().catch(() => { pushOn = false; });
    sheet.close(); toast("Password changed");
  },
  async shared(d, f) {
    const asked = chosen(f), { skipped } = await api("challenge", { shared: true, title: d.title, target: number(d.target), unit: d.unit === "custom" ? d.ownUnit : d.unit, length: goalLength(f), stake: d.stake, icon: d.icon, color: d.color, invite: asked });
    saved(); toast(skipped?.length ? skippedText(skipped) : asked.length ? "Shared goal added. Invitations sent." : "Shared goal added"); refreshBoard().catch(() => {}); if (tab !== "today") go("today");
  },
  async "shared-edit"(d, f) {
    const now = findC(d.id), { applied } = await api("challenge/edit", { id: d.id, title: d.title, target: original(now, number(d.target), [[now.base, (now.was ?? now).base]]), length: goalLength(f), stake: d.stake, icon: d.icon, color: d.color });
    await refresh(); if (applied) { settled(); toast("Saved"); } else { saved(); toast("Sent. The others can say yes or no now."); }
  },
  async challenge(d, f) {
    const asked = chosen(f), body = collect(f);
    const { skipped } = await api("challenge", { ...body, invite: asked, from: d.from }); saved(); toast(skipped?.length ? skippedText(skipped) : asked.length ? `Challenge added. ${asked.length === 1 ? "Invitation" : "Invitations"} sent.` : "Challenge added"); refreshBoard().catch(() => {});
    if (tab !== "today") go("today");
  },
  async resume(d, f) { await api("challenge/resume", { id: d.id, length: collect(f).length }); await refresh(); refreshBoard().catch(() => {}); sheet.close(); toast("It's back on"); go("today"); },
  async ask(d, f) { const invite = chosen(f); if (!invite.length) throw new Error("Pick at least one friend."); const { skipped } = await api("challenge/invite", { id: d.id, invite }); sheet.close(); toast(skipped?.length ? skippedText(skipped) : invite.length === 1 ? "Invitation sent" : "Invitations sent"); },
  async edit(d, f) {
    const body = collect(f), now = findC(d.id), units = state.me.units, sent = { ...body, id: d.id, bonus: theirList(body.bonus, bonusList(now), units), customs: theirList(body.customs, ownPool(now), units) };
    if (!now.random) { const was = now.was ?? now, soon = changesFrom(now, state.today); sent.target = original(now, body.target, [[goalOn(asRule(now), soon, true), goalOn(asRule(was), soon, true)]]); for (const k of ["step", "cap"]) sent[k] = original(now, body[k], [[now[k], was[k]]]); }
    const { applied } = await api("challenge/edit", sent); await refresh();
    const c = findC(d.id), all = dials();
    if (applied && all[d.id]?.color && f.dataset.shade !== body.color) { delete all[d.id].color; store.set("dials", JSON.stringify(all)); lastHtml = ""; render(); sheet.dataset.color = tint(c); } // a new color wins over this phone's own
    if (applied) { f.dataset.shade = body.color; settled(); toast("Saved"); } else { saved(); toast("Sent. The others can say yes or no now."); }
  },
  async pause(d) { const { on } = await api("break/ask", { id: d.id, who: d.who, days: Number(d.days), from: d.from ?? "today" }); await refresh(); sheet.close(); buzz(30); toast(!on && d.who === "me" ? "Asked. You keep going until they say yes." : d.who === "me" ? (d.from === "today" ? "Enjoy your break. Your streak is safe." : "Your break is set") : on && d.from !== "today" ? "The break is set" : on ? "The break is on. Your streak is safe." : "Asked. It starts once enough people agree."); },
  async bet(d, f) { await api("bet", { id: d.id, who: chosen(f), stake: Number(d.stake ?? 0), until: lateTime(d.until) }); buzz(30); await refresh(); sheet.close(); toast("Bet started"); },
  async brag(d) {
    const who = person(Number(d.id)), mine = chatKey();
    if (!who.pub) throw new Error(`${who.name} hasn't turned on private chats yet, so there's nowhere to brag.`);
    if (!mine) { unlockSheet(() => bragSheet(findC(d.challenge), who.id)); return; }
    await api("brag", { id: d.id, challenge: d.challenge, pub: who.pub, text: await seal(mine, who.pub, d.text.trim()) }); store.set("bragged", JSON.stringify({ day: state.today, ids: [...bragged(), `${d.challenge}:${d.id}`] })); render(); buzz(40); sheet.close(); toast("Bragged");
  },
  async friend(d) { const { name, friends } = await api("friend", d); sheet.close(); await refresh(); refreshBoard().catch(() => {}); toast(friends ? `You and ${name} are connected` : `Request sent to ${name}`); },
};
document.addEventListener("submit", (e) => {
  const f = e.target;
  if (!f.dataset.form) return;
  e.preventDefault();
  attempt(e.submitter, () => forms[f.dataset.form](Object.fromEntries(new FormData(f)), f));
});
// A field with a mistake can sit in a closed fold. Open it, so the message has somewhere to show.
document.addEventListener("invalid", (e) => { for (let d = e.target.closest("details"); d; d = d.parentElement.closest("details")) d.open = true; }, true);
document.addEventListener("change", (e) => {
  const pick = e.target.dataset.change;
  if (pick === "only") { only = Number(e.target.value); render(); } else if (pick === "rival") { rival = Number(e.target.value); render(); }
  const f = e.target.closest("[data-auto]");
  if (!f || !f.reportValidity()) return;
  const d = Object.fromEntries(["remindAt", "streakAt", "units"].filter((k) => f.elements[k]).map((k) => [k, f.elements[k].value])); if (f.elements.clock) d.clock = Number(f.elements.clock.value);
  for (const s of $$("[role=switch]", f)) d[s.name] = s.checked;
  attempt(null, async () => { const moved = d.units !== undefined && d.units !== state.me.units; await api("settings", d); if (moved) { state.me.units = d.units; profiles.clear(); await refresh(); refreshBoard().catch(() => {}); if (tab === "profile") loadProfile(state.me.id).then(render).catch(() => {}); } const redo = d.clock !== undefined && d.clock !== state.me.clock && f.elements.remindAt; Object.assign(state.me, d); render(); if (redo && f.isConnected) { const top = sheet.scrollTop; settings(); sheet.scrollTop = top; } toast("Saved"); });
});

// ---- Starting up ----
function visit(url) { const q = new URL(url, location.origin).searchParams, id = Number(q.get("chat")); if (TABS.includes(q.get("tab"))) go(q.get("tab")); if (id && state && isFriend(id)) view({ dataset: { do: "chat", id: String(id) } }); const r = state && findC(q.get("room")); if (r) view({ dataset: { do: "room", id: String(r.id) } }); if (q.has("bell") && state) view({ dataset: { do: "bell" } }); if (q.get("join")) { store.set("join", q.get("join")); openLink(); } }
async function enter() {
  try { await refresh(); checking = false; } catch (e) {
    if (checking) { checking = false; render(); return; }
    if (e.status === 401) { signOut(); toast("You've been logged out. Log in again."); return; }
    if (e.offline) newDay(); else toast(e.message);
    render();
  }
  if (!state) return;
  navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear the login
  refreshBoard().catch(() => {});
  if (tab === "profile" || !seen().gear) loadProfile(state.me.id).then(render).catch(() => {});
  if (state.friends.length) api("close").then(({ close }) => { closeTo = close; render(); }).catch(() => {});
  if (state.me.toured === false && !sheet.open) { const next = await new Promise(tour); if (next && !invite && !store.get("join")) return tourEnd(next); }
  if (openRoom || openBell) { visit(openRoom ? `/?room=${openRoom}` : "/?bell"); openRoom = 0; openBell = false; }
  if (openChat) { visit(`/?chat=${openChat}`); openChat = 0; }
  if (invite) { const code = invite; invite = null; if (code !== state.me.code) codeSheet("Send a friend request?", "Once they accept, you'll see each other's challenges and progress.", "Friend's code", "friend", code); }
  if (store.get("join")) await openLink();
  if (canPush() && Notification.permission === "granted") {
    const reg = await navigator.serviceWorker.ready;
    if (await reg.pushManager.getSubscription()) { await subscribe().catch(() => {}); render(); }
  }
}
// Holding a button that only has a picture shows its name, and letting go then doesn't press it. With a mouse, resting on it is enough.
const holdTip = Object.assign(document.createElement("div"), { id: "holdtip", popover: "manual" }); let holding = null;
const nameless = (e) => { const b = e.target.closest?.("button[aria-label]"); return b && !b.matches(".handle, [data-tap], [data-go], .wheel") && !/[\p{L}]/u.test(b.textContent) ? b : null; };
function showTip(b) {
  (b.closest("dialog") ?? document.body).append(holdTip); holdTip.textContent = b.getAttribute("aria-label"); holdTip.showPopover?.();
  const r = b.getBoundingClientRect(), w = holdTip.offsetWidth, h = holdTip.offsetHeight;
  holdTip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`; holdTip.style.top = `${r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8}px`;
}
function endHold() { clearTimeout(holding?.timer); holding = null; if (holdTip.isConnected) { holdTip.hidePopover?.(); holdTip.remove(); } }
document.addEventListener("pointerdown", (e) => { endHold(); const b = nameless(e); if (b) { const h = holding = { b, x: e.clientX, y: e.clientY }; h.timer = setTimeout(() => { h.shown = true; buzz(12); showTip(b); }, 420); } }, true);
document.addEventListener("pointermove", (e) => { if (holding && !holding.shown && Math.hypot(e.clientX - holding.x, e.clientY - holding.y) > 10) endHold(); }, true);
document.addEventListener("pointerup", () => { if (holding?.shown) { const b = holding.b, no = (c) => { if (b.contains(c.target)) { c.preventDefault(); c.stopPropagation(); } }; addEventListener("click", no, true); setTimeout(() => removeEventListener("click", no, true), 60); } endHold(); }, true);
for (const k of ["pointercancel", "scroll"]) document.addEventListener(k, endHold, true);
document.addEventListener("contextmenu", (e) => { if (holding || nameless(e)) e.preventDefault(); });
document.addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse" || e.buttons) return; const b = nameless(e); if (holding?.b === b && b) return; endHold(); if (b) holding = { b, x: e.clientX, y: e.clientY, over: true, timer: setTimeout(showTip, 600, b) }; }, true);
// An app left open keeps running old code, so look for a new version now and then and reload when nothing is in use.
const versionOf = () => Promise.all(["/app.js", "/art.js", "/flames.js", "/people.js", "/presets.js", "/recap.js", "/timers.js", "/rules.js", "/units.js", "/secret.js", "/theme.js", "/style.css"].map((f) => fetch(f, { method: "HEAD", cache: "no-store" }).then((r) => (r.ok && r.headers.get("ETag")) || Promise.reject()))).then(String).catch(() => null);
let running = null, looked = Date.now(), newer = false;
setTimeout(() => versionOf().then((v) => { running ??= v; }), 4000); // after the app itself has loaded
async function lookForUpdate() {
  if (!newer && Date.now() - looked > 300000) {
    looked = Date.now();
    const v = await versionOf();
    if (!running) running = v; else if (v && v !== running) newer = true;
  }
  const typing = document.activeElement?.matches("input, textarea, select") || $$(".welcome input", app).some((x) => x.value);
  if (!newer || document.hidden || sheet.open || isFull() || menu.matches(":popover-open") || drag || slide || typing) return;
  location.reload();
}
// A reload, by hand or for a new version, comes back to the same screen and the same place on it. Opening the app fresh starts on Today.
addEventListener("pagehide", () => { try { sessionStorage.setItem("at", JSON.stringify({ tab, y: Math.round(scrollY) })); } catch { /* opens on Today instead */ } });
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; if (state) render(); });
addEventListener("appinstalled", () => { installPrompt = null; if (state) render(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && token) refresh().catch((e) => { if (e.offline && state) { newDay(); render(); } }); lookForUpdate(); });
setInterval(() => {
  lookForUpdate();
  if (!token || !state || document.hidden || sheet.open || isFull()) return;
  refresh().catch((e) => { if (e.offline) { newDay(); render(); } });
  if (tab === "ranks") refreshBoard().catch(() => {});
}, 20000);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
  navigator.serviceWorker.addEventListener("message", (e) => { if (e.data?.open) visit(e.data.open); });
}
if (token) try { state = JSON.parse(store.get("state7")); } catch { /* start fresh */ }
try { const at = JSON.parse(sessionStorage.getItem("at")); if (token && Object.hasOwn(screens, at?.tab)) { tab = at.tab; keepAt = at.y; history.scrollRestoration = "manual"; } } catch { /* start on Today */ }
render();
if (keepAt !== null && state) loadTab();
for (const k of ["pointerdown", "wheel", "keydown", "touchstart"]) addEventListener(k, () => { keepAt = null; }, { capture: true, passive: true });
enter();
