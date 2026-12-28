// Everything that is drawn rather than written: avatars, flames, gauges, icons and confetti.
const line = (d) => `<svg viewBox="0 0 24 24" class="ico" aria-hidden="true">${d}</svg>`;
export const icon = {
  today: line(`<path d="M4.5 17.5a9 9 0 1 1 15 0M12 14l4-5"/><circle cx="12" cy="14.5" r="1.5"/>`),
  ranks: line(`<path d="M9 20V5h6v15M9 11H3.5v9h17v-6H15"/>`),
  friends: line(`<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2.200.800 3.500 2.700 3.500 5.500"/>`),
  profile: line(`<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/>`),
  dots: line(`<g fill="currentColor" stroke="none"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></g>`),
  close: line(`<path d="M6 6l12 12M18 6L6 18"/>`),
  send: line(`<path d="M4 12l16-8-6 16-3-7z"/>`),
  chat: line(`<path d="M4 5h16v11H10l-5 4v-4H4z"/>`),
  pin: line(`<path d="M9 3h6l-1 7 4 4H6l4-4zM12 14v7"/>`),
  grip: line(`<path d="M5 8h14M5 12h14M5 16h14"/>`),
  plus: line(`<path d="M12 5v14M5 12h14"/>`),
  edit: line(`<path d="M4 20l1-4L16 5l3 3L8 19z"/>`),
  moon: line(`<path d="M19 14.500A8 8 0 0 1 9.500 5 8 8 0 1 0 19 14.500z"/>`),
  check: line(`<path d="M5 12.500l4.500 4.500L19 7.500"/>`),
};
export const coin = `<svg viewBox="0 0 24 24" class="coin" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#e9a400"/><circle cx="12" cy="12" r="8.200" fill="#ffd23e"/><path d="M13.500 5.500L8 13h3.500l-1 5.500L16 11h-3.500z" fill="#9a6200"/></svg>`;

// ---- Flames: they grow with the streak ----
const FIRE = {
  orange: ["#ff4d1c", "#ff9a1f", "#ffe26b"], green: ["#0c9c3d", "#5fe04a", "#e6ff8a"], blue: ["#1c63ff", "#38b6ff", "#d3f6ff"],
  violet: ["#7a2cf5", "#c266ff", "#ffd6ff"], gold: ["#c98500", "#ffc62b", "#fff6c2"],
};
export function flame(n, color = "orange", size = 40) {
  const [a, b, c] = FIRE[color] ?? FIRE.orange;
  if (!n) return `<svg class="flame out" viewBox="0 0 40 48" style="height:${size}px" aria-hidden="true"><path d="M20 6c3 8 12 13 12 24a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 3-4 4-10 3-18z"/></svg>`;
  const s = Math.min(1, 0.55 + Math.log10(n + 1) * 0.27); // day 1 is a spark, day 45 is full size
  const sparks = n >= 7 ? `<circle class="spark" cx="9" cy="16" r="1.600" fill="${b}"/><circle class="spark two" cx="32" cy="13" r="1.300" fill="${c}"/>` : "";
  const twin = n >= 30 ? `<path class="lick two" fill="${a}" d="M8 22c-5 5-7 9-5 15 1 4 5 7 9 8zM32 20c5 6 7 11 5 17-1 4-5 7-9 8z"/>` : "";
  return `<svg class="flame" viewBox="0 0 40 48" style="height:${size}px" aria-hidden="true"><g transform="translate(20 47) scale(${s.toFixed(3)}) translate(-20 -47)">
    ${twin}<path class="lick" fill="${a}" d="M20 1c3 10 15 16 15 29a15 16 0 0 1-30 0c0-8 5-11 6-17 4 2 5 5 5 9 4-5 5-13 4-21z"/>
    <path class="lick two" fill="${b}" d="M20 15c2 7 10 10 10 19a10 11 0 0 1-20 0c0-5 3-7 4-11 3 2 3 4 3 6 2-3 3-8 3-14z"/>
    <path class="lick" fill="${c}" d="M20 28c1 4 5 6 5 10a5 6 0 0 1-10 0c0-4 4-5 5-10z"/></g>${sparks}</svg>`;
}

// ---- Gauge: two thirds of a circle, open at the bottom ----
const spot = (r, deg) => [100 + r * Math.cos((deg * Math.PI) / 180), 100 + r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(2)).join(" ");
const arc = (r) => `M${spot(r, 150)}A${r} ${r} 0 1 1 ${spot(r, 30)}`;
export const gauge = (id, pct) => `<svg class="gauge" viewBox="6 6 188 152" aria-hidden="true">
  <path class="ticks" d="${arc(70)}" pathLength="100"/><path class="track" d="${arc(86)}" pathLength="100"/>
  <path class="fill" data-gauge="${id}" data-pct="${pct.toFixed(1)}" d="${arc(86)}" pathLength="100"/></svg>`;

