// Everything that is drawn rather than written: avatars, flames, gauges, icons and confetti.
import { iconName } from "./rules.js";

const line = (d) => `<svg viewBox="0 0 24 24" class="ico" aria-hidden="true">${d}</svg>`;
export const icon = {
  today: line(`<path d="M4.5 17.5a9 9 0 1 1 15 0M12 14l4-5"/><circle cx="12" cy="14.5" r="1.5"/>`),
  ranks: line(`<path d="M9 20V5h6v15M9 11H3.5v9h17v-6H15"/>`),
  friends: line(`<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2.200.800 3.500 2.700 3.500 5.500"/>`),
  profile: line(`<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/>`),
  dots: line(`<g fill="currentColor" stroke="none"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></g>`),
  close: line(`<path d="M6 6l12 12M18 6L6 18"/>`),
  reply: line(`<path d="M10 6L4 12l6 6M4.500 12H14q6 0 6 6"/>`),
  smile: line(`<circle cx="12" cy="12" r="9"/><path d="M8.500 14q3.500 3.500 7 0M9 9.500v.1M15 9.500v.1"/>`),
  send: line(`<path d="M4 12l16-8-6 16-3-7z"/>`),
  bell: line(`<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500q2 1.500 4 0"/>`),
  bellOff: line(`<path d="M6 16.500V11a6 6 0 0 1 9.500-4.900M18 11v5.500l1.500 1.500h-13M10 20.500q2 1.500 4 0M4 4l16 16"/>`),
  cloud: line(`<path d="M7 18.500a4.300 4.300 0 0 1-.400-8.600A5.800 5.800 0 0 1 17.600 10a4.300 4.300 0 0 1-.600 8.500zM12 16v-5M9.800 13l2.200-2.200 2.200 2.200"/>`),
  chat: line(`<path d="M4 5h16v11H10l-5 4v-4H4z"/>`),
  pin: line(`<path d="M9 3h6l-1 7 4 4H6l4-4zM12 14v7"/>`),
  grip: line(`<path d="M5 8h14M5 12h14M5 16h14"/>`),
  plus: line(`<path d="M12 5v14M5 12h14"/>`),
  edit: line(`<path d="M4 20l1-4L16 5l3 3L8 19z"/>`),
  moon: line(`<path d="M19 14.500A8 8 0 0 1 9.500 5 8 8 0 1 0 19 14.500z"/>`),
  lock: line(`<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`),
  back: line(`<path d="M14.5 5.500L8 12l6.500 6.500"/>`),
  next: line(`<path d="M9.500 5.500L16 12l-6.500 6.500"/>`),
  info: line(`<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.1"/>`),
  check: line(`<path d="M5 12.500l4.500 4.500L19 7.500"/>`),
};
export const coin = `<svg viewBox="0 0 24 24" class="coin" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#e9a400"/><circle cx="12" cy="12" r="8.200" fill="#ffd23e"/><path d="M13.500 5.500L8 13h3.500l-1 5.500L16 11h-3.500z" fill="#9a6200"/></svg>`;

