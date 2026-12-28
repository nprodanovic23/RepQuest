import { UNITS, ICONS, COLORS, EARN, SHOP, FLAMES, ACHIEVEMENTS, addDays, monday, isRest, goalOn, dareGoal, tier } from "./rules.js";
import { logo, icon, coin, flame, gauge, monster, AVATARS, emblem, confetti } from "./art.js";

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const app = $("#app"), sheet = $("#sheet"), menu = $("#menu");
let token = store.get("token"), state = null, tab = "today", installPrompt = null, pushOn = false;
let board = null, period = "week", only = 0, rival = 0, pickedDay = null; // Ranks tab
const profiles = new Map(), photos = new Map(); // fetched once, then kept
const start = new URLSearchParams(location.search);
let invite = start.get("add"), openChat = Number(start.get("chat")) || 0;
if (location.search) history.replaceState(null, "", "/");
const buzz = (p) => navigator.vibrate?.(p);

// ---- Talking to the server ----
async function api(name, body = {}) {
  let res;
  try {
    res = await fetch(`/api/${name}`, {
      method: "POST", body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", "X-Timezone": Intl.DateTimeFormat().resolvedOptions().timeZone, ...(token && { Authorization: `Bearer ${token}` }) },
    });
  } catch { throw new Error("No connection. Check your internet and try again."); }
  const data = await res.json().catch(() => ({ error: "The server didn't answer properly. Try again in a minute." }));
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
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
async function refresh() {
  await arranging; // otherwise an old order could come back while a new one is being saved
  const fresh = await api("state");
  if (fresh.token) { keep(fresh.token); delete fresh.token; } // this phone had lost its login and the cookie brought it back
  state = fresh;
  store.set("state4", JSON.stringify(state));
  render();
}
async function refreshBoard() { board = await api("board"); if (tab === "ranks" || tab === "profile") render(); }
async function loadProfile(id) { const p = await api("profile", { id }); profiles.set(id, p); return p; }

// ---- Small pieces ----
const show = (n) => Number(n).toLocaleString("en", { maximumFractionDigits: 2 });
const many = (n, word) => `${show(n)} ${word}${n === 1 ? "" : "s"}`;
const person = (id) => (id === state.me.id ? state.me : state.friends.find((f) => f.id === id));
const nameOf = (id) => (id === state.me.id ? "You" : person(id)?.name ?? "A friend");
const mineIn = (c) => c.people.find((p) => p.id === state.me.id);
const othersIn = (c) => c.people.filter((p) => p.id !== state.me.id);
const findC = (id) => [...state.challenges, ...state.upcoming].find((c) => c.id === Number(id));
function avatar(p, cls = "", flair = true) {
  const pic = p.avatar?.[0] === "p" && photos.get(`${p.id}:${p.avatar}`);
  const face = pic ? `<img src="${esc(pic)}" alt="">` : monster(p.avatar?.[0] === "a" ? Number(p.avatar.slice(1)) : p.id - 1);
  if (p.avatar?.[0] === "p" && pic === undefined) fetchPhoto(p.id, p.avatar);
  return `<span class="av ${cls} ${flair && p.shame?.length ? "shame" : flair && p.crown?.length ? "crown" : ""}"><span>${face}</span></span>`;
}
function fetchPhoto(id, version) {
  const key = `${id}:${version}`;
  photos.set(key, "");
  api("photo", { id }).then(({ data }) => { photos.set(key, data); render(); }).catch(() => photos.delete(key));
}
const segment = (what, now, options) => `<div class="seg" role="group">${options.map(([v, t]) => `<button type="button" data-do="${what}" data-v="${v}" data-key="${what}-${v}" aria-pressed="${v === now}">${t}</button>`).join("")}</div>`;
const header = (title, line, extra = "") => `<header class="top"><div class="inner"><div class="row"><div class="grow"><h1>${title}</h1><p>${line}</p></div>${extra}
  <button class="menu-btn" data-do="menu" data-key="menu" aria-label="Menu">${icon.dots}</button></div></div></header>`;
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayName = (d) => weekdays[new Date(d + "T00:00:00Z").getUTCDay()];

// ---- Screens ----
let checking = !token; // no login stored here, so ask the server if it still knows this phone
let lastHtml = "", lastTab = "", levels = {};
function render() {
  if (drag) return; // never redraw under someone's finger. Dropping the card draws again
  if (!token && !checking) { lastHtml = ""; return welcome(); }
  if (!state) { app.innerHTML = `<div class="splash">${logo(88)}<p role="status">Loading…</p></div>`; return; }
  const dots = { friends: [state.friends.reduce((n, f) => n + f.unread, 0), "unread"], today: [state.invites.length + state.dares.length, "waiting for you"] };
  const html = `${screens[tab]()}<nav aria-label="Main"><div>${[["today", "Today"], ["ranks", "Ranks"], ["friends", "Friends"], ["profile", "Profile"]]
    .map(([k, t]) => `<button data-tab="${k}" data-key="tab-${k}" ${k === tab ? `aria-current="page"` : ""}>${icon[k]}${t}${dots[k]?.[0] ? `<span class="dot" aria-label="${dots[k].join(" ")}">${dots[k][0]}</span>` : ""}</button>`).join("")}</div></nav>`;
  if (html === lastHtml) return; // nothing changed, so leave the animations alone
  lastHtml = html;
  const at = scrollY, focused = document.activeElement?.dataset?.key, moved = lastTab !== tab;
  app.innerHTML = html;
  if (moved) { levels = {}; const m = $("main", app); m.classList.add("enter"); setTimeout(() => m.classList.remove("enter"), 1100); }
  lastTab = tab;
  scrollTo(0, moved ? 0 : at);
  if (focused) $(`[data-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  // Gauges fill from where they were to where they are now.
  const fills = $$("[data-gauge]", app);
  for (const g of fills) g.style.strokeDasharray = `${levels[g.dataset.gauge] ?? 0} 200`;
  if (fills.length) fills[0].getBoundingClientRect();
  for (const g of fills) { const p = Number(g.dataset.pct); g.style.strokeDasharray = `${p} 200`; g.style.opacity = p ? 1 : 0; levels[g.dataset.gauge] = p; }
}

let joining = !store.get("known"); // a phone that has logged in before starts on Log in
const secret = (label, auto, hint = "") => `<label class="field">${label}<span class="secret"><input name="password" type="password" minlength="8" maxlength="100" required autocomplete="${auto}" autocapitalize="none" spellcheck="false"><button type="button" data-do="peek">Show</button></span>${hint ? `<small>${hint}</small>` : ""}</label>`;
const loginField = (auto, hint = "") => `<label class="field">Username<input name="login" minlength="3" maxlength="20" pattern="\\s*[A-Za-z0-9_.]{3,20}\\s*" title="3 to 20 letters, numbers, dots or underscores" required autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false">${hint ? `<small>${hint}</small>` : ""}</label>`;
function welcome() {
  app.innerHTML = `<div class="welcome"><form class="inner" data-form="${joining ? "join" : "login"}">
    ${logo(76)}<div><h1>RepQuest</h1><p>${invite ? `A friend invited you. ${joining ? "Sign up" : "Log in"} and you'll be connected.` : "Daily workout challenges with your friends."}</p></div>
    ${segment("auth", joining ? "join" : "login", [["join", "Sign up"], ["login", "Log in"]])}
    ${joining ? `<label class="field">Your name<input name="name" maxlength="24" required autocomplete="given-name"></label>` : ""}
    ${loginField("username", joining ? "You log in with this. Friends see your name, not your username." : "")}
    ${secret("Password", joining ? "new-password" : "current-password", joining ? "At least 8 characters." : "")}
    <button class="main wide">${joining ? "Create account" : "Log in"}</button></form></div>`;
}
// Slow on purpose, so a stolen database can't be used to guess passwords quickly.
async function toKey(login, password) {
  const enc = new TextEncoder(), base = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: enc.encode(`repquest:${login.trim().toLowerCase()}`) }, base, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function keep(t) { token = t; store.set("token", t); store.set("known", "1"); }
function account() {
  const login = state.me.login;
  openSheet(`<form data-form="account">${heading("Change password")}<p class="soft">You're logged in as <b>${esc(login)}</b>. Your other phones will be logged out.</p>
    <input type="text" name="login" value="${esc(login)}" autocomplete="username" readonly hidden>
    ${secret("New password", "new-password", "At least 8 characters. There's no reset email, so save it in your phone's password manager.")}
    <div class="pair">${cancel}<button class="main">Save</button></div></form>`);
}
const datePart = (day, part) => new Date(day + "T12:00:00Z").toLocaleDateString("en", { ...part, timeZone: "UTC" });
const LOG = { reps: "Log reps", min: "Log time", sec: "Log time", km: "Log distance", steps: "Log steps", rounds: "Log rounds" };

const screens = {
  today() {
    const list = arranged(), open = list.filter((c) => !c.rest && !mineIn(c).skip), left = open.filter((c) => !mineIn(c).done).length;
    const line = !list.length ? "Nothing set for today" : !open.length ? "Rest day. You've earned it." : left ? `${left} of ${open.length} left` : "All done today";
    return `${header(datePart(state.today, { weekday: "long" }), `${datePart(state.today, { day: "numeric", month: "long" })} · ${line}`, `<div class="bigflame" role="img" aria-label="${state.me.streak}-day streak overall">${flame(state.me.streak, "orange", 46)}<span class="num">${state.me.streak}</span></div>`)}<main>
      <button class="${list.length ? "plain" : "main"} wide newone" data-do="new" data-key="new">${icon.plus}New challenge</button>
      ${setupCard()}${state.invites.map(inviteCard).join("")}${state.dares.map(dareCard).join("")}${list.length ? `<div class="quests">${list.map(quest).join("")}</div>` : ""}
      ${list.length ? "" : `<div class="card quest"><h2>Set the first challenge</h2><p class="soft">Pick a goal and choose which friends to ask.</p></div>`}
      ${state.upcoming.length ? `<div class="card"><h2>Tomorrow</h2>${state.upcoming.map((c) => `<div class="row"><p class="grow">${c.icon} ${esc(c.title)}, ${show(c.target)} ${c.unit}</p>
        <button class="icon" data-do="details" data-id="${c.id}" aria-label="Details of ${esc(c.title)}">${icon.dots}</button></div>`).join("")}</div>` : ""}</main>`;
  },

  ranks() {
    const top = header("Ranks", `Week of ${new Date(monday(state.today) + "T12:00:00Z").toLocaleDateString("en", { day: "numeric", month: "long", timeZone: "UTC" })}`);
    if (!board) return `${top}<main><div class="card"><p class="soft">Loading…</p></div></main>`;
    const listed = board.challenges.filter((c) => !c.removed || c.id === only);
    const ids = [state.me.id, ...state.friends.map((f) => f.id)], rows = ids.map((id) => ({ id, ...score(id, period) })).sort((a, b) => b.points - a.points || b.finishes - a.finishes);
    const label = { day: "today", week: "this week", all: "all time" }[period];
    let place = 0;
    return `${top}<main><div class="card">${segment("period", period, [["day", "Daily"], ["week", "Weekly"], ["all", "All time"]])}
      <label class="field"><span class="small soft">Challenge</span><select data-change="only" data-key="only"><option value="0">All challenges</option>${listed.map((c) => `<option value="${c.id}" ${c.id === only ? "selected" : ""}>${c.icon} ${esc(c.title)}</option>`).join("")}</select></label>
      <div>${rows.map((r, i) => {
        if (!i || r.points !== rows[i - 1].points) place = i + 1;
        const p = person(r.id), t = tier(allTime(r.id));
        return `<button class="rank ${place === 1 && r.points ? "top" : ""} ${r.id === state.me.id ? "mine" : ""}" data-do="${r.id === state.me.id ? "me-tab" : "person"}" data-id="${r.id}" data-key="rank-${r.id}">
          <span class="num place">${place}</span>${avatar(p)}<span><span class="nm">${esc(nameOf(r.id))}</span><span class="tagline soft">${emblem(t.i)} ${t.name} ${coin} ${purse(r.id)}</span></span>
          <span class="pts"><span class="num">${show(r.points)}</span><br><span class="small soft">points</span></span></button>`;
      }).join("")}</div>
      <p class="small soft">Points ${label}. A full goal is 100, and going over adds up to 50 more.</p></div>
      ${weekStats()}</main>`;
  },

  friends() {
    const n = state.friends.length;
    return `${header("Friends", n ? many(n, "friend") : "Invite someone to get started")}<main>
      <div class="card"><div class="row"><h2 class="grow">Add a friend</h2><p class="mycode"><span class="soft small">Your code</span><b class="num">${state.me.code}</b></p></div>
      <div class="pair"><button class="plain" data-do="add-friend">Enter a code</button><button class="main" data-do="invite">Send invite</button></div></div>
      ${[...state.friends].sort((a, b) => b.unread - a.unread || b.streak - a.streak).map(friendCard).join("")}</main>`;
  },

  profile() {
    return `${header("Profile", many(state.me.streak, "day") + " in a row", `<button class="menu-btn" data-do="edit-me" data-key="edit-me" aria-label="Edit profile">${icon.edit}</button>`)}<main>${profileView(state.me)}</main>`;
  },
};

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
  store.set("state4", JSON.stringify(state)); render();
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
const accent = (c) => `data-color="${c.color || "green"}"`;
function goalLine(c) {
  const parts = [c.daily ? "Every day" : "One day only"];
  if (c.step) parts[0] = `+${show(c.step)} every ${c.rest_every || c.rest_days ? "workout " : ""}day`;
  if (c.ends) { const total = days(c.day, c.ends) + 1; parts.push(`day ${Math.min(total, days(c.day, state.today) + 1)} of ${total}`); }
  parts.push(c.owner === state.me.id ? "set by you" : `set by ${esc(nameOf(c.owner))}`);
  return parts.join(" · ");
}
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
function quest(c) {
  const me = mineIn(c), others = othersIn(c), over = me.amount - me.goal;
  const top = `<div class="head"><span class="tools left">${state.challenges.length > 1 ? `<button type="button" class="icon handle" data-key="move-${c.id}" aria-label="Move ${esc(c.title)}. Drag, or use the arrow keys">${icon.grip}</button>` : ""}<button class="chip" data-do="shop" data-id="${c.id}" data-key="shop-${c.id}" aria-label="${me.tokens} tokens. Open the shop" ${c.daily ? "" : `style="visibility:hidden"`}>${coin}${me.tokens}</button></span>
    <span class="emoji" aria-hidden="true">${c.icon || "💪"}</span><span class="tools">${pinButton(c)}<button class="icon" data-do="details" data-id="${c.id}" data-key="det-${c.id}" aria-label="Details of ${esc(c.title)}">${icon.dots}</button></span></div>
    <h2>${esc(c.title)}</h2><p class="soft small" style="margin-top:4px">${goalLine(c)}</p>`;
  const fire = c.daily ? `${flame(me.streak, me.flame, 44)}<span class="num">${me.streak}</span>` : "";
  let body;
  if (me.rest || (me.skip && !me.amount)) {
    const next = [1, 2, 3, 4, 5, 6, 7].map((n) => addDays(state.today, n)).find((d) => !isRest(asRule(c), d));
    body = `<div class="restface">${icon.moon}<p class="num" style="font-size:2rem">${me.rest ? "Rest day" : "Day skipped"}</p><p class="soft">Your streak is safe.${next && (!c.ends || next <= c.ends) ? ` Next up: ${show(goalOn(asRule(c), next))} ${c.unit} on ${dayName(next)}.` : ""}</p><div class="tiny">${fire}</div></div>
      ${me.rest ? "" : `<button class="plain wide" data-do="log" data-id="${c.id}" data-key="log-${c.id}">Log some anyway</button>`}`;
  } else {
    body = `<div class="dialface" role="img" aria-label="${show(me.amount)} of ${show(me.goal)} ${c.unit}. ${me.streak}-day streak">${gauge(c.id, Math.min(100, (me.amount / me.goal) * 100))}
      <div class="mid"><span class="num" style="${show(me.amount).length > 5 ? "font-size:3rem" : ""}">${show(me.amount)}</span><span class="${me.done ? "donebadge" : "soft"}">${me.done ? `${icon.check}${over > 0 ? `${show(over)} over goal` : "Goal reached"}` : `of ${show(me.goal)} ${c.unit}`}</span></div>
      <div class="foot">${fire}</div></div>
      ${me.dared || me.double ? `<p>${me.dared ? `<span class="chip">😈 Dare on</span> ` : ""}${me.double ? `<span class="chip">⚡ Double points</span>` : ""}</p>` : ""}
      <div class="act ${me.done ? "one" : ""}"><button class="${me.done ? "plain" : "main"}" data-do="log" data-id="${c.id}" data-key="log-${c.id}">${me.done ? "Change or add more" : LOG[c.unit]}</button>
      ${me.done ? "" : `<button class="plain" data-do="finish" data-id="${c.id}" data-key="fin-${c.id}">All done</button>`}</div>`;
  }
  const rescue = me.rescue ? `<div class="note"><p><b>Your ${me.rescue}-day flame went out yesterday.</b> ${me.tokens >= SHOP.rescue.cost ? "You can still bring it back today." : `A rescue costs ${SHOP.rescue.cost} tokens and you have ${me.tokens}.`}</p>
    ${me.tokens >= SHOP.rescue.cost ? `<button class="main wide" data-do="buy" data-kind="rescue" data-id="${c.id}">Rescue it for ${SHOP.rescue.cost} tokens</button>` : ""}</div>` : "";
  const rivals = others.length ? `<div class="rivals">${[...others].sort((a, b) => b.amount / b.goal - a.amount / a.goal).map((p) => {
    const who = person(p.id), off = p.rest || (p.skip && !p.amount);
    return `<div class="rival">${avatar(who, "small")}<div class="grow"><div class="who"><span>${esc(who.name)}</span><span>${off ? "Resting" : p.done ? `${show(p.amount)} ✓` : `${show(p.amount)} / ${show(p.goal)}`}</span></div>
      <div class="bar"><i style="width:${Math.min(100, (p.amount / p.goal) * 100)}%"></i></div></div>
      ${me.done && !p.done && !off ? `<button class="plain" data-do="brag" data-id="${c.id}" data-who="${p.id}" data-key="brag-${c.id}-${p.id}">Brag</button>` : c.daily ? `<span class="tiny" role="img" aria-label="${p.streak}-day streak">${flame(p.streak, p.flame, 26)}${p.streak}</span>` : ""}</div>`;
  }).join("")}</div>` : "";
  return `<article class="card quest" data-card="${c.id}" ${accent(c)}>${top}${body}${rescue}${c.h2h && others.length ? tug(c) : ""}${rivals}${c.asked.length ? `<p class="soft small">Waiting for ${listNames(c.asked)} to answer</p>` : ""}</article>`;
}
// The rules file reads start values, so hand it the challenge the way the server stores it.
const asRule = (c) => ({ ...c, target: c.base });
function tug(c) {
  const me = mineIn(c), foe = [...othersIn(c)].sort((a, b) => b.week - a.week)[0], left = 7 - days(monday(state.today), state.today);
  const gap = Math.round((me.week - foe.week) * 100) / 100, name = esc(nameOf(foe.id));
  return `<div class="tug"><div class="who"><span>You ${show(me.week)}</span><span>${show(foe.week)} ${name}</span></div>
    <div class="rope" aria-hidden="true"><i style="flex-grow:${me.week || 0.001}"></i><i style="flex-grow:${foe.week || 0.001}"></i></div>
    <p class="small soft">${gap > 0 ? `You lead the week by ${show(gap)}` : gap < 0 ? `${name} leads the week by ${show(-gap)}` : "Dead even this week"}. ${left === 1 ? "Last day." : `${left} days to go.`}</p></div>`;
}
function inviteCard(c) {
  const from = c.day > state.today ? c.day : state.today;
  return `<div class="card quest" ${accent(c)}><span class="emoji" aria-hidden="true">${c.icon || "💪"}</span><p class="soft">${esc(nameOf(c.owner))} wants you in</p><h2>${esc(c.title)}</h2>
    <p>${show(c.target)} ${c.unit}${c.daily ? " a day" : ""}${c.step ? `, going up by ${show(c.step)}` : ""}${c.day > state.today ? ", starting tomorrow" : c.daily ? "" : ", today only"}.${c.h2h ? " Weekly head-to-head, with a shame badge for last place." : ""}</p>
    ${c.stake ? `<p class="soft"><b>At stake:</b> ${esc(c.stake)}</p>` : ""}
    ${c.daily && (c.step || c.rest_every || c.rest_days) ? `<div class="plan">${planCells(asRule(c), from, c.ends ? Math.min(7, days(from, c.ends) + 1) : 7)}</div>` : ""}
    <div class="pair"><button class="plain" data-do="invite-no" data-id="${c.id}" data-key="no-${c.id}">No thanks</button><button class="main" data-do="invite-yes" data-id="${c.id}" data-key="yes-${c.id}">I'm in</button></div></div>`;
}
const listNames = (ids) => { const n = ids.map((id) => esc(nameOf(id))); return n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`; };
function dareCard(d) {
  const c = findC(d.challenge), me = mineIn(c);
  return `<div class="card quest" ${accent(c)}><span class="emoji">😈</span><h2>${esc(nameOf(d.from))} dares you</h2><p>Do ${show(dareGoal(me.goal))} ${c.unit} of ${esc(c.title)} today instead of ${show(me.goal)}. Beat it for ${EARN.dare} tokens.</p>
    <div class="pair"><button class="plain" data-do="dare-no" data-id="${d.id}">Back out</button><button class="main" data-do="dare-yes" data-id="${d.id}">Accept</button></div></div>`;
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
const isIphone = () => /iPhone|iPad/.test(navigator.userAgent);

// ---- Ranks ----
const counts = (r) => !only || r.challenge === only;
const allTime = (id) => (board ? board.totals.filter((t) => t.user === id).reduce((n, t) => n + t.points, 0) : 0);
const purse = (id) => board.tokens.filter((t) => t.user === id && counts(t)).reduce((n, t) => n + t.n, 0);
const sumUp = (rows) => ({ points: rows.reduce((n, r) => n + r.points, 0), finishes: rows.reduce((n, r) => n + (r.finishes ?? r.done), 0) });
function score(id, span) {
  const now = board.today[id] ?? state.today;
  if (span === "all") return sumUp(board.totals.filter((r) => r.user === id && counts(r)));
  const from = span === "day" ? now : span === "last" ? addDays(monday(now), -7) : monday(now), to = span === "last" ? addDays(from, 6) : now;
  return sumUp(board.days.filter((r) => r.user === id && counts(r) && r.day >= from && r.day <= to));
}
function weekStats() {
  const them = state.friends.find((f) => f.id === rival) ?? state.friends[0], first = monday(state.today);
  const list = Array.from({ length: 7 }, (_, i) => addDays(first, i));
  const on = (id, d) => board.days.filter((r) => r.user === id && r.day === d && counts(r)).reduce((n, r) => n + r.points, 0);
  const data = list.map((d) => ({ d, me: on(state.me.id, d), them: them ? on(them.id, d) : 0 })), max = Math.max(100, ...data.map((x) => Math.max(x.me, x.them)));
  const pick = data.find((x) => x.d === pickedDay) ?? data.find((x) => x.d === state.today);
  const tile = (n, t) => `<div class="tile"><span class="num" style="color:var(--ink)">${n}</span><span>${t}</span></div>`;
  const now = score(state.me.id, "week"), before = score(state.me.id, "last");
  return `<div class="card"><h2>Your week</h2><div class="tiles">${tile(show(now.points), "points")}${tile(show(before.points), "points last week")}${tile(now.finishes, "goals finished")}</div>
    ${state.friends.length > 1 ? `<label class="field"><span class="small soft">Compare with</span><select data-change="rival" data-key="rival">${state.friends.map((f) => `<option value="${f.id}" ${f.id === them.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></label>` : ""}
    <div class="legend"><span><i class="a"></i>You <b class="num">${show(pick.me)}</b></span>${them ? `<span><i></i>${esc(them.name)} <b class="num">${show(pick.them)}</b></span>` : ""}<span class="soft">points on ${dayName(pick.d)}</span></div>
    <div class="chart">${data.map((x) => `<button data-do="pick-day" data-v="${x.d}" data-key="pick-${x.d}" aria-pressed="${x === pick}" aria-label="${dayName(x.d)}: you ${x.me}${them ? `, ${esc(them.name)} ${x.them}` : ""} points">
      <i class="a" style="height:${(x.me / max) * 94}%"></i>${them ? `<i style="height:${(x.them / max) * 94}%"></i>` : ""}</button>`).join("")}</div>
    <div class="days" aria-hidden="true">${list.map((d) => `<span>${dayName(d)}</span>`).join("")}</div>
    <details><summary>Show as a table</summary><table><tr><th>Day</th><th>You</th>${them ? `<th>${esc(them.name)}</th>` : ""}</tr>${data.map((x) => `<tr><th>${dayName(x.d)}</th><td>${show(x.me)}</td>${them ? `<td>${show(x.them)}</td>` : ""}</tr>`).join("")}</table></details></div>`;
}

// ---- Friends ----
function weekRow(p) {
  return `<div class="week" role="img" aria-label="Active ${p.week.filter(Boolean).length} of the last 7 days">${p.week.map((hit, i) => `<span><i class="${hit ? "hit" : ""}"></i>${i === 6 ? "Today" : dayName(addDays(state.today, i - 6))}</span>`).join("")}</div>`;
}
function friendCard(f) {
  const shared = state.challenges.map((c) => [c, c.people.find((p) => p.id === f.id)]).filter(([, p]) => p);
  return `<article class="card"><div class="row"><button class="open grow" data-do="person" data-id="${f.id}" data-key="p-${f.id}">${avatar(f)}<span><h2>${esc(f.name)}</h2><span class="soft">${f.shame.length ? "Wearing the shame badge" : f.crown.length ? "Reigning week champion" : f.streak ? `${f.streak}-day streak` : "No streak yet"}</span></span></button>
    <span class="tiny">${flame(f.streak, "orange", 34)}</span><button class="icon" data-do="chat" data-id="${f.id}" data-key="chat-${f.id}" aria-label="Message ${esc(f.name)}" style="position:relative;color:var(--c)">${icon.chat}${f.unread ? `<span class="dot" style="position:absolute;top:2px;right:0">${f.unread}</span>` : ""}</button></div>
    ${shared.map(([c, p]) => `<div class="rival"><span aria-hidden="true">${c.icon || "💪"}</span><div class="grow"><div class="who"><span>${esc(c.title)}</span><span>${p.rest || (p.skip && !p.amount) ? "Resting" : `${show(p.amount)} / ${show(p.goal)}${p.done ? " ✓" : ""}`}</span></div><div class="bar"><i style="width:${Math.min(100, (p.amount / p.goal) * 100)}%"></i></div></div></div>`).join("")}
    ${weekRow(f)}</article>`;
}

// ---- Profiles ----
function profileView(p) {
  const mine = p.id === state.me.id, s = profiles.get(p.id), t = tier(allTime(p.id));
  const got = s ? ACHIEVEMENTS.filter((a) => a[4](s)) : [], tile = (n, w) => `<div class="tile"><span class="num" style="color:var(--ink)">${show(n)}</span><span>${w}</span></div>`;
  return `<article class="card idcard ${mine ? "mine" : ""}"><div class="cover"></div><div class="body">${avatar(p, "big")}<h2>${esc(p.name)}</h2>
      ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : mine ? `<button class="link" data-do="edit-me">Add a description</button>` : ""}
      ${p.crown.length ? `<p><span class="ribbon crown">👑 Champion of the week: ${p.crown.map(esc).join(", ")}</span></p>` : ""}
      ${p.shame.length ? `<p><span class="ribbon shame">🤡 Lost the week: ${p.shame.map(esc).join(", ")}</span></p>` : ""}
      ${board ? `<div class="tier lg">${emblem(t.i)}<div class="grow" style="flex:1"><b>${t.name}</b><div class="bar"><i style="width:${t.pct}%"></i></div><span class="small soft">${show(allTime(p.id))} points${t.next ? `, ${show(t.left)} to ${t.next}` : ""}</span></div></div>` : ""}
      ${s ? `<div class="tiles four">${tile(p.streak, "day streak")}${tile(s.best, "best streak")}${tile(s.finishes, "goals done")}${tile(s.wins, "weeks won")}</div>` : ""}${weekRow(p)}</div></article>
    ${s ? `${s.flames.length ? `<div class="card"><h2>Flames</h2>${s.flames.map((f) => `<div class="row"><span class="tiny" style="width:44px;justify-content:center">${flame(f.now, "orange", 38)}</span><div class="grow"><b>${esc(f.title)}</b><p class="small soft">${f.open ? `${many(f.now, "day")} now, best ${f.best}` : `Finished. Best ${f.best}`} · ${show(f.amount)} ${f.unit}</p></div></div>`).join("")}</div>` : ""}
    <div class="card"><div class="row"><h2 class="grow">Achievements</h2><span class="chip">${got.length} of ${ACHIEVEMENTS.length}</span></div>
      <div class="badges">${[...got, ...ACHIEVEMENTS.filter((a) => !got.includes(a))].map((a) => `<div class="badge ${got.includes(a) ? "" : "locked"}"><span class="em" aria-hidden="true">${a[1]}</span><b>${a[2]}</b><span class="soft">${a[3]}</span></div>`).join("")}</div></div>` : `<div class="card"><p class="soft">Loading…</p></div>`}`;
}

// ---- Sheets ----
let onClose = null;
function openSheet(html, color = "green") { onClose?.(); onClose = null; sheet.dataset.color = color; sheet.innerHTML = html; sheet.scrollTop = 0; if (!sheet.open) sheet.showModal(); }
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
sheet.addEventListener("close", () => { onClose?.(); onClose = null; sheet.innerHTML = ""; if (state) arranging.then(refresh).catch(() => {}); });
const cancel = `<button type="button" class="plain" data-do="close">Cancel</button>`;
const heading = (t, extra = "") => `<div class="row"><h2 class="grow">${t}</h2>${extra}<button type="button" class="icon" data-do="close" aria-label="Close">${icon.close}</button></div>`;
function ask(title, body, yes, work, after) {
  openSheet(`<form><h2>${title}</h2><p class="soft">${body}</p><div class="pair">${cancel}<button class="main">${yes}</button></div></form>`);
  $("form", sheet).onsubmit = async (e) => { e.preventDefault(); if (await attempt(e.submitter, work)) after ? after() : sheet.close(); };
}
function codeSheet(title, body, label, form, value = "") {
  openSheet(`<form data-form="${form}"><h2>${title}</h2><p class="soft">${body}</p>
    <label class="field">${label}<input name="code" required autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(value)}"></label>
    <div class="pair">${cancel}<button class="main">Continue</button></div></form>`);
}
const radios = (name, legend, options, now, cls = "", n = 3) => `<fieldset class="choose ${cls}" style="--n:${n}"><legend>${legend}</legend>${options.map(([v, t, label]) => `<label><input type="radio" name="${name}" value="${v}" ${v === now ? "checked" : ""} ${label ? `aria-label="${label}"` : ""}>${t}</label>`).join("")}</fieldset>`;
const iconPicker = (now) => radios("icon", "Icon", ICONS.map((i) => [i, i]), now || "💪", "pics", 8);
const colorPicker = (now) => radios("color", "Color", COLORS.map((c) => [c, `<span class="sw" data-color="${c}"></span>`, c]), now || "green", "pics", 6);

// ---- Asking friends to join ----
const guestList = (friends, legend) => `<fieldset class="guests" data-guests><legend>${legend}</legend>
  ${friends.length > 1 ? `<label><span class="all">${icon.friends}</span><span class="grow">Everyone</span><input type="checkbox" data-all checked></label>` : ""}
  ${friends.map((f) => `<label>${avatar(f, "small", false)}<span class="grow">${esc(f.name)}</span><input type="checkbox" name="invite" value="${f.id}" checked></label>`).join("")}</fieldset>`;
const chosen = (f) => $$("[name=invite]:checked", f).map((x) => Number(x.value));
function wireGuests(f, label) {
  const each = $$("[name=invite]", f), all = $("[data-all]", f), go = $("[data-go]", f);
  const count = () => { const n = chosen(f).length; if (all) all.checked = n === each.length; go.textContent = label(n); };
  $("[data-guests]", f)?.addEventListener("change", (e) => { if (e.target === all) for (const x of each) x.checked = all.checked; count(); });
  count();
}
const canAsk = (c) => state.friends.filter((f) => !c.asked.includes(f.id) && !c.people.some((p) => p.id === f.id));
function inviteSheet(c) {
  openSheet(`<form data-form="ask"><input type="hidden" name="id" value="${c.id}">${heading("Invite friends")}<p class="soft">They're in ${esc(c.title)} once they say yes.</p>
    ${guestList(canAsk(c), "Who do you want to ask?")}<div class="pair">${cancel}<button class="main" data-go></button></div></form>`, c.color);
  wireGuests($("form", sheet), (n) => (n ? `Invite ${n}` : "Invite"));
}

// ---- Making a challenge ----
const IDEAS = [["💪", "Push-ups", 30, "reps"], ["🧘", "Plank", 60, "sec"], ["🦵", "Squats", 40, "reps"], ["🏃", "Run", 3, "km"], ["👟", "Steps", 8000, "steps"], ["🪢", "Jump rope", 5, "min"]];
function builder() {
  openSheet(`<form data-form="challenge" data-mode="quick">${heading("New challenge")}
    ${segment("mode", "quick", [["quick", "Quick"], ["advanced", "Advanced"]])}
    <div class="ideas">${IDEAS.map((x, i) => `<button type="button" class="chip" data-do="idea" data-v="${i}">${x[0]} ${x[1]}</button>`).join("")}</div>
    <label class="field">What<input name="title" maxlength="40" required placeholder="Push-ups" autocomplete="off"></label>
    <div class="pair"><label class="field"><span data-goal>Goal</span><input name="target" inputmode="decimal" required placeholder="30" autocomplete="off"></label>
    <label class="field">Unit<select name="unit">${UNITS.map((u) => `<option>${u}</option>`).join("")}</select></label></div>
    <div data-quick>${radios("when", "When", [["daily", "Every day"], ["today", "Today"], ["tomorrow", "Tomorrow"]], "daily")}</div>
    <div class="advanced" data-advanced hidden>
      <div class="pair"><label class="field">Goes up daily by<input name="step" inputmode="decimal" placeholder="0" autocomplete="off"></label>
      <label class="field">Stops rising at<input name="cap" inputmode="decimal" placeholder="Never" autocomplete="off"></label></div>
      ${radios("rest", "Rest days", [["none", "None"], ["every", "Every few days"], ["days", "Set weekdays"]], "none")}
      <label class="field" data-rest="every" hidden>Workout days before each rest day<input name="restEvery" type="number" min="1" max="30" value="3" inputmode="numeric"></label>
      <fieldset class="choose" style="--n:7" data-rest="days" hidden><legend>Rest on</legend>${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="restDays" value="${d}">${weekdays[d]}</label>`).join("")}</fieldset>
      <div><p style="font-weight:600;margin-bottom:6px">First two weeks</p><div class="plan" data-plan></div></div>
      ${radios("start", "Starts", [["today", "Today"], ["tomorrow", "Tomorrow"]], "today", "", 2)}
      ${radios("length", "Lasts", [["0", "Forever"], ["7", "7 days"], ["30", "30 days"], ["100", "100 days"]], "0", "", 4)}
      <label class="switch"><span>Weekly head-to-head<small>Most done Monday to Sunday wins. Last place wears the shame badge for a week.</small></span><input type="checkbox" role="switch" name="h2h"></label>
      <label class="field">What's at stake (optional)<input name="stake" maxlength="60" placeholder="Loser buys the coffee" autocomplete="off"></label>
      ${iconPicker()}${colorPicker()}</div>
    ${state.friends.length ? guestList(state.friends, "Who do you want to ask?") : `<p class="note soft">No friends added yet. Start on your own and invite them later.</p>`}
    <div class="pair">${cancel}<button class="main" data-go></button></div></form>`);
  const f = $("form", sheet);
  wireGuests(f, (n) => (n ? `Add and invite ${n}` : state.friends.length ? "Add just for me" : "Add challenge"));
  f.addEventListener("input", () => plan(f));
  plan(f);
}
const number = (v) => Number(String(v || 0).replace(",", ".")) || 0;
function plan(f) {
  const d = new FormData(f), rest = d.get("rest");
  for (const el of $$("[data-rest]", f)) el.hidden = el.dataset.rest !== rest;
  const c = { daily: 1, day: d.get("start") === "tomorrow" ? addDays(state.today, 1) : state.today, target: number(d.get("target")) || 30, step: number(d.get("step")), cap: number(d.get("cap")),
    rest_every: rest === "every" ? Math.max(1, number(d.get("restEvery"))) : 0, rest_days: rest === "days" ? d.getAll("restDays").join("") : "" };
  const length = Number(d.get("length"));
  $("[data-plan]", f).innerHTML = planCells(c, c.day, length ? Math.min(14, length) : 14);
}
const planCells = (c, from, n) => Array.from({ length: n }, (_, i) => addDays(from, i)).map((d) => (isRest(c, d) ? `<div class="rest"><b>Rest</b>${dayName(d)}</div>` : `<div><b>${show(goalOn(c, d))}</b>${dayName(d)}</div>`)).join("");

function details(c) {
  const me = mineIn(c), mine = c.owner === state.me.id, last = c.lastWeek, from = state.today > c.day ? state.today : c.day;
  const left = c.ends ? Math.min(14, days(from, c.ends) + 1) : 14;
  openSheet(`<div class="stack">${heading(`${c.icon || "💪"} ${esc(c.title)}`)}<p class="soft">${goalLine(c)}</p>
    ${c.stake ? `<div class="note"><b>At stake:</b> ${esc(c.stake)}</div>` : ""}
    ${last ? `<div class="note">${last.winner ? `🏆 ${nameOf(last.winner) === "You" ? "You" : esc(nameOf(last.winner))} won last week.` : "Nobody won last week."} ${last.loser ? (last.shielded ? "🛡️ A shame shield saved last place." : `🤡 ${esc(nameOf(last.loser))} ${last.loser === state.me.id ? "wear" : "wears"} the shame badge.`) : ""}</div>` : ""}
    ${c.daily ? `<div><h3 style="margin-bottom:8px">Coming up</h3><div class="plan">${planCells(asRule(c), from, left)}</div></div>
      <button class="plain" data-do="shop" data-id="${c.id}">Token shop (${me.tokens})</button>` : ""}
    ${mine && c.asked.length ? `<p class="soft">Waiting for ${listNames(c.asked)} to answer.</p>` : ""}
    ${mine && canAsk(c).length ? `<button class="plain" data-do="ask" data-id="${c.id}">Invite friends</button>` : ""}
    ${mine ? "" : `<button class="link danger" data-do="leave" data-id="${c.id}">Leave this challenge</button>`}
    ${mine ? `<div class="pair"><button class="plain danger" data-do="remove-challenge" data-id="${c.id}">Remove</button><button class="main" data-do="edit" data-id="${c.id}">Edit</button></div>` : ""}</div>`, c.color);
}
function editSheet(c) {
  openSheet(`<form data-form="edit"><input type="hidden" name="id" value="${c.id}">${heading("Edit challenge")}
    <label class="field">Name<input name="title" maxlength="40" required value="${esc(c.title)}" autocomplete="off"></label>
    ${c.daily ? `<label class="switch"><span>Weekly head-to-head<small>Most ${c.unit} Monday to Sunday wins. Last place wears the shame badge for a week.</small></span><input type="checkbox" role="switch" name="h2h" ${c.h2h ? "checked" : ""}></label>` : ""}
    <label class="field">What's at stake (optional)<input name="stake" maxlength="60" value="${esc(c.stake)}" autocomplete="off"></label>
    ${iconPicker(c.icon)}${colorPicker(c.color)}<p class="soft small">The goal and rest days stay as they were, so nobody can bend the rules halfway.</p>
    <div class="pair">${cancel}<button class="main">Save</button></div></form>`);
}

// ---- Logging with the dial: one full turn is one daily goal ----
const stepFor = (goal) => [0.05, 0.1, 0.25, 0.5, 1, 5, 10, 50, 100, 500, 1000].find((s) => goal / s <= 130) ?? 1000;
function logSheet(c) {
  const me = mineIn(c), goal = me.goal, whole = ["reps", "steps", "rounds"].includes(c.unit), tick = Math.max(stepFor(goal), whole ? 1 : 0);
  let raw = me.amount, value = me.amount, angle = null;
  const jump = [5, 10, 25, 50, 100, 250, 500, 1000, 2500].findLast((s) => s <= goal / 4 && s > tick);
  openSheet(`<div class="stack">${heading(esc(c.title))}<div class="wheel" role="slider" tabindex="0" aria-label="${c.unit} done today" aria-valuemin="0" aria-valuemax="${goal * 3}">
      <svg viewBox="0 0 200 200" aria-hidden="true"><circle class="rim" cx="100" cy="100" r="91"/><circle class="lap" cx="100" cy="100" r="91" pathLength="100"/>
      <g data-turn><circle class="knob" cx="100" cy="100" r="78"/><circle class="ridge" cx="100" cy="100" r="72" pathLength="356"/><circle class="grip" cx="100" cy="34" r="13"/></g></svg>
      <div class="read"><span class="num" data-value></span><span class="soft" data-left></span></div></div>
    <p class="soft small" style="text-align:center">Turn the dial. One full turn is your goal.</p>
    <div class="nudge">${[-tick, tick, ...(jump ? [jump] : [])].map((n) => `<button type="button" class="plain" data-nudge="${n}">${n < 0 ? "−" : "+"}${show(Math.abs(n))}</button>`).join("")}<button type="button" class="plain" data-nudge="goal">Full goal</button></div>
    <button class="main wide" data-save></button></div>`, c.color);
  const wheel = $(".wheel", sheet), lap = $(".lap", sheet), max = Math.min(1e6, goal * 20);
  const draw = () => {
    const pct = (value / goal) * 100, over = pct > 100;
    $("[data-turn]", sheet).setAttribute("transform", `rotate(${(raw / goal) * 360} 100 100)`);
    lap.style.strokeDasharray = `${over && pct % 100 === 0 ? 100 : over ? pct % 100 : pct} 200`; lap.style.opacity = pct ? 1 : 0; wheel.classList.toggle("over", over && pct <= 200); wheel.classList.toggle("max", pct > 200);
    $("[data-value]", sheet).textContent = show(value);
    $("[data-left]", sheet).textContent = value < goal ? `${show(Math.round((goal - value) * 100) / 100)} to go` : over ? `${show(Math.round((value - goal) * 100) / 100)} over goal` : "Goal reached";
    $("[data-save]", sheet).textContent = `Save ${show(value)} ${c.unit}`;
    wheel.setAttribute("aria-valuenow", value); wheel.setAttribute("aria-valuetext", `${show(value)} ${c.unit}`);
  };
  const set = (next, snap = true) => {
    raw = Math.min(max, Math.max(0, next));
    let v = snap ? Math.round(raw / tick) * tick : raw;
    if (snap && Math.abs(raw - goal) <= tick / 2) v = goal; // odd goals are always reachable
    v = Math.round(v * 100) / 100;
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
  for (const b of $$("[data-nudge]", sheet)) b.onclick = () => (b.dataset.nudge === "goal" ? set(Math.max(goal, value), false) : set(value + Number(b.dataset.nudge), false));
  $("[data-save]", sheet).onclick = (e) => saveAmount(c, value, e.currentTarget);
  draw(); wheel.focus({ preventScroll: true });
}
async function saveAmount(c, amount, button) {
  const before = mineIn(c).done;
  await attempt(button, async () => {
    const res = await api("log", { id: c.id, amount, day: state.today });
    const done = amount >= mineIn(c).goal;
    await refresh().catch(() => {});
    refreshBoard().catch(() => {}); profiles.delete(state.me.id); if (tab === "profile") loadProfile(state.me.id).then(render).catch(() => {});
    if (done && !before) celebrate(findC(c.id) ?? c, res);
    else { sheet.close(); toast(res.earned.length ? `+${res.earned.reduce((n, x) => n + x.tokens, 0)} tokens: ${res.earned.map((x) => x.why).join(", ")}` : "Saved"); }
  });
}
function celebrate(c, res) {
  const me = mineIn(c), slow = othersIn(c).filter((p) => !p.done && !p.rest && !(p.skip && !p.amount));
  buzz([60, 40, 60, 40, 160]); confetti();
  const card = $(`[data-card="${c.id}"]`); card?.classList.add("just"); setTimeout(() => card?.classList.remove("just"), 900);
  openSheet(`<div class="stack party">${c.daily ? flame(me.streak, me.flame, 130) : `<span style="font-size:5rem;line-height:1.2">🏅</span>`}<div><h2>${c.daily && me.streak > 1 ? `${me.streak} days and burning` : "Goal smashed"}</h2><p class="soft">${show(me.amount)} ${c.unit} of ${esc(c.title)} done.</p></div>
    ${res.earned.map((x) => `<div class="earned"><b>${esc(x.why)}</b><span>${coin} +${x.tokens}</span></div>`).join("")}
    ${slow.length ? `<button class="main" data-do="brag" data-id="${c.id}" data-who="${slow[0].id}">Brag to ${esc(nameOf(slow[0].id))}</button>` : ""}<button class="plain" data-do="close">Done</button></div>`, c.color);
}

// ---- Bragging ----
const LINES = [
  "My warm-up is your whole workout.", "I finished. You're still looking for your shoes.", "Done. The couch says hi, by the way.", "I left some reps for you. All of them.",
  "Sweat dried, goal done. What's your excuse today?", "I'd wait for you, but the day only has 24 hours.", "Your streak called me. It's scared.", "One of us trained today. Hint: not you.",
  "I can hear your excuses warming up.", "Finished so early I had time to write this.", "Don't worry, second place is also a place.", "My flame is bigger than your plans.",
];
function bragSheet(c, who) {
  const pick = () => [...LINES].sort(() => Math.random() - 0.5).slice(0, 3);
  openSheet(`<form data-form="brag"><input type="hidden" name="challenge" value="${c.id}"><input type="hidden" name="id" value="${who.id}">${heading(`Brag to ${esc(who.name)}`)}
    <div class="stack" data-lines style="gap:8px"></div><label class="field">Or write your own<textarea name="text" rows="2" maxlength="200" required></textarea></label>
    <div class="pair"><button type="button" class="plain" data-shuffle>More lines</button><button class="main">Send it</button></div></form>`, c.color);
  const box = $("[data-lines]", sheet), words = $("textarea", sheet);
  const deal = () => { const lines = pick(); box.innerHTML = lines.map((l) => `<button type="button" class="plain" style="text-align:left;padding-block:10px">${l}</button>`).join(""); words.value = lines[0]; };
  box.onclick = (e) => { const b = e.target.closest("button"); if (b) words.value = b.textContent; };
  $("[data-shuffle]", sheet).onclick = deal; deal();
}

// ---- Token shop ----
function shop(c) {
  const me = mineIn(c), others = othersIn(c);
  const buy = (kind, text, extra = "", off = false) => `<button class="${me.tokens >= SHOP[kind].cost && !off ? "main" : "plain"}" data-do="buy" data-kind="${kind}" data-id="${c.id}" ${extra} ${off || me.tokens < SHOP[kind].cost ? "disabled" : ""}>${text}</button>`;
  const row = (kind, button, extra = "") => `<div class="goods"><span class="em" aria-hidden="true">${SHOP[kind].icon}</span><div><b>${SHOP[kind].name}</b><p class="soft">${SHOP[kind].text}</p></div>${button}${extra ? `<div class="extra">${extra}</div>` : ""}</div>`;
  const price = (kind) => `${coin} ${SHOP[kind].cost}`, dareable = others.filter((p) => !p.done && !p.rest && !p.dared);
  openSheet(`<div class="stack">${heading("Token shop", `<span class="chip">${coin}${me.tokens}</span>`)}<p class="soft">These tokens only work in ${esc(c.title)}.</p><div>
    ${row("skip", `<span>${price("skip")}</span>`, buy("skip", me.skip ? "Skipping today" : "Today", `data-day="today"`, me.skip || me.done || me.rest) + buy("skip", me.skipTomorrow ? "Skipping tomorrow" : "Tomorrow", `data-day="tomorrow"`, me.skipTomorrow))}
    ${row("rescue", buy("rescue", price("rescue"), "", !me.rescue))}
    ${row("double", buy("double", me.double ? "Active" : price("double"), "", me.double || me.rest))}
    ${c.h2h ? row("shield", buy("shield", me.shield ? "Ready" : price("shield"), "", me.shield)) : ""}
    ${others.length ? row("dare", `<span>${price("dare")}</span>`, dareable.map((p) => buy("dare", `Dare ${esc(nameOf(p.id))}`, `data-who="${p.id}"`)).join("") || `<span class="soft small">Nobody left to dare today.</span>`) : ""}
    ${row("flame", `<span>${price("flame")}</span>`, Object.entries(FLAMES).map(([k, n]) => { const own = k === "orange" || me.flames.includes(k); return `<button class="plain paint" data-do="buy" data-kind="flame" data-id="${c.id}" data-color-pick="${k}" aria-pressed="${me.flame === k}" aria-label="${n}${own ? ", owned" : ""}" ${own || me.tokens >= SHOP.flame.cost ? "" : "disabled"}>${flame(20, k, 32)}</button>`; }).join(""))}</div>
    <h3>How to earn tokens</h3><div>${howEarn(c)}</div></div>`, c.color);
}
const howEarn = (c) => [...Object.entries(EARN.streak).map(([n, t]) => [`Reach a ${n}-day streak`, t]), ...(!c || c.h2h ? [["Win a head-to-head week", EARN.win]] : []), ["Finish every workout day from Monday to Sunday", EARN.perfect],
  ["Beat your record and today's goal (once a week)", EARN.record], ["Finish first that day", EARN.first], ["Beat a dare", EARN.dare]].map(([t, n]) => `<div class="row" style="min-height:40px"><span class="grow">${t}</span><b>${coin} +${n}</b></div>`).join("");

// ---- Chat ----
function chat(f) {
  let last = 0, timer, busy = false;
  openSheet(`<div class="chat"><div class="row">${avatar(f, "small")}<h2 class="grow">${esc(f.name)}</h2><button class="icon" data-do="close" aria-label="Close">${icon.close}</button></div>
    <div class="log" role="log" aria-live="polite"><p class="soft" data-empty>Loading…</p></div>
    <form><input name="text" maxlength="500" required placeholder="Message" aria-label="Message" autocomplete="off" enterkeyhint="send"><button class="main" aria-label="Send">${icon.send}</button></form></div>`);
  const log = $(".log", sheet), form = $("form", sheet);
  const pull = async () => {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const { messages } = await api("chat", { id: f.id, after: last });
      if (!log.isConnected) return;
      const low = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
      if (messages.length) $("[data-empty]", log)?.remove(); else if (!last && $("[data-empty]", log)) $("[data-empty]", log).textContent = "No messages yet. Say something, or start with an insult.";
      log.insertAdjacentHTML("beforeend", messages.map((m) => `<div class="msg ${m.mine ? "mine" : ""} ${m.kind}">${esc(m.text)}<time>${new Date(m.at).toLocaleString("en", { weekday: "short", hour: "numeric", minute: "2-digit" })}</time></div>`).join(""));
      if (messages.length) { last = messages.at(-1).id; if (low) log.scrollTop = log.scrollHeight; }
    } finally { busy = false; }
  };
  form.onsubmit = (e) => { e.preventDefault(); attempt(e.submitter, async () => { await api("message", { id: f.id, text: form.text.value }); form.reset(); await pull(); log.scrollTop = log.scrollHeight; }); };
  attempt(null, pull);
  timer = setInterval(() => pull().catch(() => {}), 4000);
  onClose = () => clearInterval(timer);
}

// ---- Editing the profile ----
function editMe() {
  const m = state.me; let photo = "";
  openSheet(`<form>${heading("Edit profile")}<div class="row">${avatar(m, "big", false)}<div class="grow stack" style="gap:8px"><button type="button" class="plain" data-pick>Choose a photo</button><input type="file" accept="image/*" hidden></div></div>
    ${radios("avatar", "Or pick a monster", Array.from({ length: AVATARS }, (_, i) => [`a${i}`, monster(i), `Monster ${i + 1}`]), m.avatar, "pics faces", 6)}
    <label class="field">Name<input name="name" maxlength="24" value="${esc(m.name)}" required autocomplete="off"></label>
    <label class="field">Description<textarea name="bio" rows="3" maxlength="160" placeholder="Early bird. Loud loser. Will do push-ups for pizza.">${esc(m.bio)}</textarea></label>
    <div class="pair">${cancel}<button class="main">Save</button></div></form>`);
  const f = $("form", sheet), file = $("[type=file]", f), face = $(".av > span", f);
  $("[data-pick]", f).onclick = () => file.click();
  file.onchange = () => attempt(null, async () => { if (file.files[0]) { photo = await shrink(file.files[0]); face.innerHTML = `<img src="${photo}" alt="">`; for (const r of $$("[name=avatar]", f)) r.checked = false; } });
  f.addEventListener("change", (e) => { if (e.target.name === "avatar") { photo = ""; face.innerHTML = monster(Number(e.target.value.slice(1))); } });
  f.onsubmit = (e) => { e.preventDefault(); attempt(e.submitter, async () => { await api("me/save", { name: f.elements.name.value, bio: f.bio.value, avatar: f.avatar.value, photo }); sheet.close(); toast("Profile saved"); }); };
}
// Crops to a small square on the phone, so the full photo never leaves it.
async function shrink(file) {
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw new Error("That picture couldn't be opened. Try a JPG or PNG."); }
  const side = Math.min(img.width, img.height), c = Object.assign(document.createElement("canvas"), { width: 320, height: 320 });
  c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320);
  return c.toDataURL("image/jpeg", 0.82);
}

// ---- Settings ----
function settings() {
  const m = state.me, sw = (name, text, hint = "") => `<label class="switch"><span>${text}${hint ? `<small>${hint}</small>` : ""}</span><input type="checkbox" role="switch" name="${name}" ${m[name] ? "checked" : ""}></label>`;
  const phone = !canPush() ? `<p class="note">${isIphone() ? "On iPhone, notifications only work once RepQuest is on your home screen. In Safari, tap Share, then Add to Home Screen." : "This browser can't show notifications. Open RepQuest in Chrome."}</p>`
    : Notification.permission === "denied" ? `<p class="note">Notifications are blocked. Turn them on for RepQuest in your phone's settings, then come back.</p>`
    : pushOn ? `<div class="pair"><button type="button" class="plain" data-do="push-off">Turn off here</button><button type="button" class="plain" data-do="push-test">Send a test</button></div>` : `<button type="button" class="main" data-do="push-on">Turn on for this phone</button>`;
  openSheet(`<form data-auto>${heading("Settings")}<h3>Look</h3>${segment("theme", store.get("theme") || "auto", [["auto", "Automatic"], ["light", "Light"], ["dark", "Dark"]])}
    <h3>Notifications</h3>${phone}<div>${sw("nMessage", "Messages")}${sw("nBrag", "Brags")}${sw("nFriend", "A friend finishes a challenge")}${sw("nBreak", "A friend's streak dies")}${sw("nInvite", "Challenge invitations")}${sw("nDare", "Dares")}${sw("nWeek", "Weekly results")}${sw("nStreak", "My streaks", "A warning at 8 pm, and if one goes out")}${sw("nRemind", "Daily reminder")}</div>
    <label class="field">Remind me at<input type="time" name="remindAt" value="${m.remindAt}" required></label>
    <h3>Account</h3><p class="soft">Logged in as <b>${esc(m.login)}</b></p><div class="pair"><button type="button" class="plain" data-do="account">Change password</button><button type="button" class="plain" data-do="logout">Log out</button></div>
    <button type="button" class="link danger" data-do="delete">Delete my account</button></form>`);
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
const doing = {
  close: () => sheet.close(),
  menu: () => {
    menu.innerHTML = [["settings", "Settings"], ["invite", "Invite a friend"], ["how", "How it works"], ["logout", "Log out"]].map(([k, t]) => `<button data-do="${k}">${t}</button>`).join("");
    menu.togglePopover();
  },
  settings, new: builder, "edit-me": editMe,
  how: () => openSheet(`<div class="stack">${heading("How it works")}<p>Finish a challenge's goal and its flame grows. Miss a workout day and it goes out. Rest days and skipped days keep it burning without opening the app.</p>
    <p>A full goal is worth 100 points, part of a goal gives part of the points, and going over adds up to 50.</p><h3>Earning tokens</h3><p class="soft">Each daily challenge has its own purse. Tap the coin on its card to spend.</p><div>${howEarn()}</div></div>`),
  period: (b) => { period = b.dataset.v; render(); },
  "pick-day": (b) => { pickedDay = b.dataset.v; render(); },
  "me-tab": () => go("profile"),
  theme: (b) => { store.set("theme", b.dataset.v); window.applyTheme(); for (const x of $$("[data-do=theme]", sheet)) x.setAttribute("aria-pressed", x === b); },
  mode: (b) => {
    const f = b.closest("form"), full = b.dataset.v === "advanced";
    f.dataset.mode = b.dataset.v; $("[data-advanced]", f).hidden = !full; $("[data-quick]", f).hidden = full; $("[data-goal]", f).textContent = full ? "Starting goal" : "Goal";
    for (const x of $$("[data-do=mode]", f)) x.setAttribute("aria-pressed", x === b);
  },
  idea: (b) => { const [i, t, n, u] = IDEAS[b.dataset.v], f = b.closest("form"); f.elements.title.value = t; f.elements.target.value = n; f.elements.unit.value = u; f.elements.icon.value = i; plan(f); },
  pin: (b) => { const on = togglePin(Number(b.dataset.id)); buzz(20); toast(on ? "Pinned to the top" : "Unpinned"); if (on) scrollTo({ top: 0, behavior: "smooth" }); },
  log: (b) => logSheet(findC(b.dataset.id)),
  finish: (b) => { const c = findC(b.dataset.id); return saveAmount(c, Math.max(mineIn(c).goal, mineIn(c).amount), b); },
  details: (b) => details(findC(b.dataset.id)), edit: (b) => editSheet(findC(b.dataset.id)), shop: (b) => shop(findC(b.dataset.id)),
  brag: (b) => bragSheet(findC(b.dataset.id), person(Number(b.dataset.who))),
  chat: (b) => chat(person(Number(b.dataset.id))),
  async person(b) {
    const f = person(Number(b.dataset.id));
    const draw = () => openSheet(`<div class="stack">${heading("Profile")}${profileView(f)}<div class="pair"><button class="plain danger" data-do="remove-friend" data-id="${f.id}">Remove friend</button><button class="main" data-do="chat" data-id="${f.id}">Message</button></div></div>`);
    draw(); const box = sheet.firstElementChild;
    await attempt(null, async () => { await Promise.all([loadProfile(f.id), board ? 0 : refreshBoard()]); if (box.isConnected) draw(); });
  },
  buy: (b) => {
    const { id, kind, day, who, colorPick } = b.dataset, item = SHOP[kind], c = findC(id);
    const work = async () => { await api("perk", { id, kind, day, who, color: colorPick }); await refresh(); refreshBoard().catch(() => {}); buzz(30); toast(kind === "dare" ? "Dare sent" : kind === "rescue" ? "Your flame is back" : `${item.name}: done`); };
    if (kind === "flame" && (colorPick === "orange" || mineIn(c).flames.includes(colorPick))) return attempt(b, async () => { await work(); reopen(id); });
    const what = kind === "skip" ? `Skip ${day}?` : kind === "dare" ? `Dare ${esc(nameOf(Number(who)))}?` : kind === "flame" ? `Light up in ${FLAMES[colorPick]}?` : `${item.name}?`;
    ask(what, `${item.text} It costs ${item.cost} tokens and you have ${mineIn(c).tokens}.`, `Spend ${item.cost}`, work, () => reopen(id));
  },
  ask: (b) => inviteSheet(findC(b.dataset.id)),
  "invite-yes": (b) => attempt(b, async () => { await api("challenge/answer", { id: b.dataset.id, accept: true }); await refresh(); refreshBoard().catch(() => {}); buzz(40); toast("You're in. Good luck."); }),
  "invite-no": (b) => attempt(b, async () => { await api("challenge/answer", { id: b.dataset.id }); await refresh(); toast("Invitation declined"); }),
  leave: (b) => {
    const c = findC(b.dataset.id);
    ask(`Leave ${esc(c.title)}?`, `Your flame stops here. ${esc(nameOf(c.owner))} can invite you again.`, "Leave", async () => { await api("challenge/leave", { id: c.id }); refreshBoard().catch(() => {}); });
  },
  "dare-yes": (b) => attempt(b, async () => { await api("dare/answer", { id: b.dataset.id, accept: true }); await refresh(); toast("Dare accepted. Good luck."); }),
  "dare-no": (b) => attempt(b, async () => { await api("dare/answer", { id: b.dataset.id }); await refresh(); toast("Dare declined"); }),
  "remove-challenge": (b) => {
    const c = findC(b.dataset.id);
    ask(`Remove ${esc(c.title)}?`, "It disappears for your friends too, along with its flames and tokens. Points stay as they are.", "Remove", async () => { await api("challenge/remove", { id: c.id }); refreshBoard().catch(() => {}); });
  },
  "remove-friend": (b) => {
    const f = person(Number(b.dataset.id));
    ask(`Remove ${esc(f.name)}?`, "You won't see each other's progress, challenges or messages any more.", "Remove", async () => { await api("friend/remove", { id: f.id }); refreshBoard().catch(() => {}); });
  },
  "add-friend": () => codeSheet("Add a friend", "Ask for the code on their Friends page.", "Friend's code", "friend"),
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
  logout: () => ask("Log out?", `You'll need your password to get back in as ${esc(state.me.login)}.`, "Log out", async () => { await pushOff(); await api("logout"); signOut(); }),
  delete: () => ask("Delete your account?", "Your progress, streaks, tokens, messages and challenges are erased for good.", "Delete", async () => { await pushOff(); await api("delete"); store.set("known", null); signOut(); }),
};
function signOut() { token = state = board = null; pushOn = false; tab = "today"; lastTab = ""; joining = !store.get("known"); profiles.clear(); photos.clear(); for (const k of ["token", "state", "state2", "state3", "state4", "skipPush"]) store.set(k, null); render(); }
function go(to) {
  tab = to; render();
  if (to === "ranks" || to === "profile") refreshBoard().catch((e) => { if (!board) toast(e.message); });
  if (to === "profile") loadProfile(state.me.id).then(render).catch((e) => toast(e.message));
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (menu.contains(b)) menu.hidePopover();
  if (b.dataset.tab) { if (b.dataset.tab === tab) scrollTo({ top: 0, behavior: "smooth" }); else go(b.dataset.tab); }
  else if (b.dataset.do) doing[b.dataset.do](b);
});

const forms = {
  async join(d) { keep((await api("join", { name: d.name, login: d.login, key: await toKey(d.login, d.password), tz: Intl.DateTimeFormat().resolvedOptions().timeZone })).token); await enter(); },
  async login(d) { keep((await api("login", { login: d.login, key: await toKey(d.login, d.password) })).token); await enter(); },
  async account(d) {
    keep((await api("account", { login: d.login, key: await toKey(d.login, d.password) })).token);
    if (pushOn) await subscribe().catch(() => { pushOn = false; });
    sheet.close(); toast("Password changed");
  },
  async challenge(d, f) {
    const all = new FormData(f), full = f.dataset.mode === "advanced", asked = chosen(f);
    const body = { title: d.title, target: d.target, unit: d.unit, when: d.when, icon: d.icon, invite: asked };
    if (full) Object.assign(body, { when: "daily", start: d.start, step: d.step, cap: d.cap, rest: d.rest, restEvery: d.restEvery, restDays: all.getAll("restDays").join(""), length: d.length, h2h: !!d.h2h, stake: d.stake, color: d.color });
    await api("challenge", body); sheet.close(); toast(asked.length ? `Challenge added. ${asked.length === 1 ? "Invitation" : "Invitations"} sent.` : "Challenge added"); refreshBoard().catch(() => {});
  },
  async ask(d, f) { const invite = chosen(f); if (!invite.length) throw new Error("Pick at least one friend."); await api("challenge/invite", { id: d.id, invite }); sheet.close(); toast(invite.length === 1 ? "Invitation sent" : "Invitations sent"); },
  async edit(d) { await api("challenge/edit", { ...d, h2h: !!d.h2h }); sheet.close(); toast("Saved"); },
  async brag(d) { await api("brag", d); buzz(40); sheet.close(); toast("Bragged"); },
  async friend(d) { const { name } = await api("friend", d); sheet.close(); await refresh(); refreshBoard().catch(() => {}); toast(`You and ${name} are connected`); },
};
document.addEventListener("submit", (e) => {
  const f = e.target;
  if (!f.dataset.form) return;
  e.preventDefault();
  attempt(e.submitter, () => forms[f.dataset.form](Object.fromEntries(new FormData(f)), f));
});
document.addEventListener("change", (e) => {
  const pick = e.target.dataset.change;
  if (pick === "only") { only = Number(e.target.value); render(); } else if (pick === "rival") { rival = Number(e.target.value); render(); }
  const f = e.target.closest("[data-auto]");
  if (!f || !f.reportValidity()) return;
  const d = { remindAt: f.remindAt.value };
  for (const s of $$("[role=switch]", f)) d[s.name] = s.checked;
  attempt(null, async () => { await api("settings", d); Object.assign(state.me, d); toast("Saved"); });
});

// ---- Starting up ----
function visit(url) { const id = Number(new URL(url, location.origin).searchParams.get("chat")), f = id && state && person(id); if (f && f !== state.me) chat(f); }
async function enter() {
  try { await refresh(); checking = false; } catch (e) {
    if (checking) { checking = false; render(); return; }
    if (e.status === 401) { signOut(); toast("You've been logged out. Log in again."); return; }
    toast(e.message); render();
  }
  if (!state) return;
  navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear the login
  refreshBoard().catch(() => {});
  if (tab === "profile") loadProfile(state.me.id).then(render).catch(() => {});
  if (openChat) { visit(`/?chat=${openChat}`); openChat = 0; }
  if (invite) { const code = invite; invite = null; if (code !== state.me.code) codeSheet("Add this friend?", "You'll see each other's challenges and progress.", "Friend's code", "friend", code); }
  if (canPush() && Notification.permission === "granted") {
    const reg = await navigator.serviceWorker.ready;
    if (await reg.pushManager.getSubscription()) { await subscribe().catch(() => {}); render(); }
  }
}
// An app left open keeps running old code, so look for a new version now and then and reload when nothing is in use.
const versionOf = () => Promise.all(["/app.js", "/art.js", "/rules.js", "/style.css"].map((f) => fetch(f, { method: "HEAD", cache: "no-store" }).then((r) => (r.ok && r.headers.get("ETag")) || Promise.reject()))).then(String).catch(() => null);
let running = null, looked = Date.now(), newer = false;
versionOf().then((v) => { running = v; });
async function lookForUpdate() {
  if (!newer && Date.now() - looked > 60000) {
    looked = Date.now();
    const v = await versionOf();
    if (!running) running = v; else if (v && v !== running) newer = true;
  }
  const typing = document.activeElement?.matches("input, textarea, select") || $$(".welcome input", app).some((x) => x.value);
  if (!newer || document.hidden || sheet.open || menu.matches(":popover-open") || drag || typing) return;
  try { sessionStorage.setItem("tab", tab); } catch { /* opens on Today instead */ }
  location.reload();
}
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; if (state) render(); });
addEventListener("appinstalled", () => { installPrompt = null; if (state) render(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && token) refresh().catch(() => {}); lookForUpdate(); });
setInterval(() => {
  lookForUpdate();
  if (!token || !state || document.hidden || sheet.open) return;
  refresh().catch(() => {});
  if (tab === "ranks") refreshBoard().catch(() => {});
}, 20000);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
  navigator.serviceWorker.addEventListener("message", (e) => { if (e.data?.open) visit(e.data.open); });
}
if (token) try { state = JSON.parse(store.get("state4")); } catch { /* start fresh */ }
try { const t = sessionStorage.getItem("tab"); if (token && Object.hasOwn(screens, t)) tab = t; sessionStorage.removeItem("tab"); } catch { /* start on Today */ }
render();
enter();