// ---- Default avatars: a dozen gym monsters ----
const LOOKS = [
  ["#c9f73a", "#0a8f4b", 2, 0, 0], ["#ffb42e", "#d6401a", 1, 1, 1], ["#9be7ff", "#2456c9", 2, 2, 2], ["#ffd0ea", "#b0268a", 3, 0, 3],
  ["#1f3b2c", "#7bea5a", 1, 2, 1], ["#d8c8ff", "#6236d9", 2, 1, 0], ["#ffe773", "#14724a", 3, 2, 2], ["#ff9d7a", "#7a1f3d", 2, 0, 1],
  ["#bff3dc", "#0b7f86", 1, 0, 3], ["#2b2350", "#ffb42e", 2, 1, 2], ["#ffd9b0", "#c2410c", 3, 1, 0], ["#e3f2e6", "#22332a", 2, 2, 3],
];
export const AVATARS = LOOKS.length;
export function monster(i) {
  const [bg, body, eyes, mouth, top] = LOOKS[i % LOOKS.length];
  const xs = { 1: [32], 2: [24, 40], 3: [20, 32, 44] }[eyes], r = eyes === 1 ? 8 : eyes === 2 ? 6 : 4.5;
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${bg}"/>
    ${[`<path d="M16 24L12 9l12 8zM48 24l4-15-12 8z" fill="${body}"/>`, `<path d="M32 20V8" stroke="${body}" stroke-width="4"/><circle cx="32" cy="7" r="4.500" fill="${body}"/>`,
      `<circle cx="15" cy="21" r="7" fill="${body}"/><circle cx="49" cy="21" r="7" fill="${body}"/>`, `<path d="M20 20l3-11 6 8 3-11 3 11 6-8 3 11z" fill="${body}"/>`][top]}
    <path d="M10 64V36a22 21 0 0 1 44 0v28z" fill="${body}"/><path d="M10.500 30q21.500-9 43 0l.5 5.500q-22-8.500-44 0z" fill="#fff" opacity=".92"/>
    ${xs.map((x) => `<circle cx="${x}" cy="40" r="${r}" fill="#fff"/><circle cx="${x + 1}" cy="41" r="${r * 0.5}" fill="#101c15"/>`).join("")}
    ${[`<path d="M23 51q9 8 18 0z" fill="#101c15"/>`, `<path d="M23 53h18" stroke="#101c15" stroke-width="3" stroke-linecap="round"/><path d="M27 53v4h4v-4z" fill="#fff"/>`,
      `<path d="M22 50h20v5q-10 5-20 0z" fill="#101c15"/><path d="M25 50h14v2.500H25z" fill="#fff"/>`][mouth]}</svg>`;
}

const METAL = [["#7d9486", "#c5d3ca"], ["#a4591f", "#e9a068"], ["#75868f", "#dbe6ec"], ["#bd8500", "#ffdc5c"], ["#1d8f93", "#8ff0ea"], ["#3560e0", "#a5c6ff"], ["#8a24d6", "#ff9df2"]];
export const emblem = (i) => `<svg class="emblem" viewBox="0 0 40 44" aria-hidden="true"><path d="M20 1l17 7v15c0 10-7 16-17 20C10 39 3 33 3 23V8z" fill="${METAL[i][0]}"/>
  <path d="M20 5.500l13 5.300V23c0 7.600-5.200 12.300-13 15.600C12.200 35.300 7 30.600 7 23V10.800z" fill="${METAL[i][1]}"/>
  <path d="${i < 1 ? "M13 22h14" : i < 4 ? Array.from({ length: i }, (_, k) => `M12 ${25 + k * 5 - i * 2.5}l8-6 8 6`).join("") : "M20 12l3 6.500 7 .8-5.200 4.700 1.500 7L20 27.500 13.700 31l1.500-7L10 19.300l7-.8z"}" fill="${i > 3 ? METAL[i][0] : "none"}" stroke="${METAL[i][0]}" stroke-width="${i > 3 ? 0 : 3.5}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// ---- Confetti ----
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export function confetti() {
  if (calm()) return;
  const canvas = Object.assign(document.createElement("canvas"), { className: "confetti", width: innerWidth, height: innerHeight });
  // A popover sits above open sheets, which nothing else can.
  canvas.popover = "manual"; document.body.append(canvas); canvas.showPopover?.();
  const g = canvas.getContext("2d"), colors = ["#2fe373", "#c9f73a", "#ffd23e", "#ff7a2f", "#ffffff", "#5b8def"];
  const bits = Array.from({ length: 150 }, (_, i) => {
    const left = i % 2, angle = (left ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.9, speed = 9 + Math.random() * 13;
    return { x: left ? 0 : innerWidth, y: innerHeight * 0.72, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, w: 5 + Math.random() * 7, h: 8 + Math.random() * 8, a: Math.random() * 6, s: (Math.random() - 0.5) * 0.35, c: colors[i % colors.length] };
  });
  let last = performance.now(), age = 0;
  const frame = (now) => {
    const dt = Math.min(3, (now - last) / 16.7); last = now; age += dt;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const b of bits) {
      b.vy += 0.32 * dt; b.vx *= 0.985 ** dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.s * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.a * 2)); g.globalAlpha = Math.max(0, Math.min(1, (190 - age) / 40)); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore();
    }
    if (age < 190) requestAnimationFrame(frame); else canvas.remove();
  };
  requestAnimationFrame(frame);
}

// ---- Logo: plates standing on the floor and climbing into an R. The same shape is in icons/logo.svg ----
export const logo = (size) => `<svg class="logo" viewBox="-50 -33.2 100 66.4" height="${size}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M-43.7 7.2L-33.8 7.2L-39.2 32.2L-49.0 32.2ZM-25.2 -12.5L-14.5 -12.5L-24.0 32.2L-34.7 32.2ZM-5.8 -32.2L36.2 -32.2L49.0 -12.5L27.8 7.2L0.6 7.2L-4.8 32.2L-19.5 32.2ZM5.9 -17.9L3.6 -7.2L25.1 -7.2L30.9 -12.5L27.3 -17.9ZM5.4 11.6L23.3 11.6L37.7 32.2L18.9 32.2Z"/></svg>`;