// ---- Pictograms: exercises, rewards and achievements, all drawn with the same line ----
const G = {
  dumbbell: `<path d="M6.500 6.500v11M3 9.500v5M17.500 6.500v11M21 9.500v5M6.500 12h11"/>`,
  barbell: `<path d="M1.500 12h21M5.500 5.500v13M8.500 8v8M18.500 5.500v13M15.500 8v8"/>`,
  kettlebell: `<path d="M8.500 9.500C6 5.500 8 3 12 3s6 2.500 3.500 6.500M8 9.500h8c3 2.500 3.500 7 1.200 10.200-.300.500-.900.800-1.500.800H8.300c-.600 0-1.200-.300-1.500-.800C4.500 16.500 5 12 8 9.500z"/>`,
  pushup: `<circle cx="19.500" cy="7.500" r="2"/><path d="M2.500 18L16 11v7M8.500 15v3"/>`,
  plank: `<circle cx="19.500" cy="8.500" r="2"/><path d="M2.500 17.500V16L16 12v5.500h4.500"/>`,
  legs: `<circle cx="13" cy="4.500" r="2"/><path d="M19 11h-5.500l-1.500-2-3.500 5.500H15V20M8.500 20H6"/>`,
  bar: `<path d="M3 3.500h18M7.500 3.500V8l4.500 3 4.500-3V3.500M12 11v5l-2.500 5M12 16l2.500 5"/><circle cx="12" cy="6.500" r="1.700"/>`,
  yoga: `<circle cx="12" cy="4.500" r="2"/><path d="M12 8.500V14M12 9.500l-5.500 5M12 9.500l5.500 5M4.500 19.500c3.500-.500 5-5.500 7.500-5.500s4 5 7.500 5.500z"/>`,
  run: `<circle cx="15.500" cy="4.500" r="2"/><path d="M6 11l3-3.500 4.500 1-3 5.500 4 2.500-1 5M9.700 15l-1.400 2.700H4M13.500 8.500l2 3H19"/>`,
  steps: `<path d="M7.200 3.500c2 0 2.800 2 2.800 4.300S9.300 11 7.700 11 5.200 9.800 4.700 8s.300-4.500 2.500-4.500zM5.700 13.500h3.800c.200 2-.500 3.200-1.900 3.200s-2-1.200-1.900-3.200zM16.800 7.500c-2 0-2.800 2-2.800 4.300s.700 3.200 2.300 3.200 2.500-1.200 3-3-.300-4.500-2.500-4.500zM14.500 17.500h3.800c.100 2-.500 3.200-1.900 3.200s-2.100-1.200-1.900-3.200z"/>`,
  shoe: `<path d="M2.500 7v10.500h19V16c0-2.200-2-2.700-4-3.200L11 7 8.500 9.500C6 9.500 4 8.700 2.500 7zM2.500 14.500h13M11.500 12l1.800-1.800"/>`,
  bike: `<circle cx="5.500" cy="16" r="3.700"/><circle cx="18.500" cy="16" r="3.700"/><path d="M5.500 16l3.500-7h6l3.500 7M9 9l3.300 7L15 9l-1-3.500h2.500M7.300 6.500h3"/>`,
  swim: `<circle cx="17.500" cy="8" r="2"/><path d="M3 13.500l5-5.500 3 1 4 4.500M2.500 18c1.600 1.300 3.200 1.300 4.800 0s3.200-1.300 4.700 0 3.200 1.300 4.800 0 3.200-1.300 4.700 0"/>`,
  rope: `<path d="M5 3v5.500M19 3v5.500M5 8.500C5 25 19 25 19 8.500"/><path d="M3.500 3h3M17.500 3h3"/>`,
  jump: `<circle cx="12" cy="5" r="2"/><path d="M12 9v5M12 9.500L6 5M12 9.500L18 5M12 14l-4.500 6.500M12 14l4.500 6.500"/>`,
  mountain: `<path d="M2 19.500L9 6.500l4.200 7.500 2.300-3.500 6.500 9zM6.700 11l2.300 1.700 2.300-1.700"/>`,
  glove: `<path d="M8 16.500V8.500a4.500 4.500 0 0 1 4.500-4.500H14a4.500 4.500 0 0 1 4.500 4.500V12c0 2-1 3.500-2.500 4.500M8 10.500H6.300a2.200 2.200 0 0 0 0 4.400H8M8 16.500h8v4H8zM11.500 9h3.500"/>`,
  target: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>`,
  timer: `<circle cx="12" cy="13.500" r="7.500"/><path d="M12 9.500v4l2.700 1.500M9.500 2.500h5M12 2.500V6"/>`,
  pulse: `<path d="M2 12.500h4.500L9 6l5 12.500 2.500-6H22"/>`,
  clicker: `<path d="M2.500 12.500h8M6.500 8.500v8" stroke-width="2.400"/><path d="M14 8.500l4.500-3.500v14.500M14.500 19.500h8" stroke-width="2.400"/>`,
  bolt: `<path d="M13 2.500L5 13.500h6l-1 8 8.500-11.500h-6.200z"/>`,
  flame: `<path d="M12.500 2.500c.500 4.300 6 6 6 11.700a6.500 6.500 0 0 1-13 0c0-2.700 1.600-4 2.200-6.400 1.500.800 2.300 1.900 2.500 3.200 1.700-2.200 2.600-5 2.300-8.500z"/>`,
  star: `<path d="M12 3l2.700 5.700 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.800z"/>`,
  globe: `<circle cx="12" cy="12" r="9.200"/><path d="M2.800 12h18.400M12 2.800c-6 5.500-6 12.900 0 18.400M12 2.800c6 5.500 6 12.900 0 18.400"/>`,
  trophy: `<path d="M7 3.500h10v5.500a5 5 0 0 1-10 0zM7 5.500H3.500c0 3 1.400 4.700 4 5M17 5.500h3.500c0 3-1.400 4.700-4 5M12 14v3.500M8 20.500h8M9.500 17.500h5v3h-5z"/>`,
  dice: `<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><g fill="currentColor" stroke="none"><circle cx="8.300" cy="8.300" r="1.500"/><circle cx="15.700" cy="8.300" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="8.300" cy="15.700" r="1.500"/><circle cx="15.700" cy="15.700" r="1.500"/></g>`,
  swords: `<path d="M20.500 3.500l-4 .500L6.500 14l3.500 3.500L20 7.500zM4.500 12.500l7 7M7.700 16.300l-4.200 4.200M3.500 3.500l4 .500 2.700 2.700M3.500 3.500l.500 4 2.700 2.700M17.300 13.800l.200.200-3.500 3.500-.200-.200M19.500 12.500l-7 7M16.300 16.300l4.200 4.200"/>`,
  swap: `<path d="M4 8.500h15M15 4.500l4 4-4 4M20 15.500H5M9 11.500l-4 4 4 4"/>`,
  plate: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.500"/><path d="M12 5.500a6.500 6.500 0 0 1 6.500 6.500M12 18.500A6.500 6.500 0 0 1 5.500 12"/>`,
  fog: `<path d="M7 13a4 4 0 0 1-.300-8A5.500 5.500 0 0 1 17 6.500a3.300 3.300 0 0 1 .500 6.500M3.500 16.800h12M18.500 16.800h2M6.500 20.500h13"/>`,
  duck: `<path d="M3.500 13c0 5 3 7.500 8.500 7.500 6 0 8.500-3 8.500-6.500-1.800 0-3.300-.500-4.200-2 1-1 1.500-2.300 1.500-4a4.700 4.700 0 0 0-9.300-.500L4.500 9l3.700 1.500c.300 1.500.800 2 .300 2.500-1.500.500-3 .500-5 0z"/><circle cx="12.500" cy="7" r=".600" fill="currentColor"/>`,
  bomb: `<circle cx="10.500" cy="14" r="7"/><path d="M15.500 9l2-2M17.500 7c0-2 1.500-3 3.500-2.500M7 13a4 4 0 0 1 3-3"/>`,
  feather: `<path d="M4 20.500L15 9.500M7.500 17v-4C7.500 7.500 12 3.500 20.500 3.500c0 8.500-4 13-9.500 13z"/>`,
  bed: `<path d="M3 5v14M3 15.500h18V19M21 15.500V13a4 4 0 0 0-4-4h-6.500v6.500"/><circle cx="6.700" cy="11.500" r="1.800"/>`,
  lifebuoy: `<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M5.600 5.600l3.600 3.600M18.400 5.600l-3.600 3.600M5.600 18.400l3.600-3.600M18.400 18.400l-3.600-3.600"/>`,
  umbrella: `<path d="M3 12.500a9 9 0 0 1 18 0zM12 2v1.500M12 12.500v6a2.200 2.200 0 0 1-4.400 0"/>`,
  shield: `<path d="M12 3l7.500 2.800V12c0 4.500-3 7.500-7.500 9-4.500-1.500-7.500-4.500-7.500-9V5.800z"/>`,
  palette: `<path d="M12 3a9 9 0 0 0 0 18c1.600 0 2.200-1 2.100-2.100-.100-1.200-.500-2 .200-2.700 1-1 2.400-.200 4-.700 1.700-.600 2.700-2.100 2.700-4.200C21 6.700 17 3 12 3z"/><g fill="currentColor" stroke="none"><circle cx="7.500" cy="12" r="1.200"/><circle cx="9.700" cy="7.700" r="1.200"/><circle cx="14.500" cy="7.500" r="1.200"/></g>`,
  flag: `<path d="M5 21.500V3.500M5 4.500c5-2.500 8 2.500 14 0v9.500c-6 2.500-9-2.500-14 0"/>`,
  medal: `<path d="M8.500 10L5 2.500h4.500l2.500 5 2.500-5H19L15.500 10"/><circle cx="12" cy="15" r="6"/><path d="M10.500 14l1.700-1.200V18"/>`,
  columns: `<path d="M3 9l9-5.500L21 9zM5.500 12v5.500M10 12v5.500M14 12v5.500M18.500 12v5.500M3 20.500h18"/>`,
  crown: `<path d="M3.500 18.500L2.500 7l5.500 4.500 4-7 4 7L21.500 7l-1 11.500z"/>`,
  pause: `<circle cx="12" cy="12" r="9.500"/><path d="M9.500 8.500v7M14.500 8.500v7"/>`,
  sad: `<circle cx="12" cy="12" r="9"/><path d="M8.500 16.500c2-2 5-2 7 0M8.500 9.500v.500M15.500 9.500v.500"/>`,
  calendar: `<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 2.500V6M16 2.500V6M8.500 15l2.500 2.300 4.500-4.300"/>`,
  sunrise: `<path d="M6.500 16.500a5.500 5.500 0 0 1 11 0M2.500 16.500h19M6 20.500h12M12 3v4M9.700 5L12 2.700 14.300 5M4.500 9.500l1.500 1.300M19.500 9.500L18 10.800"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300L7 7M17 17l1.700 1.700M5.300 18.700L7 17M17 7l1.700-1.700"/>`,
  moon: `<path d="M19.500 14.500A8.500 8.500 0 0 1 9.500 4.500a8.500 8.500 0 1 0 10 10z"/>`,
  mail: `<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="M3.500 7l8.500 6.500L20.500 7"/>`,
  megaphone: `<path d="M4 9.500v5h3.500l9.500 4.500V5L7.500 9.500zM8 14.500l1 5.500h2.500l-1-4.200M20 10v4"/>`,
  users: `<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2.200.800 3.500 2.700 3.500 5.500"/>`,
  map: `<path d="M3 6l6-2.500 6 2.500 6-2.500V18l-6 2.500-6-2.500-6 2.500zM9 3.500V18M15 6v14.500"/>`,
  rocket: `<path d="M9 15c-1-5 2-10.500 10.500-12C20 11.500 14 15 9 15zM9.500 10H6l-2.500 3.500L9 15l1.500 5.500L14 18v-3.500M6.500 17.500L3.500 20.500"/><circle cx="14" cy="9" r="1.500"/>`,
  layers: `<path d="M12 3l9 4.500-9 4.500-9-4.500zM3 12l9 4.500 9-4.500M3 16.500L12 21l9-4.500"/>`,
  coins: `<circle cx="9" cy="9" r="6"/><path d="M16.500 9.500a6 6 0 1 1-7 7"/><path d="M9 6.500v5"/>`,
  bell: `<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500q2 1.500 4 0"/>`,
  gift: `<path d="M4 11.500h16V20H4zM3 7.500h18v4H3zM12 7.500V20M12 7.500C8 7.500 6.500 3.500 9 3.500s3 4 3 4 .5-4 3-4 1 4-3 4"/>`,
  key: `<circle cx="8" cy="15.500" r="4"/><path d="M11 12.500l8.500-8.500M16 7.500l3 3"/>`,
  out: `<path d="M13.500 4H5.500v16h8M10 12h10.500M17 8.500l3.500 3.500-3.500 3.500"/>`,
  bin: `<path d="M4 6.500h16M9 6.500V4h6v2.500M6 6.500l1 13.500h10l1-13.500M10 10.500v6M14 10.500v6"/>`,
  ruler: `<path d="M2.500 8h19v8h-19zM6.500 8v3.500M10.200 8v3.500M13.800 8v3.500M17.500 8v3.500"/>`,
  scissors: `<circle cx="6" cy="6.500" r="3"/><circle cx="6" cy="17.500" r="3"/><path d="M8.600 8L20.500 18M8.600 16L20.500 6"/>`,
  shirt: `<path d="M8.500 4L3 7l2 4 2-.8V20h10v-9.800l2 .8 2-4-5.500-3q-3.500 3-7 0z"/>`,
  bulletin: `<circle cx="12" cy="12" r="1.500" fill="currentColor" stroke="none"/>`,
};
export const glyph = (name) => line(G[name] ?? G[iconName(name)]).replace("ico", "ico glyph");

