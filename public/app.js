const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const app = $("#app"), sheet = $("#sheet");
let token = store.get("token"), state = null, tab = "today", installPrompt = null, pushOn = false;
let invite = new URLSearchParams(location.search).get("add");
if (invite) history.replaceState(null, "", "/");
const pending = new Map(); // challenge id -> { amount, day, timer } not yet saved

// ---- Talking to the server ----
async function api(name, body = {}, extra = {}) {
  let res;
  try {
    res = await fetch(`/api/${name}`, {
      method: "POST", ...extra, body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", "X-Timezone": Intl.DateTimeFormat().resolvedOptions().timeZone, ...(token && { Authorization: `Bearer ${token}` }) },
    });
  } catch { throw new Error("No connection. Check your internet and try again."); }
  const data = await res.json().catch(() => ({ error: "The server didn't answer properly. Try again in a minute." }));
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status });
  return data;
}
let toastTimer;
function toast(msg) {
  $("#toast").textContent = msg; $("#toast").classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 3500);
}
async function attempt(button, work) {
  if (button) button.disabled = true;
  try { await work(); return true; } catch (e) { toast(e.message); return false; } finally { if (button) button.disabled = false; }
}
async function refresh() {
  state = await api("state");
  store.set("state", JSON.stringify(state));
  if (tab !== "me" || !$("nav")) render();
}

