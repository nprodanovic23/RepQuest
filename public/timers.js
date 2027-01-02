// Stopwatch and tap counter. Both fill the whole screen and give back how much was done.
import { lapColor as lap, icon } from "./art.js";

const full = Object.assign(document.createElement("dialog"), { id: "full" });
document.body.append(full);
const buzz = (p) => navigator.vibrate?.(p);
let stop = null, awake = null;
full.addEventListener("close", () => { endRest?.(); stop?.(); stop = null; awake?.release?.().catch(() => {}); awake = null; full.innerHTML = ""; });
async function open(html, color) {
  full.dataset.theme = "dark"; full.dataset.accent = document.documentElement.dataset.accent;
  full.innerHTML = html; full.firstElementChild.dataset.color = color || "green";
  if (!full.open) full.showModal();
  if (!awake) awake = await navigator.wakeLock?.request("screen").catch(() => null) ?? null; // the screen stays on while this is open
  if (!full.open) { awake?.release?.().catch(() => {}); awake = null; }
}
// Phones let the screen sleep again after switching to another app, so ask once more on the way back.
document.addEventListener("visibilitychange", async () => { if (!document.hidden && full.open) awake = await navigator.wakeLock?.request("screen").catch(() => null) ?? null; });
export const isFull = () => full.open;
const pad = (n) => String(n).padStart(2, "0");
export const clock = (ms) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600); return `${h ? `${h}:${pad(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${pad(s % 60)}`; };
const $ = (s) => full.querySelector(s);
const top = (title, goal) => `<div class="cap"><span>${title}<b>${goal}</b></span><button type="button" class="restbtn" data-rest>Rest</button><button type="button" class="icon" data-x aria-label="Close">${icon.close}</button></div>`;

// ---- The rest between two sets: counts down on top of the stopwatch or the counter, which keep what they have ----
const RESTS = [30, 60, 90, 120, 180];
let tone = null;
const beep = (hz, sec) => { try { const o = tone.createOscillator(), g = tone.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(0.25, tone.currentTime); g.gain.exponentialRampToValueAtTime(0.001, tone.currentTime + sec); o.connect(g).connect(tone.destination); o.start(); o.stop(tone.currentTime + sec); } catch { /* no sound on this phone */ } };
let endRest = null;
function rest(set) {
  endRest?.();
  // Phones only allow sound that starts with a tap, and this is one.
  try { tone ??= new AudioContext(); tone.resume?.(); } catch { tone = null; }
  const stored = Number(localStorage.getItem("rest")), box = Object.assign(document.createElement("div"), { className: "resting" }), q = (s) => box.querySelector(s);
  let long = RESTS.includes(stored) ? stored : 60, ends = 0, total = 0, last = -1, timer = 0;
  box.innerHTML = `<div class="full"><div class="cap"><span>Rest<b>After set ${set}</b></span><button type="button" class="icon" data-off aria-label="Back">${icon.close}</button></div>
    <div class="ringbox"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="rt" cx="100" cy="100" r="88" pathLength="60"/><circle class="rr" cx="100" cy="100" r="88" pathLength="100"/></svg><span class="mid2" role="timer"><span class="num" data-left></span></span></div>
    <div class="restpick" role="group" aria-label="How long">${RESTS.map((s) => `<button type="button" class="plain" data-sec="${s}">${clock(s * 1000)}</button>`).join("")}</div>
    <div class="pair"><button type="button" class="plain" data-more>+15 sec</button><button type="button" class="main" data-off>Skip</button></div></div>`;
  full.append(box);
  const close = endRest = () => { clearInterval(timer); endRest = null; box.remove(); full.querySelector("[data-tap], [data-go]")?.focus(); };
  const draw = () => {
    const ms = Math.max(0, ends - Date.now()), left = Math.ceil(ms / 1000);
    q(".rr").style.cssText = `stroke-dasharray:${(ms / total) * 100} 200;opacity:${ms ? 1 : 0}`;
    if (left === last) return;
    last = left; q("[data-left]").textContent = left ? clock(left * 1000) : "Go!";
    if (left && left <= 3) { buzz(40); beep(660, 0.12); }
    if (!left) { clearInterval(timer); buzz([120, 80, 120, 80, 240]); beep(990, 0.6); q("[data-more]").hidden = true; q(".pair").classList.add("solo"); q(".main").textContent = `Start set ${set + 1}`; box.classList.add("over"); }
  };
  const start = (sec) => { clearInterval(timer); long = sec; total = sec * 1000; ends = Date.now() + total; last = -1; box.classList.remove("over"); q("[data-more]").hidden = false; q(".pair").classList.remove("solo"); q(".main").textContent = "Skip"; for (const b of box.querySelectorAll("[data-sec]")) b.setAttribute("aria-pressed", Number(b.dataset.sec) === long); timer = setInterval(draw, 100); draw(); };
  box.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if ("off" in b.dataset) return close();
    if (b.dataset.sec) { localStorage.setItem("rest", b.dataset.sec); return start(Number(b.dataset.sec)); }
    ends += 15000; total = Math.max(total, ends - Date.now()); draw();
  };
  start(long); q(".main").focus();
}

// goal and done are in seconds, per is how many seconds one unit has. save gets the time from this round, in units, and returns false if it didn't work.
export function stopwatch({ title, color, goal, done, unit, per, save }) {
  let sets = 0, mode = "idle", began = 0, ms = 0, timer = 0, round = -1;
  open(`<div class="full watch idle">${top(title, `Goal ${clock(goal * 1000)}${done ? `, ${clock(done * 1000)} done` : ""}`)}
    <button type="button" class="ringbox" data-go aria-label="Start or stop"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="rt" cx="100" cy="100" r="88" pathLength="60"/><circle class="ru" cx="100" cy="100" r="88"/><circle class="rg" cx="100" cy="100" r="88" pathLength="100"/><circle class="rf" cx="100" cy="100" r="88" pathLength="100"/></svg>
      <span class="mid2" aria-live="off"><span class="num" data-t>0:00</span><span class="cs num" data-cs>.00</span></span></button>
    <p class="hint" data-hint role="status">Tap to start</p><div class="pair" data-end hidden><button type="button" class="plain" data-again>Try again</button><button type="button" class="main" data-log></button></div></div>`, color);
  const box = $(".full"), put = (s, t) => { const e = $(s); if (e && e.textContent !== t) e.textContent = t; };
  const show = () => {
    const at = done + ms / 1000, laps = Math.floor(at / goal + 1e-9), part = (at / goal - laps) * 100, exact = laps > 0 && part < 1e-6;
    put("[data-t]", clock(ms)); put("[data-cs]", `.${pad(Math.floor(ms / 10) % 100)}`);
    const n = exact ? laps - 1 : laps, len = exact ? 100 : part;
    $(".rf").style.cssText = `stroke:${lap(n)};stroke-dasharray:${len} 200;opacity:${len > 0.05 ? 1 : 0}`;
    $(".rg").style.cssText = `stroke-dasharray:${len} 200;opacity:${n > 0 && len > 0.05 ? 1 : 0}`;
    $(".ru").style.cssText = `stroke:${lap(n - 1)};opacity:${n > 0 ? 1 : 0}`;
    if (laps !== round) { if (round >= 0 && mode === "run" && laps > round) buzz([60, 50, 120]); round = laps; }
    if (mode === "run") put("[data-hint]", laps < 1 ? "Tap to stop" : `Goal reached, +${clock((at - goal) * 1000)}. Tap to stop`);
  };
  const go = (next) => { mode = next; box.className = `full watch ${next}`; };
  const run = () => { clearInterval(timer); go("run"); began = Date.now(); buzz(80); timer = setInterval(() => { ms = Date.now() - began; show(); }, 40); show(); };
  const tap = () => {
    if (mode === "count") return run(); // a second tap skips the countdown
    if (mode === "run") {
      ms = Date.now() - began; clearInterval(timer); show(); go("done"); buzz(120);
      const sec = Math.floor(ms / 1000), value = per > 1 ? Math.round((ms / 1000 / per) * 100) / 100 : sec;
      put("[data-hint]", "Stopped"); $("[data-end]").hidden = false; const b = $("[data-log]"); b.textContent = `Log ${value} ${unit}`; b.disabled = !value; b.onclick = async () => { b.disabled = true; if ((await save(value)) !== false) full.close(); else b.disabled = false; };
      return;
    }
    if (mode !== "idle") return;
    let n = 3; go("count"); put("[data-t]", "3"); put("[data-hint]", "Tap again to start right away"); buzz(30);
    timer = setInterval(() => { if (--n) { put("[data-t]", String(n)); buzz(30); } else run(); }, 1000);
  };
  stop = () => clearInterval(timer);
  $("[data-rest]").onclick = () => rest(++sets);
  $("[data-go]").onclick = tap; $("[data-x]").onclick = () => full.close();
  $("[data-again]").onclick = () => { ms = 0; round = -1; $("[data-end]").hidden = true; go("idle"); show(); put("[data-hint]", "Tap to start"); };
  show(); $("[data-go]").focus();
}

// most: counting stops there, for challenges where nobody can do more than the goal.
// The whole screen counts, with as many fingers as you like. Only touches almost at the same moment are one, because that's one hand landing with several fingers.
export function counter({ title, color, goal, done, unit, save, most = Infinity }) {
  let n = 0, last = 0, pace = 0, sets = 0;
  const blocks = Math.min(30, Math.max(1, Math.ceil(goal)));
  open(`<div class="full taps">${top(title, `Goal ${goal}${done ? `, ${done} done` : ""}`)}<span class="fill1"></span><span class="fill2"></span>
    <button type="button" class="pad" data-tap aria-label="Count one"><span class="num huge" data-n>0</span></button>
    <span class="reps" style="--n:${blocks}">${"<i></i>".repeat(blocks)}</span><p class="hint" data-hint role="status"></p><div class="pair"><button type="button" class="plain" data-less>One less</button><button type="button" class="main" data-log></button></div></div>`, color);
  const bars = full.querySelectorAll(".reps i"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const draw = () => {
    const at = done + n, laps = Math.floor(at / goal), exact = laps > 0 && at % goal === 0, k = exact ? laps - 1 : laps, part = exact ? 100 : ((at / goal) % 1) * 100;
    const num = $("[data-n]"); num.textContent = n; if (n && !still) num.animate([{ transform: "scale(1.1)" }, { transform: "none" }], { duration: 110, easing: "ease-out" });
    num.style.fontSize = n > 99 ? "min(44vw, 11rem)" : "";
    $(".fill1").style.cssText = `background:${lap(k - 1)};transform:translateY(${k > 0 ? 0 : 100}%)`; $(".fill2").style.cssText = `background:${lap(k)};transform:translateY(${100 - part}%)`; $(".fill2").classList.toggle("edge", k > 0);
    bars.forEach((b, i) => b.classList.toggle("on", i < Math.round((part / 100) * blocks)));
    $("[data-hint]").textContent = !n && !done ? "Phone on the floor, touch it anywhere" : at < goal ? `${goal - at} to go${pace ? `, one every ${pace.toFixed(1)} sec` : ""}` : at >= most ? "That's today's number. Log it!" : at > goal ? `${at - goal} over your goal` : "Goal reached. Keep going?";
    $("[data-less]").disabled = $("[data-log]").disabled = !n; $("[data-log]").textContent = `Log ${n} ${unit}`;
  };
  $("[data-tap]").onpointerdown = (e) => {
    e.preventDefault(); const now = e.timeStamp;
    if (now - last < 60 || done + n >= most) return;
    if (last && now - last < 20000) { const gap = (now - last) / 1000; pace = pace ? pace * 0.6 + gap * 0.4 : gap; }
    last = now; n++; const at = done + n; buzz(at === goal ? [60, 50, 120] : 14); draw();
  };
  $("[data-tap]").onkeydown = (e) => { if ([" ", "Enter"].includes(e.key) && !e.repeat) { e.preventDefault(); if (done + n < most) n++; draw(); } };
  $("[data-rest]").onclick = () => { last = 0; rest(++sets); }; // the pause isn't part of the pace
  $("[data-less]").onclick = () => { n = Math.max(0, n - 1); draw(); };
  $("[data-x]").onclick = () => full.close();
  $("[data-log]").onclick = async (e) => { e.currentTarget.disabled = true; if ((await save(n)) !== false) full.close(); else draw(); };
  draw(); $("[data-tap]").focus();
}