// ---- Frames around a profile picture. The color comes from the k- class next to it ----
const circle = (r, w, more = "") => `<circle cx="50" cy="50" r="${r}" stroke-width="${w}" ${more}/>`;
const RINGS = {
  ring: circle(46.8, 4.6),
  thin: circle(44.6, 1.8) + circle(48.6, 1.8),
  dash: circle(46.8, 4.4, `pathLength="72" stroke-dasharray="4 2"`),
  dots: circle(47, 4.8, `pathLength="30" stroke-dasharray="0 1" stroke-linecap="round"`),
  split: circle(46.8, 4.6, `class="lo"`) + circle(46.8, 4.6, `pathLength="4" stroke-dasharray="1 1" transform="rotate(45 50 50)"`),
  ticks: circle(44.5, 1.4) + circle(47.8, 5, `pathLength="60" stroke-dasharray=".3 .7"`),
  arcs: circle(44.6, 1.6, `class="lo"`) + circle(48, 3.6, `pathLength="3" stroke-dasharray=".62 .38" stroke-linecap="round" transform="rotate(-90 50 50)"`),
  gear: circle(45.6, 3.8) + circle(49, 3.4, `pathLength="18" stroke-dasharray=".5 .5"`),
  rays: circle(44.4, 1.6) + circle(48.6, 5.6, `pathLength="24" stroke-dasharray=".16 .84"`) + circle(47, 2.4, `class="lo" pathLength="24" stroke-dasharray=".16 .84" stroke-dashoffset="-.5"`),
  laurel: circle(44.3, 1.4) + Array.from({ length: 8 }, (_, i) => [1, -1].map((s) => `<ellipse cx="50" cy="1.800" rx="2.300" ry="5.200" class="leaf" transform="rotate(${s * (166 - i * 17)} 50 50) rotate(${s * -52} 50 1.800)"/>`).join("")).join(""),
  comet: circle(46.8, 1.4, `class="lo"`) + `<g class="turn">${[1, 0.6, 0.35, 0.18].map((o, i) => circle(46.8, 5 - i * 0.7, `pathLength="100" stroke-dasharray="11 89" stroke-dashoffset="${i * 10.5}" opacity="${o}"`)).join("")}<circle cx="85.900" cy="76.500" r="0"/></g>`,
};
export const ring = ({ style, color }) => (RINGS[style] ? `<svg class="ring k-${color}" viewBox="0 0 100 100" aria-hidden="true">${RINGS[style]}</svg>` : "");