// ---- Small pieces ----
const show = (n) => Number(n).toLocaleString("en", { maximumFractionDigits: 2 });
function tally(n) {
  const group = (k) => `<svg viewBox="0 0 38 32" style="${k < 5 ? `width:${k * 8 + 4}px` : ""}" ${k < 5 ? `preserveAspectRatio="xMinYMid slice"` : ""}>${[0, 1, 2, 3].slice(0, k).map((i) => `<path d="M${6 + i * 8} 4V28"/>`).join("")}${k === 5 ? `<path d="M2 24L36 8"/>` : ""}</svg>`;
  const shown = Math.min(n, 20);
  return `<span class="tally" aria-hidden="true">${Array.from({ length: Math.ceil(shown / 5) }, (_, i) => group(Math.min(5, shown - i * 5))).join("")}</span>`;
}
const streakText = (n) => (n ? `${n}-day streak` : "No streak yet");
const amountOf = (user, c) => {
  if (user === state.me.id && pending.has(c.id)) return pending.get(c.id).amount;
  return state.progress.find((p) => p.user === user && p.challenge === c.id)?.amount ?? 0;
};
function stepFor(target) {
  const sizes = [0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
  return sizes.findLast((s) => s <= target / 4) ?? 0;
}
const bin = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5L15 15M15 5L5 15"/></svg>`;

// ---- Screens ----
function render() {
  if (!token) return welcome();
  if (!state) { app.innerHTML = `<header class="top"><div class="inner"><h1>RepQuest</h1><p>Loading…</p></div></header>`; return; }
  const screens = { today, friends, me };
  const at = scrollY, focused = document.activeElement?.dataset?.key;
  app.innerHTML = `${screens[tab]()}<nav aria-label="Main"><div>${[["today", "Today"], ["friends", "Friends"], ["me", "Me"]]
    .map(([k, t]) => `<button data-tab="${k}" data-key="tab-${k}" ${k === tab ? `aria-current="page"` : ""}>${t}</button>`).join("")}</div></nav>`;
  scrollTo(0, at);
  if (focused) $(`[data-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}

function welcome() {
  app.innerHTML = `<div class="welcome"><form class="inner" data-form="join">
    ${tally(5)}<div><h1>RepQuest</h1><p>${invite ? "A friend invited you. Add your name and you'll be connected." : "Daily workout challenges with your friends."}</p></div>
    <label class="field">Your name<input name="name" maxlength="24" required autocomplete="given-name" enterkeyhint="go"></label>
    <button class="main wide">Start</button>
    <button type="button" class="link" data-do="restore">I already have a backup code</button></form></div>`;
}

const title = (day) => new Date(day + "T12:00:00Z").toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

function lane(name, amount, c, mine) {
  const pct = Math.min(100, (amount / c.target) * 100), done = amount >= c.target;
  const label = `<span>${esc(name)}</span><span>${done ? `${show(amount)} ✓` : `${show(amount)} / ${show(c.target)}`}</span>`;
  return `<div class="lane ${mine ? "mine" : ""} ${done ? "done" : ""}"><div class="fill" style="width:${pct}%"></div><div class="label">${label}</div>
    ${mine ? `<div class="label over" aria-hidden="true" style="clip-path:inset(0 ${100 - pct}% 0 0)">${label}</div>` : ""}</div>`;
}

function challengeCard(c) {
  const mine = amountOf(state.me.id, c), step = stepFor(c.target);
  // Friends who never see this challenge (not connected to its owner) simply stay at zero.
  const others = state.friends.map((f) => [f.name, amountOf(f.id, c)]).sort((a, b) => b[1] - a[1]);
  const owner = c.owner === state.me.id ? "you" : state.friends.find((f) => f.id === c.owner)?.name ?? "a friend";
  const btn = (add, text, cls, off) => `<button class="${cls}" data-add="${add}" data-id="${c.id}" data-key="${c.id}:${add}" ${off ? "disabled" : ""}>${text}</button>`;
  return `<article class="card" data-card="${c.id}"><div class="row"><div class="grow"><h2>${esc(c.title)}</h2>
    <p class="goal">${show(c.target)} ${c.unit}${c.daily ? " every day" : ""}, set by ${esc(owner)}</p></div>
    ${c.owner === state.me.id ? `<button class="icon" data-do="remove-challenge" data-id="${c.id}" aria-label="Remove ${esc(c.title)}">${bin}</button>` : ""}</div>
    <div class="lanes">${lane("You", mine, c, true)}${others.map(([n, a]) => lane(n, a, c, false)).join("")}</div>
    ${mine >= c.target ? `<div class="steps two">${btn(step ? -step : -c.target, "Undo", "plain")}</div>`
      : step ? `<div class="steps">${btn(-step, `−${show(step)}`, "plain", mine <= 0)}${btn(step, `+${show(step)}`, "plain")}${btn("all", "Finish", "main")}</div>`
      : `<div class="steps two">${btn("all", "Finish", "main")}</div>`}</article>`;
}

function today() {
  const list = state.challenges, left = list.filter((c) => amountOf(state.me.id, c) < c.target).length;
  const line = !list.length ? "Nothing set for today" : left ? `${left} of ${list.length} left` : "All done today";
  return `<header class="top"><div class="inner"><h1>${title(state.today)}</h1><p>${line}</p>
    <div class="streak">${state.me.streak ? tally(state.me.streak) : ""}<span class="num">${streakText(state.me.streak)}</span></div></div></header><main>
    ${setupCard()}
    ${list.map(challengeCard).join("") || `<div class="card"><h2>Set the first challenge</h2><p class="soft">Your friends will see it straight away and can join in.</p></div>`}
    <button class="${list.length ? "plain" : "main"} wide" data-do="new" data-key="new">New challenge</button>
    ${state.upcoming.length ? `<div class="card"><h2>Tomorrow</h2>${state.upcoming.map((c) => `<div class="row"><p class="grow">${esc(c.title)}, ${show(c.target)} ${c.unit}</p>
      ${c.owner === state.me.id ? `<button class="icon" data-do="remove-challenge" data-id="${c.id}" aria-label="Remove ${esc(c.title)}">${bin}</button>` : ""}</div>`).join("")}</div>` : ""}
  </main>`;
}

function setupCard() {
  if (installPrompt) return `<div class="card"><h2>Put RepQuest on your home screen</h2><p class="soft">It opens like any other app.</p><button class="main wide" data-do="install">Add to home screen</button></div>`;
  if (canPush() && !pushOn && Notification.permission === "default" && !store.get("skipPush"))
    return `<div class="card"><h2>Know when friends finish</h2><p class="soft">Get reminders and a warning before your streak ends.</p>
      <div class="pair"><button class="plain" data-do="skip-push">Not now</button><button class="main" data-do="push-on">Turn on</button></div></div>`;
  return "";
}

function week(p) {
  return `<div class="week" role="img" aria-label="${p.week.filter(Boolean).length} of the last 7 days">${p.week.map((hit, i) => {
    const d = new Date(Date.parse(state.today + "T12:00:00Z") + (i - 6) * 864e5);
    return `<span><i class="${hit ? "hit" : ""}"></i>${i === 6 ? "Today" : d.toLocaleDateString("en", { weekday: "short", timeZone: "UTC" })}</span>`;
  }).join("")}</div>`;
}
function person(p, mine) {
  const done = state.challenges.filter((c) => amountOf(p.id, c) >= c.target).length;
  return `<article class="card person ${mine ? "mine" : ""}"><div class="row"><div class="grow"><h2>${mine ? "You" : esc(p.name)}</h2>
    <p class="soft">${streakText(p.streak)}, ${done} of ${state.challenges.length} done today</p></div>
    ${mine ? "" : `<button class="icon" data-do="remove-friend" data-id="${p.id}" aria-label="Remove ${esc(p.name)}">${bin}</button>`}</div>${week(p)}</article>`;
}
function friends() {
  const n = state.friends.length;
  return `<header class="top"><div class="inner"><h1>Friends</h1><p>${n ? `${n} ${n === 1 ? "friend" : "friends"}` : "Invite someone to get started"}</p></div></header><main>
    ${n ? person(state.me, true) + [...state.friends].sort((a, b) => b.streak - a.streak).map((f) => person(f)).join("") : ""}
    <div class="card"><h2>Add a friend</h2><p class="soft">Send your invite link, or read out your code:</p><p class="num code">${state.me.code}</p>
      <div class="pair"><button class="plain" data-do="add-friend">Enter a code</button><button class="main" data-do="invite">Send invite</button></div></div></main>`;
}

function me() {
  const m = state.me, sw = (name, text, on) => `<label class="switch">${text}<input type="checkbox" role="switch" name="${name}" ${on ? "checked" : ""}></label>`;
  const blocked = canPush() && Notification.permission === "denied";
  return `<header class="top"><div class="inner"><h1>${esc(m.name)}</h1><p>${streakText(m.streak)}</p></div></header><main>
    <form class="card" data-form="settings" data-auto>
      <h2>Notifications</h2>
      ${!canPush() ? `<p>This browser can't show notifications. Open RepQuest in Chrome.</p>` : blocked ? `<p>Notifications are blocked. Turn them on for RepQuest in your phone's settings, then come back.</p>`
        : pushOn ? `<button type="button" class="plain" data-do="push-test">Send a test</button>` : `<button type="button" class="main" data-do="push-on">Turn on for this phone</button>`}
      <div>${sw("nFriend", "A friend finishes a challenge", m.nFriend)}${sw("nRemind", "Daily reminder", m.nRemind)}${sw("nStreak", "My streak is about to end (8 pm)", m.nStreak)}</div>
      <label class="field">Remind me at<input type="time" name="remindAt" value="${m.remindAt}" required></label>
      <label class="field">Your name<input name="name" maxlength="24" value="${esc(m.name)}" required></label></form>
    <div class="card"><h2>Moving to another phone?</h2><p class="soft">Your backup code signs you in there. Keep it private.</p><button class="plain wide" data-do="backup">Show backup code</button></div>
    <button class="link" data-do="delete">Delete my account</button></main>`;
}

// ---- Sheets ----
function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); }
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
const cancel = `<button type="button" class="plain" data-do="close">Cancel</button>`;
function ask(heading, body, yes, work) {
  openSheet(`<form><h2>${heading}</h2><p class="soft">${body}</p><div class="pair">${cancel}<button class="main">${yes}</button></div></form>`);
  $("form", sheet).onsubmit = async (e) => { e.preventDefault(); if (await attempt(e.submitter, work)) sheet.close(); };
}
function codeSheet(heading, body, label, form, value = "") {
  openSheet(`<form data-form="${form}"><h2>${heading}</h2><p class="soft">${body}</p>
    <label class="field">${label}<input name="code" required autocapitalize="characters" autocomplete="off" spellcheck="false" value="${esc(value)}"></label>
    <div class="pair">${cancel}<button class="main">Continue</button></div></form>`);
}

// ---- Logging progress. Quick taps are saved together. ----
function add(id, by) {
  const c = state.challenges.find((x) => x.id === id);
  if (!c) return;
  const now = amountOf(state.me.id, c);
  const amount = by === "all" ? Math.max(c.target, now) : Math.max(0, Math.round((now + Number(by)) * 100) / 100);
  clearTimeout(pending.get(id)?.timer);
  pending.set(id, { amount, day: state.today, timer: setTimeout(() => save(id), 700) });
  if (amount >= c.target && now < c.target) navigator.vibrate?.(60);
  render();
}
async function save(id, extra) {
  const p = pending.get(id);
  if (!p) return;
  clearTimeout(p.timer);
  let failed;
  try { await api("log", { id, amount: p.amount, day: p.day }, extra); } catch (e) { failed = e; }
  if (pending.get(id) !== p) return; // tapped again meanwhile; that save will follow
  if (failed) { pending.delete(id); toast(`Not saved. ${failed.message}`); render(); if (failed.status) refresh().catch(() => {}); return; }
  try { state = await api("state"); } catch { // saved, but couldn't reload: keep the new number on screen
    state.progress = state.progress.filter((x) => !(x.user === state.me.id && x.challenge === id));
    state.progress.push({ user: state.me.id, challenge: id, amount: p.amount });
  }
  if (pending.get(id) === p) pending.delete(id);
  if (tab !== "me") render();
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
}

// ---- Buttons ----
const doing = {
  close: () => sheet.close(),
  new: () => openSheet(`<form data-form="challenge"><h2>New challenge</h2>
    <label class="field">What<input name="title" maxlength="40" required placeholder="Push-ups" autocomplete="off"></label>
    <div class="pair"><label class="field">Goal<input name="target" inputmode="decimal" required placeholder="50" autocomplete="off"></label>
    <label class="field">Unit<select name="unit"><option>reps</option><option>min</option><option>sec</option><option>km</option><option>steps</option><option>rounds</option></select></label></div>
    <fieldset class="choose"><legend>When</legend>${[["today", "Today"], ["tomorrow", "Tomorrow"], ["daily", "Every day"]].map(([v, t], i) => `<label><input type="radio" name="when" value="${v}" ${i ? "" : "checked"}>${t}</label>`).join("")}</fieldset>
    <div class="pair">${cancel}<button class="main">Add challenge</button></div></form>`),
  "remove-challenge": (b) => {
    const c = [...state.challenges, ...state.upcoming].find((x) => x.id === Number(b.dataset.id));
    ask(`Remove ${esc(c.title)}?`, "It disappears for your friends too. Streaks stay as they are.", "Remove", async () => { await api("challenge/remove", { id: c.id }); await refresh(); });
  },
  "remove-friend": (b) => {
    const f = state.friends.find((x) => x.id === Number(b.dataset.id));
    ask(`Remove ${esc(f.name)}?`, "You won't see each other's progress or challenges any more.", "Remove", async () => { await api("friend/remove", { id: f.id }); await refresh(); });
  },
  "add-friend": () => codeSheet("Add a friend", "Ask for the code on their Friends page.", "Friend's code", "friend"),
  restore: () => codeSheet("Welcome back", "Enter the backup code from your other phone.", "Backup code", "restore"),
  async invite() {
    const url = `${location.origin}/?add=${state.me.code}`;
    if (navigator.share) return navigator.share({ title: "RepQuest", text: "Join my workout challenges on RepQuest", url }).catch(() => {});
    try { await navigator.clipboard.writeText(url); toast("Invite link copied"); } catch { toast(url); }
  },
  async install() { const p = installPrompt; installPrompt = null; await p.prompt(); render(); },
  "skip-push": () => { store.set("skipPush", "1"); render(); },
  "push-on": (b) => attempt(b, async () => {
    if ((await Notification.requestPermission()) !== "granted") { render(); throw new Error("Notifications are off. You can turn them on later under Me."); }
    try { await subscribe(); } catch (e) { throw e.status ? e : new Error("This phone couldn't turn on notifications. Check that Chrome is up to date."); }
    render(); toast("Notifications are on");
  }),
  "push-test": (b) => attempt(b, async () => { await api("push/test"); toast("Test sent"); }),
  backup: () => openSheet(`<form method="dialog"><h2>Backup code</h2><p class="num code">${token.match(/.{1,5}/g).join("-")}</p><p class="soft">Anyone with this code can use your account.</p><button class="main">Close</button></form>`),
  delete: () => ask("Delete your account?", "Your progress, streak and challenges are erased for good.", "Delete", async () => { await pushOff(); await api("delete"); signOut(); }),
};
function signOut() { token = state = null; pushOn = false; tab = "today"; for (const k of ["token", "state", "skipPush"]) store.set(k, null); render(); }

document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; render(); scrollTo(0, 0); }
  else if (b.dataset.add) add(Number(b.dataset.id), b.dataset.add);
  else if (b.dataset.do) doing[b.dataset.do](b);
});

const forms = {
  async join(d) { token = (await api("join", { name: d.name, tz: Intl.DateTimeFormat().resolvedOptions().timeZone })).token; store.set("token", token); await enter(); },
  async restore(d) {
    const old = token; token = d.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    try { state = await api("state"); } catch (e) { token = old; throw e; }
    store.set("token", token); sheet.close(); await enter();
  },
  async challenge(d) { await api("challenge", { ...d, target: d.target.replace(",", ".") }); sheet.close(); await refresh(); },
  async friend(d) { const { name } = await api("friend", d); sheet.close(); await refresh(); toast(`You and ${name} are connected`); },
};
document.addEventListener("submit", (e) => {
  const f = e.target;
  if (!f.dataset.form) return;
  e.preventDefault();
  if (forms[f.dataset.form]) attempt(e.submitter, () => forms[f.dataset.form](Object.fromEntries(new FormData(f))));
});
document.addEventListener("change", (e) => {
  const f = e.target.closest("[data-auto]");
  if (!f || !f.reportValidity()) return;
  const d = { name: f.name.value, remindAt: f.remindAt.value, nFriend: f.nFriend.checked, nRemind: f.nRemind.checked, nStreak: f.nStreak.checked };
  attempt(null, async () => { await api("settings", d); Object.assign(state.me, d); $("header h1").textContent = d.name.trim(); toast("Saved"); });
});

// ---- Starting up ----
async function enter() {
  try { await refresh(); } catch (e) {
    if (e.status === 401) { signOut(); toast("This account no longer exists."); return; }
    toast(e.message); render();
  }
  if (invite && state) { const code = invite; invite = null; if (code !== state.me.code) codeSheet("Add this friend?", "You'll see each other's challenges and progress.", "Friend's code", "friend", code); }
  if (canPush() && Notification.permission === "granted" && state) {
    const reg = await navigator.serviceWorker.ready;
    if (await reg.pushManager.getSubscription()) { await subscribe().catch(() => {}); render(); }
  }
}
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; if (state && tab === "today") render(); });
addEventListener("appinstalled", () => { installPrompt = null; if (state && tab === "today") render(); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) for (const id of pending.keys()) save(id, { keepalive: true });
  else if (token) refresh().catch(() => {});
});
setInterval(() => { if (token && state && !document.hidden && !sheet.open) refresh().catch(() => {}); }, 20000);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
if (token) try { state = JSON.parse(store.get("state")); } catch { /* start fresh */ }
render();
if (token) enter();