// ---- Profile banners. Four tones of one color, b0 darkest to b3 lightest ----
function dice(seed) { let s = seed; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223), ((s ^ (s >>> 13)) >>> 0) / 4294967296); }
const n1 = (x) => Math.round(x * 10) / 10;
const ridge = (seed, y, rough, step) => { const r = dice(seed); let d = `M0 ${y}`; for (let x = step; x <= 400 + step; x += step) d += `L${n1(x - step * (0.35 + r() * 0.3))} ${n1(y - rough * (0.4 + r() * 0.6))}L${x} ${n1(y - rough * r() * 0.35)}`; return `${d}V110H0z`; };
const wave = (y, h, w, shift) => { let d = `M${-shift} ${y}`; for (let x = -shift; x < 400; x += w) d += `q${w / 4} ${-h} ${w / 2} 0t${w / 2} 0`; return `${d}V110H-${shift}z`; };
const contour = (cx, cy, r, seed) => { const p = Array.from({ length: 36 }, (_, i) => { const a = (i * Math.PI) / 18, k = r * (1 + 0.16 * Math.sin(2 * a + seed) + 0.1 * Math.sin(3 * a + seed * 2) + 0.05 * Math.sin(5 * a)); return `${n1(cx + k * 1.5 * Math.cos(a))} ${n1(cy + k * Math.sin(a))}`; }); return `<path d="M${p.join("L")}z"/>`; };
const PAINT = {
  plain: () => `<path class="b2" d="M0 0h400v110H0z"/>`,
  lanes: () => `<g class="l1" stroke-width="20">${[70, 114, 158, 202, 246].map((r) => `<ellipse cx="300" cy="140" rx="${r * 1.5}" ry="${r}"/>`).join("")}</g><g class="l2" stroke-width="1.500" opacity=".8">${[60, 80, 104, 124, 148, 168, 192, 212, 236].map((r) => `<ellipse cx="300" cy="140" rx="${r * 1.5}" ry="${r}"/>`).join("")}</g>`,
  waves: () => `<path class="b1" opacity=".55" d="${wave(38, 34, 200, 30)}"/><path class="b1" d="${wave(58, 30, 230, 120)}"/><path class="b2" opacity=".75" d="${wave(78, 26, 180, 60)}"/><path class="b2" d="${wave(95, 20, 260, 10)}"/>`,
  peaks: () => `<circle class="b3" cx="292" cy="36" r="17" opacity=".9"/><path class="b1" opacity=".6" d="${ridge(7, 78, 62, 58)}"/><path class="b1" d="${ridge(21, 96, 58, 74)}"/><path class="b2" opacity=".8" d="${ridge(5, 112, 44, 96)}"/>`,
  plates: () => [[48, 88], [150, 62], [226, 44], [286, 30], [330, 20]].map(([x, r], i) => `<circle class="${i % 2 ? "b2" : "b1"}" cx="${x}" cy="62" r="${r}"/><circle class="l3" cx="${x}" cy="62" r="${r * 0.8}" stroke-width="1.500" opacity=".45"/><circle class="b0" cx="${x}" cy="62" r="${Math.max(4, r * 0.16)}"/>`).join(""),
  pulse: () => `<g class="l1" stroke-width="1" opacity=".8">${Array.from({ length: 21 }, (_, i) => `<path d="M${i * 20} 0V110"/>`).join("")}${[10, 30, 50, 70, 90].map((y) => `<path d="M0 ${y}H400"/>`).join("")}</g><path class="l3" stroke-width="3" stroke-linejoin="round" d="M0 56h70l9-12 9 12h16l8 14 14-60 16 84 11-38h40l10-13 11 13h42l8 14 14-56 16 78 11-36h96"/>`,
  court: () => `<path class="b1" d="M0 0h400v110H0z"/><path class="b2" opacity=".55" d="M0 22h84v66H0zM316 22h84v66h-84z"/><g class="l3" stroke-width="2.500"><path d="M200 0v110M0 22h84v66H0M400 22h-84v66h84"/><circle cx="200" cy="55" r="28"/><path d="M84 33a22 22 0 0 1 0 44M316 33a22 22 0 0 0 0 44M0-12c150 10 150 124 0 134M400-12c-150 10-150 124 0 134"/></g>`,
  dots: () => { let o = ""; for (let y = 0; y < 10; y++) for (let x = 0; x < 34; x++) { const r = 5.6 * Math.max(0, (x + y * 0.8) / 38 - 0.12); if (r > 0.4) o += `<circle cx="${x * 12.4 + (y % 2) * 6.2}" cy="${y * 12}" r="${n1(r)}"/>`; } return `<g class="b2">${o}</g>`; },
  topo: () => `<g class="l2" stroke-width="1.400" opacity=".9">${[10, 20, 31, 43, 56, 70, 85, 101].map((r) => contour(105, 48, r, 1.2)).join("")}</g><g class="l3" stroke-width="1.400" opacity=".55">${[8, 17, 27, 38, 50].map((r) => contour(318, 72, r, 3.4)).join("")}</g>`,
  sun: () => `<g class="b2">${[[18, 34], [40, 9], [52, 8], [63, 6.500], [73, 5], [81.500, 3.500]].map(([y, h]) => { const w = (v) => Math.sqrt(Math.max(0, 68 * 68 - (86 - v) ** 2)), a = w(y), b = w(y + h); return `<path d="M${n1(200 - a)} ${y}A68 68 0 0 1 ${n1(200 + a)} ${y}L${n1(200 + b)} ${y + h}H${n1(200 - b)}z"/>`; }).join("")}</g><path class="b1" d="M0 87h400v23H0z"/><path class="l2" stroke-width="1.500" opacity=".7" d="M0 87h400M130 94h140M95 101h210"/>`,
  facets: () => { const r = dice(11), p = Array.from({ length: 5 }, (_, y) => Array.from({ length: 12 }, (_, x) => [n1(x * 40 - 20 + (r() - 0.5) * 24), n1(y * 32 - 10 + (r() - 0.5) * 18)])); let o = ""; const tri = (...t) => { const k = r(); o += `<path class="${k > 0.93 ? "b3" : k > 0.5 ? "b2" : "b1"}" opacity="${n1(0.35 + r() * 0.6)}" d="M${t.map((q) => q.join(" ")).join("L")}z"/>`; }; for (let y = 0; y < 4; y++) for (let x = 0; x < 11; x++) { tri(p[y][x], p[y][x + 1], p[y + 1][x]); tri(p[y][x + 1], p[y + 1][x + 1], p[y + 1][x]); } return o; },
  city: () => { const r = dice(9); let a = "", b = "", w = ""; for (let x = -4; x < 400; ) { const k = 16 + r() * 22, h = 34 + r() * 48; a += `M${n1(x)} 110v${n1(-h)}h${n1(k)}V110z`; x += k + 3; } for (let x = -8; x < 400; ) { const k = 22 + r() * 24, h = 16 + r() * 38; b += `M${n1(x)} 110v${n1(-h)}h${n1(k)}V110z`; for (let y = 110 - h + 6; y < 106; y += 8) for (let i = x + 5; i < x + k - 5; i += 7) if (r() > 0.55) w += `M${n1(i)} ${n1(y)}h3v3.500h-3z`; x += k + 5; } return `<circle class="b2" cx="96" cy="34" r="20" opacity=".7"/><path class="b1" opacity=".65" d="${a}"/><path class="b1" d="${b}"/><path class="b3" opacity=".8" d="${w}"/>`; },
  night: () => { const r = dice(5); return `<g class="b3">${Array.from({ length: 70 }, () => `<circle cx="${n1(r() * 400)}" cy="${n1(r() * 84)}" r="${n1(0.4 + r() * r() * 1.7)}" opacity="${n1(0.3 + r() * 0.7)}"/>`).join("")}</g><path class="b2" d="M318 14a22 22 0 1 0 20 32 19 19 0 0 1-20-32z"/><path class="b1" d="${ridge(13, 112, 40, 64)}"/>`; },
};
const painted = new Map();
export function banner({ style, color }, cls = "") {
  if (!painted.has(style)) painted.set(style, PAINT[style]());
  return `<span class="cover k-${color} ${cls}"><svg viewBox="0 0 400 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${painted.get(style)}</svg></span>`;
}

// ---- Gauge: two thirds of a circle, open at the bottom ----
const spot = (r, deg) => [100 + r * Math.cos((deg * Math.PI) / 180), 100 + r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(2)).join(" ");
const arc = (r) => `M${spot(r, 150)}A${r} ${r} 0 1 1 ${spot(r, 30)}`;
// Which color a lap has: the challenge's own first, then two that always stand out from it. They're set in style.css.
export const lapColor = (n) => (n <= 0 ? "var(--c)" : n % 2 ? "var(--o1)" : "var(--o2)");
// Over the goal, the next lap runs on top of the full one with a gap around it. "fade" needs its own gradient, "cuts" are the gaps between segments, and "beads" and "ramp" are cut into their shape by a mask.
// Neon is a glass tube in a dark channel: a soft halo, the colored light and a bright core, one path each.
// still draws it filled right away. Otherwise render() lets it fill up.
const RAMP = (() => { const side = (r0, r1, back) => Array.from({ length: 41 }, (_, i) => { const t = (back ? 40 - i : i) / 40; return spot(r0 + (r1 - r0) * t, 150 + 240 * t); }).join("L"); return `M${side(83.5, 94)}L${side(80.5, 78, true)}z`; })();
const MASKS = { beads: `<path d="${arc(86)}" pathLength="100" fill="none" stroke="#fff" stroke-width="11.500" stroke-linecap="round" stroke-dasharray=".001 4.1657"/>`, ramp: `<path d="${RAMP}" fill="#fff" stroke="#fff" stroke-width="1.500" stroke-linejoin="round"/>` };
export function gauge(id, pct, style = "classic", still = false) {
  const laps = pct > 100 ? Math.ceil(pct / 100 - 1e-9) - 1 : 0, rest = pct - laps * 100, d = arc(86), cut = MASKS[style];
  const line = (cls, key, p, color = "") => `<path class="${cls}" data-gauge="${key}" data-pct="${p.toFixed(1)}" d="${d}" pathLength="100" style="${color && `stroke:${color}`}${still ? `;stroke-dasharray:${p.toFixed(1)} 200;opacity:${p ? 1 : 0}` : ""}"/>`;
  const light = (key, p, color) => (style === "neon" ? ["halo h3", "halo h2", "halo"].map((x) => line(`fill ${x}`, key, p, color)).join("") + line("fill", key, p, color) + line("fill core", key, p) : line("fill", key, p, color));
  return `<svg class="gauge" viewBox="6 6 188 152" aria-hidden="true">${style === "fade" ? `<defs><linearGradient id="fade-${id}"><stop offset="0" class="fade-a"/><stop offset="1" class="fade-b"/></linearGradient></defs>` : cut ? `<defs><mask id="cut-${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">${cut}</mask></defs>` : ""}
  <path class="ticks" d="${arc(70)}" pathLength="100"/><g ${cut ? `mask="url(#cut-${id})"` : ""}><path class="track" d="${d}" pathLength="100"/>${style === "neon" ? `<path class="tube" d="${d}" pathLength="100"/>` : ""}
  ${light(id, laps ? 100 : pct, laps > 1 ? lapColor(laps - 1) : style === "fade" ? `url(#fade-${id})` : "")}
  ${laps ? line("gap", `${id}-g${laps}`, rest) + light(`${id}-${laps}`, rest, lapColor(laps)) : ""}</g><path class="cuts" d="${d}" pathLength="100"/></svg>`;
}

// ---- Tier badges ----
const METAL = [["#7d9486", "#c5d3ca"], ["#a4591f", "#e9a068"], ["#75868f", "#dbe6ec"], ["#bd8500", "#ffdc5c"], ["#1d8f93", "#8ff0ea"]];
const STAR = "M20 12l3 6.500 7 .8-5.200 4.700 1.500 7L20 27.500 13.700 31l1.500-7L10 19.300l7-.8z";
// The last two are drawn on their own: a cut gem, and a horned crest with a bolt.
const GEM = `<path d="M10 6h20l8 11-18 24L2 17z" fill="#3560e0"/><path d="M11.500 8.500h17L20 17z" fill="#dce8ff"/><path d="M11.500 8.500L20 17H5.200zM28.500 8.500L20 17h14.800z" fill="#a5c6ff"/><path d="M5.200 17H20v20z" fill="#6f9dfb"/><path d="M34.800 17H20v20z" fill="#4d7cf0"/><path d="M13 17h14l-7 20z" fill="#c3d8ff"/><path d="M31 2l1 2.800 2.800 1-2.800 1-1 2.800-1-2.800-2.800-1 2.800-1z" fill="#fff"/>`;
const CREST = `<path d="M8 13C2 12 0 6 1.500 0 4 5 8 6.500 13 7zM32 13c6-1 8-7 6.500-13C36 5 32 6.500 27 7z" fill="#ffcf4a"/><path d="M8 13C4 11 2 7 1.500 0 4 5 8 6.500 13 7zM32 13c4-2 6-6 6.500-13C36 5 32 6.500 27 7z" fill="#b06b00" opacity=".45"/><path d="M20 4l15 6v13c0 10-6 16-15 21C11 39 5 33 5 23V10z" fill="#5a0f9e"/><path d="M20 8l11.500 4.600V23c0 8-4.500 12.600-11.500 16.600C13 35.600 8.500 31 8.500 23V12.600z" fill="#b63cff"/><path d="M20 8l11.500 4.600V23c0 8-4.500 12.600-11.500 16.600z" fill="#7a1fd0"/><path d="M22.500 11L12.500 25h6l-2 10.500L27.500 20.500h-6z" fill="#ffe27a"/><path d="M22.500 11L12.500 25h6z" fill="#fff" opacity=".45"/>`;
export const emblem = (i) => `<svg class="emblem e${i}" viewBox="0 0 40 44" aria-hidden="true">${i === 6 ? CREST : i === 5 ? GEM : `<path d="M20 1l17 7v15c0 10-7 16-17 20C10 39 3 33 3 23V8z" fill="${METAL[i][0]}"/>
  <path d="M20 5.500l13 5.300V23c0 7.600-5.200 12.300-13 15.600C12.200 35.300 7 30.600 7 23V10.800z" fill="${METAL[i][1]}"/>
  <path d="${i < 1 ? "M13 22h14" : i < 4 ? Array.from({ length: i }, (_, k) => `M12 ${25 + k * 5 - i * 2.5}l8-6 8 6`).join("") : STAR}" fill="${i > 3 ? METAL[i][0] : "none"}" stroke="${METAL[i][0]}" stroke-width="${i > 3 ? 0 : 3.5}" stroke-linecap="round" stroke-linejoin="round"/>`}</svg>`;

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
export const LOGO = "M-43.7 7.2L-33.8 7.2L-39.2 32.2L-49.0 32.2ZM-25.2 -12.5L-14.5 -12.5L-24.0 32.2L-34.7 32.2ZM-5.8 -32.2L36.2 -32.2L49.0 -12.5L27.8 7.2L0.6 7.2L-4.8 32.2L-19.5 32.2ZM5.9 -17.9L3.6 -7.2L25.1 -7.2L30.9 -12.5L27.3 -17.9ZM5.4 11.6L23.3 11.6L37.7 32.2L18.9 32.2Z";
export const logo = (size) => `<svg class="logo" viewBox="-50 -33.2 100 66.4" height="${size}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${LOGO}"/></svg>`;
