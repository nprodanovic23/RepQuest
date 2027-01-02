// The characters: a bust with hair, clothes and one piece of gear for the head, face and neck.
import { WEAR, charOf } from "./rules.js";
import { LOGO } from "./art.js";

const SKIN = { 1: ["#f8dac0", "#e2b08c"], 2: ["#efc09a", "#d1966b"], 3: ["#d9a06c", "#b57a48"], 4: ["#b97b48", "#935a2f"], 5: ["#8f5a37", "#6d4024"], 6: ["#613f2b", "#452a1b"] };
const HAIR = { black: ["#1f1c1f", "#3c373d"], brown: ["#51321f", "#754b31"], chestnut: ["#9a5a2a", "#c07d46"], blond: ["#dfb35c", "#f4d58e"], red: ["#b5422a", "#db6a4b"], gray: ["#9aa2aa", "#c7cdd2"], blue: ["#2f67c9", "#6d9cf0"], pink: ["#d8539c", "#f48fc4"], white: ["#e9ecef", "#ffffff"], platinum: ["#efe0b5", "#fff6da"], orange: ["#e2702a", "#f7a062"] };
const IRIS = { brown: "#8a5630", hazel: "#b8863b", green: "#3f9a5b", blue: "#3f8fd6", gray: "#8794a0" };
export const TONES = { skin: SKIN, hairc: HAIR, iris: { plain: "#17191c", ...IRIS, odd: "linear-gradient(90deg, #3f8fd6 50%, #8a5630 50%)" } };
const TRUNK = "M6 104C6 86 20 79 40 73Q50 82 60 73C80 79 94 86 94 104z";
// One dreadlock that hangs down from the top of the head, and the same one on the other side.
const lock = (x, y, flip) => { const at = (n) => (flip ? 100 - n : n); return `M${at(x + 14)} 20C${at(x + 2)} 28 ${at(x)} 44 ${at(x)} ${y}a2.600 2.600 0 0 ${flip ? 1 : 0} ${flip ? -5.2 : 5.2} 0C${at(x + 5.2)} 48 ${at(x + 8)} 38 ${at(x + 18)} 30z`; };
// Behind the head, in front, and a lighter strand on top.
const CUT = {
  short: ["", "M28 44C24 20 38 11 53 12C68 13 76 24 72 44L68.500 41C68 32 62 30 52 30C44 30 38 33 34 29C31 33 32 37 31 42z", "M38 19q8-5 18-3"],
  side: ["", "M28 44C23 21 36 9 54 11C70 12 77 24 72 44L69 41C68 34 66 31 62 27C54 32 42 32 33 30C31 34 32 38 31 42z", "M42 17q12-3 20 4"],
  buzz: ["", "M29.500 39C28 21 39 16 50 16S72 21 70.500 39L68 34Q50 25 32 34z", ""],
  curly: ["", "M27 44a8 8 0 0 1-2-13a9 9 0 0 1 8-13a10 10 0 0 1 15-6a10 10 0 0 1 16 5a9 9 0 0 1 10 12a8 8 0 0 1-1 15L69 39Q63 34 58 31Q53 35 48 31Q42 36 36 32Q32 36 31 41z", "M37 20q3-4 8-3M55 17q5 0 7 4"],
  spiky: ["", "M28 43L23 30L30 29L26 17L37 20L38 7L49 15L57 4L62 16L74 12L71 25L78 29L71 43L68 38Q60 30 50 30T32 38z", "M41 17l5 5M57 14l0 7"],
  bob: ["M25 44C20 10 80 10 75 44L77 62Q70 69 62 64H38Q30 69 23 62z", "M29 45C28 31 36 29 41 23C48 30 62 30 71 45C76 18 62 12 50 12S24 18 29 45z", "M35 22q6-6 14-6"],
  long: ["M25 42C21 11 79 11 75 42L78 80Q68 86 61 78H39Q32 86 22 80z", "M29 44C31 30 45 31 55 22C61 30 69 32 71 44C77 18 62 12 50 12S23 18 29 44z", "M36 22q6-5 13-6"],
  pony: ["M58 15C92 6 97 44 81 73C75 64 74 46 69 28z", "M28 44C24 20 38 11 52 11C68 11 76 24 72 44L68 37Q50 21 32 37z", "M38 19q9-5 20-2"],
  bun: ["M50-2a11 10.500 0 1 1-.1 0z", "M28 44C24 20 38 11 52 11C68 11 76 24 72 44L68 37Q50 21 32 37z", "M44 3q5-3 10 0M38 20q9-5 20-2"],
  braids: ["M27 34C20 40 18 52 21 62q-3 8 2 17 5 3 7-2 3-8 0-16 3-10 1-22zM73 34c7 6 9 18 6 28q3 8-2 17-5 3-7-2-3-8 0-16-3-10-1-22z", "M28 44C24 19 38 11 50 11S76 19 72 44L68 38Q62 26 50 24Q38 26 32 38z", "M50 12v12M36 20q4-4 9-5M64 20q-4-4-9-5"],
  afro: ["M50 1a34 32 0 0 1 34 33c0 13-7 22-15 28H31C23 56 16 47 16 34A34 32 0 0 1 50 1z", "M30 43C29 23 40 20 50 20S71 23 70 43Q66 31 50 31T30 43z", "M30 17q7-9 17-10"],
  thin: ["", "M31 49c-5-6-6.500-17-1.500-23 2-1.500 3.500 0 3 2.500-1 5-.500 9-1 13zM69 49c5-6 6.500-17 1.500-23-2-1.500-3.500 0-3 2.500 1 5 .500 9 1 13z", ""],
  dreads: [`M28 44C22 12 78 12 72 44z${[[18, 68], [24.3, 77], [30.6, 72]].map(([x, y]) => lock(x, y) + lock(x, y, true)).join("")}`, `M28 44C24 18 38 9 50 9S76 18 72 44L68 36Q60 26 50 25 40 26 32 36z`, "M39 15l-4 13M46 12l-2 14M54 12l2 14M61 15l4 13M20.500 50v14M27 54v19M79.500 50v14M73 54v19"],
  wavy: ["M25 40C20 9 80 9 75 40q6 8 2 16 6 8 1 16 2 9-6 13-6 0-10-6H38q-4 6-10 6-8-4-6-13-5-8 1-16-4-8 2-16z", "M29 46C27 32 32 28 37 21 46 32 62 30 71 46 78 18 62 11 50 11S22 18 29 46z", "M40 19q9-5 18-2"],
  flattop: ["", "M29 41L27 7Q50 2 73 7L71 41 68 32Q50 27 32 32z", "M33 11q16-4 32-1"],
  bigcurl: ["M50 3a30 29 0 0 1 31 29 9 9 0 0 1 4 14 9 9 0 0 1-2 15 9 9 0 0 1-12 11H29a9 9 0 0 1-12-11 9 9 0 0 1-2-15 9 9 0 0 1 4-14A30 29 0 0 1 50 3z", "M28 45a8 8 0 0 1-1-14a9 9 0 0 1 8-13a10 10 0 0 1 15-6a10 10 0 0 1 16 5a9 9 0 0 1 8 13a8 8 0 0 1-1 15L68 38Q63 34 58 30Q53 35 48 30Q42 36 36 32Q32 36 32 40z", "M37 20q3-4 8-3M55 17q5 0 7 4"],
  slick: ["", "M29.500 42C25 18 40 9 53 10C70 10 76 24 70.500 42L68 31Q50 17 32 31z", "M38 24Q42 14 50 13M48 22Q50 15 57 13.500M58 23Q60 17 64 17"],
  quiff: ["", "M30 42C27 30 29 23 33 19C36 6 56 1 71 9C66 10 68 13 72 17C75 25 73 35 70 42L68 34C64 28 56 27 47 28C40 29 35 31 32 34z", "M38 17q10-9 23-7"],
  mullet: ["M29 38C25 52 26 66 20 76Q31 80 38 72H62Q69 80 80 76C74 66 75 52 71 38z", "M29 45C26 34 28 27 32 24L31 15L39 17L42 8L50 14L58 8L61 17L69 15L68 24C72 27 74 34 71 45L68 35L61 29L56 34L50 29L44 34L39 29L32 35z", "M40 20l4 4M56 19l4 4"],
  bangs: ["M25 42C21 9 79 9 75 42L78 82Q68 87 61 79H39Q32 87 22 82z", "M28 46C22 18 38 10 50 10S78 18 72 46L70 38Q50 42 30 38z", "M38 18q8-4 17-2M40 30v7M50 30v8M60 30v7"],
  sidebraid: ["M70 30C86 34 84 52 79 62C86 72 80 86 70 90C64 84 70 76 68 68C74 56 70 44 66 36z", "M28 44C24 20 38 11 52 11C68 11 76 24 72 44L68 37Q50 21 32 37z", "M38 19q9-5 20-2M75 48q3 8-2 16"],
  none: ["", "", ""],
};
const DARK = "#17191c", shade = (d, o = 0.22) => `<path d="${d}" fill="#000" opacity="${o}"/>`;
// Short ways to draw: a filled shape, a line, a dot, a star and a flower.
const f = (d, c, x = "") => `<path d="${d}" fill="${c}" ${x}/>`, ln = (d, c, w = 2, x = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`, dot = (x, y, r, c, o = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${o}/>`;
const star = (x, y, r) => `M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join("L")}z`;
const flower = (x, y, c, r = 2.7) => [0, 1, 2, 3, 4].map((i) => dot((x + r * Math.cos(i * 1.257 - 1.57)).toFixed(1), (y + r * Math.sin(i * 1.257 - 1.57)).toFixed(1), r * 0.82, c)).join("") + dot(x, y, r * 0.7, "#ffd75e");
// What a cap looks like from the front and from behind: the panels and the button on top.
const DOME = (c) => f("M27 38C23.500 15 36 9 50 9S76.500 15 73 38Q50 27 27 38z", c) + f("M27 38C23.500 15 36 9 50 9 38 12 34.500 20 34.500 33.500q-4 1.600-7.500 4.500zM73 38C76.500 15 64 9 50 9 62 12 65.500 20 65.500 33.500q4 1.600 7.500 4.500z", "#000", 'opacity=".16"') + f("M46.800 9.300q3.200-2.300 6.400 0-3.200 1.400-6.400 0z", c);
const HEAD = {
  band: (c) => `<path d="M29 31Q50 24 71 31v8Q50 32 29 39z" fill="${c}"/><path d="M29 36.500Q50 29.500 71 36.500V39Q50 32 29 39z" fill="#000" opacity=".2"/>`,
  cap: (c) => DOME(c) + f(LOGO, c === WEAR.white ? DARK : "#fff", 'transform="translate(50 19.8) scale(.175)" fill-rule="evenodd"') + f("M30 38.500Q50 33 70 38.500l-1.500 4Q50 37.500 31.500 42.500z", "#000", 'opacity=".22"') + f("M32.500 30.500Q50 24.500 67.500 30.500 73.500 35.500 73 40.500 72.500 42 70.500 41.300 50 34.500 29.500 41.300 27.500 42 27 40.500 26.500 35.500 32.500 30.500z", c) + f("M27 40.500Q27 39.500 27.200 38.800 50 31 72.800 38.800 73 39.500 73 40.500 72.500 42 70.500 41.300 50 34.500 29.500 41.300 27.500 42 27 40.500z", "#000", 'opacity=".26"') + ln("M33 30.800Q50 25 67 30.800", "#000", 1.3, 'opacity=".3"') + ln("M33 34.500Q50 28.800 67 34.500", "#fff", 0.9, 'opacity=".3" stroke-dasharray="2 1.800"'),
  back: (c, h) => DOME(c) + f("M37.800 32.500C37.800 16.500 62.200 16.500 62.200 32.500Q50 28.500 37.800 32.500z", h) + f("M37.800 32.500C37.800 16.500 62.200 16.500 62.200 32.500L60.300 32C59.500 19.800 40.500 19.800 39.700 32z", "#000", 'opacity=".34"') + ln("M36 31.800C36.500 14.700 63.500 14.700 64 31.800", "#fff", 0.9, 'opacity=".35" stroke-dasharray="2 1.800"') + f("M26.700 34.500Q50 25.500 73.300 34.500 73.700 37.500 73 40 50 31.500 27 40 26.300 37.500 26.700 34.500z", c) + f("M26.800 38.500Q50 29.500 73.200 38.500L73 40Q50 31.500 27 40z", "#000", 'opacity=".28"') + ln("M27.500 34.300Q50 25.700 72.500 34.300", "#000", 1, 'opacity=".25"') + [44, 48, 52, 56].map((x) => dot(x, 33, 0.9, "#000", 'opacity=".4"')).join(""),
  beanie: (c) => `<path d="M28 34C25 5 75 5 72 34z" fill="${c}"/><circle cx="50" cy="9" r="5.500" fill="${c}"/><circle cx="50" cy="9" r="5.500" fill="#fff" opacity=".35"/><rect x="25" y="28" width="50" height="11" rx="5.500" fill="${c}"/><rect x="25" y="28" width="50" height="11" rx="5.500" fill="#fff" opacity=".2"/><path d="M34 29v9M42 29v9M50 29v9M58 29v9M66 29v9" stroke="#000" opacity=".16" stroke-width="1.500"/>`,
  phones: (c) => `<path d="M25 45C20 4 80 4 75 45" fill="none" stroke="#2a2f34" stroke-width="5.500"/><path d="M29 26C36 10 64 10 71 26" fill="none" stroke="#fff" opacity=".18" stroke-width="1.500"/><rect x="19" y="37" width="12" height="21" rx="6" fill="${c}"/><rect x="69" y="37" width="12" height="21" rx="6" fill="${c}"/><path d="M23 42v11M77 42v11" stroke="#fff" opacity=".45" stroke-width="2" stroke-linecap="round"/>`,
  visor: (c) => `<path d="M28 31Q50 23 72 31v7H28z" fill="${c}"/><path d="M26 37h48q8 6 4 9Q50 36 22 46q-4-3 4-9z" fill="${c}"/>${shade("M26 37h48q8 6 4 9Q50 36 22 46q-4-3 4-9z")}`,
  helmet: (c) => `<path d="M31 42l8 27M69 42l-8 27" stroke="${DARK}" stroke-width="1.700"/><path d="M23 38C20 2 80 2 77 38Q50 29 23 38z" fill="${c}"/><path d="M37 11l-4 18M50 8v19M63 11l4 18" stroke="${DARK}" stroke-width="5" stroke-linecap="round"/>${shade("M23 38Q50 29 77 38v-4Q50 25 23 34z", 0.28)}`,
  swim: (c) => `<path d="M28.500 41C25 9 75 9 71.500 41Q50 30 28.500 41z" fill="${c}"/><path d="M50 14q14 4 17 19" stroke="#fff" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round"/>${shade("M28.500 41Q50 30 71.500 41v-3.500Q50 27 28.500 37.500z")}`,
  bandana: (c) => `<path d="M71 33l15-5-5 9 8 6-18-3z" fill="${c}"/>${shade("M71 33l15-5-5 9 8 6-18-3z")}<path d="M28 39C26 11 74 11 72 39Q50 28 28 39z" fill="${c}"/><g fill="#fff" opacity=".75"><circle cx="38" cy="26" r="1.800"/><circle cx="46" cy="20" r="1.800"/><circle cx="54" cy="25" r="1.800"/><circle cx="62" cy="21" r="1.800"/></g>`,
  crown: () => `<path d="M31 27L26 6l13 9L50-1l11 16 13-9-5 21Q50 21 31 27z" fill="#f4bf3a" stroke="#a86f00" stroke-width="1.200" stroke-linejoin="round"/><path d="M50-1l11 16 13-9-5 21q-9-3-19-3z" fill="#c98500" opacity=".4"/><circle cx="50" cy="17" r="2.600" fill="#dc3b3f"/><circle cx="38" cy="20" r="1.900" fill="#2f7de0"/><circle cx="62" cy="20" r="1.900" fill="#2f7de0"/>`,
  cowboy: () => f("M33 30C31 6 43 2 50 9 57 2 69 6 67 30z", "#9a6233") + f("M13 21q8 8 37 8t37-8q1 17-37 17T13 21z", "#b0743f") + f("M32.500 23.500q17.500 5 35 0V29q-17.500 4-35 0z", "#4a2c14") + f(star(50,26.500,3),"#f4bf3a"),
  propeller: () => f("M27 35C25 9 40 8 50 9V29Q38 29 27 35z", "#d93a3a") + f("M73 35C75 9 60 8 50 9V29q12 0 23 6z", "#2f7de0") + f("M39 31C38 14 46 9 50 9s12 5 11 22Q50 28 39 31z", "#f4bf3a") + f("M27 35Q50 24 73 35l6 4Q50 30 21 39z", "#22a565") + ln("M50 9V4",DARK,2) + f("M50 4Q40-3 33 1q4 6 17 3zM50 4q10 5 17 2-3-7-17-2z", "#ff7d66"),
  bow: c => `<g transform="translate(13 3) rotate(12 50 13)">` + f("M50 13L36 5q-3 8 0 16zM50 13l14-8q3 8 0 16z",c) + shade("M50 13l-9-3v6zM50 13l9-3v6z",.25) + `<rect x="46.500" y="9" width="7" height="8" rx="2.500" fill="${c}"/><rect x="46.500" y="9" width="7" height="8" rx="2.500" fill="#fff" opacity=".25"/></g>`,
};
// For people who worked out in a certain month.
const arc = (n, draw) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return draw(+(30 + 40 * t).toFixed(1), +(32 - 54 * t * (1 - t)).toFixed(1), i); }).join("");
Object.assign(HEAD, {
  party: () => ln("M38 22Q30 34 31 47M62 22Q70 34 69 47", "#fff", 1, 'opacity=".7"') + f("M36 23L50 0l14 23q-14 6-28 0z", "#7f4fe0") + f("M39.700 17l16.600-6.700 2.800 4.700-21.500 6zM45.500 7.400L50 0l3.500 5.700z", "#ffd75e") + dot(50, 1, 3.2, "#ff5d8f"),
  hearts: () => ln("M30 30Q50 6 70 30", "#d8324f", 3) + ln("M39 18L35 8M61 18L65 8", "#d8324f", 1.6) + [[34.5, 9], [65.5, 9]].map(([x, y]) => f(`M${x} ${y + 3}l-5-4.700q-1.800-3.300 1-4.800 2.700-1 4 1.600 1.300-2.600 4-1.600 2.800 1.500 1 4.800z`, "#ff4d6d")).join(""),
  tophat: () => f("M29.500 35L30.500 1q19.500-5 39 0l1 34q-20.500 6-41 0z", "#2a2f34") + f("M29.900 21q20.100 5.500 40.200 0l.3 12q-20.400 6-40.800 0z", "#4b535a") + ln("M35 4.500l-.3 12.500", "#fff", 2, 'opacity=".16"') + f("M20 29.500q30 9 60 0 4 5-1 7.500-29 8-58 0-5-2.500-1-7.500z", "#2a2f34") + ln("M22 32q28 8 56 0", "#fff", 1.2, 'opacity=".18"'),
  bunny: () => f("M39 22C29 12 29-2 35-2s11 10 10 22z", "#f7f3ef") + f("M61 22C71 12 71-2 65-2S54 8 55 20z", "#f7f3ef") + f("M39.500 18C33 10 33 2 35.500 2s6.500 8 6.500 15z", "#ffb3c7") + f("M60.500 18C67 10 67 2 64.500 2S58 10 58 17z", "#ffb3c7") + ln("M30 31Q50 9 70 31", "#f7f3ef", 3.4),
  flowers: () => ln("M29 33Q50 8 71 33", "#3f9a5b", 2.4) + arc(7, (x, y, i) => flower(x, y, ["#ff7d9c", "#fff", "#b79be0"][i % 3], 3)),
  sunhat: () => f("M30 31C30 5 70 5 70 31Q50 25 30 31z", "#f0cf85") + f("M30.300 24Q50 18 69.700 24l.3 7Q50 25 30 31z", "#e0503f") + f("M9 35Q50 15 91 35q3 5-4 5Q50 24 13 40q-7 0-4-5z", "#f0cf85") + shade("M11 37.500Q50 20 89 37.500q0 2.500-2 2.500Q50 24 13 40q-2 0-2-2.500z", 0.12),
  santa: () => f("M28 32C26 8 50-3 68 5q14 6 17 21l-7 2Q74 19 69 20l3 12z", "#d8302f") + shade("M69 20q-7-7-16-8 11 4 14 20h5z", 0.18) + dot(82, 29, 5.2, "#fff") + `<rect x="24" y="27" width="52" height="12" rx="6" fill="#fff"/>` + ln("M32 34h.1M41 32h.1M50 34h.1M59 32h.1M68 34h.1", "#d8dfe4", 2.2),
});
const FACE = {
  cateye: `<g stroke="#8f2346" stroke-width="2.200" fill="#fff" fill-opacity=".22" stroke-linejoin="round"><path d="M30 38.500l8 2h9.500q1 11-7 11.500-7.500 0-8-9zM70 38.500l-8 2h-9.500q-1 11 7 11.500 7.500 0 8-9z"/><path d="M47.500 43.500q2.500-1.600 5 0" fill="none"/></g>`,
  star: `<g stroke="#e9c23a" stroke-width="1.700" stroke-linejoin="round" fill="#f7d95c" fill-opacity=".55"><path d="${star(40.5, 46, 9.2)}"/><path d="${star(59.5, 46, 9.2)}"/><path d="M48 45h4" fill="none"/></g>`,
  pixel: `<g fill="#111"><path d="M30 41h40v3H30zM33 44h13v3H33zM35 47h9v3h-9zM54 44h13v3H54zM56 47h9v3h-9z"/></g><path d="M35 44h3v3h-3zM38 47h3v3h-3zM56 44h3v3h-3zM59 47h3v3h-3z" fill="#fff"/>`,
  scar: ln("M61 36.500l3.500 16", "#b0554a", 1.6) + ln("M60.500 41l3-.8M62 48l3-.8", "#b0554a", 1.1),
  goggleup: `<path d="M29 31l42 0v4H29z" fill="#3a4147"/><g fill="#7fd4ff" stroke="${DARK}" stroke-width="2.200"><ellipse cx="41" cy="33" rx="7.500" ry="5.500"/><ellipse cx="59" cy="33" rx="7.500" ry="5.500"/></g><path d="M37 32q2-2.500 5-2.500M55 32q2-2.500 5-2.500" stroke="#fff" stroke-width="1.500" fill="none"/>`,
  earrings: `<path d="M30.500 53q-3.500 1-3.500 5 0 2.500 2.500 2.500t2.500-2.500z" fill="#f7f3ec" stroke="#8a949c" stroke-width=".8"/><path d="M69.500 53q3.500 1 3.500 5 0 2.500-2.500 2.500t-2.500-2.500z" fill="#f7f3ec" stroke="#8a949c" stroke-width=".8"/>`,
  glasses: `<g fill="#fff" fill-opacity=".22" stroke="${DARK}" stroke-width="2.200"><rect x="32.500" y="39.500" width="15" height="13" rx="5.500"/><rect x="52.500" y="39.500" width="15" height="13" rx="5.500"/><path d="M47.500 45q2.500-2 5 0M32.500 44l-3-1M67.500 44l3-1" fill="none"/></g>`,
  shades: `<path d="M30 40.500h40v3q0 10-9 10t-10-8h-2q-1 8-10 8t-9-10z" fill="${DARK}"/><path d="M35 43h6l-5 7zM55 43h5l-4 6z" fill="#fff" opacity=".35"/>`,
  round: `<g fill="#fff" fill-opacity=".22" stroke="${DARK}" stroke-width="2"><circle cx="40.500" cy="46" r="7.600"/><circle cx="59.500" cy="46" r="7.600"/><path d="M48 45q2-1.800 4 0M33 44.500l-3-1M67 44.500l3-1" fill="none"/></g>`,
  hearts: `<g fill="#e0386b" stroke="#8f1740" stroke-width="1.500" stroke-linejoin="round"><path d="M40.500 53.500l-8-7.300q-2-5 2.300-6.300 3.700-.7 5.700 2.600 2-3.300 5.700-2.600 4.300 1.300 2.300 6.300z"/><path d="M59.500 53.500l-8-7.300q-2-5 2.300-6.300 3.700-.7 5.700 2.600 2-3.300 5.700-2.600 4.300 1.300 2.300 6.300z"/></g><path d="M35.500 43.500q.5-1.500 2-1.500M54.500 43.500q.5-1.500 2-1.500" stroke="#fff" stroke-width="1.500" stroke-linecap="round" fill="none" opacity=".8"/>`,
  sport: `<path d="M29 41.500q21-4 42 0l-.6 5q-2.400 6.500-9.400 6.500-6.500 0-8.500-5.500-2.500-1.500-5 0-2 5.500-8.500 5.500-7 0-9.400-6.500z" fill="#f0742a" stroke="${DARK}" stroke-width="1.800" stroke-linejoin="round"/><path d="M31 43.500q19-3.300 38 0l-.4 2.500Q50 43 31.400 46z" fill="#ffd05a"/><path d="M35 50l5-6M56 50l4-6" stroke="#fff" stroke-width="1.600" opacity=".6" stroke-linecap="round"/>`,
  plaster: `<g transform="rotate(-24 61 55)"><rect x="54" y="52" width="14" height="6" rx="3" fill="#f6d2a6" stroke="#b07a48" stroke-width="1"/><rect x="58.500" y="52.500" width="5" height="5" fill="#e6b27e"/><path d="M56.500 54v.1M56.500 56v.1M65.500 54v.1M65.500 56v.1" stroke="#b07a48" stroke-width="1.100" stroke-linecap="round"/></g>`,
  paint: `<path d="M36 52.300l9-.8M55 51.500l9 .8" stroke="${DARK}" stroke-width="3.600" stroke-linecap="round"/>`,
  mask: `<path d="M30 49.500Q40 53 50 50.500 60 53 70 49.500V58q-1 9-7 15.500 1 6-1 9.500H38q-2-3.500-1-9.500Q31 67 30 58z" fill="#2d6fb5"/><path d="M30 55q20 6 40 0M32 63q18 6 36 0M36 72q14 5 28 0" stroke="#fff" stroke-width="1.700" fill="none" opacity=".45"/>`,
  snorkel: `<path d="M57 60q8 3 14-1 5-4 5-12V20" fill="none" stroke="#f0742a" stroke-width="4.500" stroke-linecap="round"/><path d="M76 26v-6" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/><path d="M29 44h42" stroke="${DARK}" stroke-width="4"/><rect x="32" y="37.500" width="36" height="16" rx="7" fill="#7fd4ff" fill-opacity=".72" stroke="${DARK}" stroke-width="2.800"/><path d="M47 53.500q3-5 6 0" fill="none" stroke="${DARK}" stroke-width="2.200"/><path d="M36 42q2-2 6-2" stroke="#fff" stroke-width="1.700" fill="none" stroke-linecap="round"/><path d="M46 58h9v4h-9z" fill="${DARK}"/>`,
  goggles: `<path d="M29 45h42" stroke="${DARK}" stroke-width="3.500"/><g fill="#5cc8ff" stroke="${DARK}" stroke-width="2.600"><ellipse cx="40.500" cy="45.500" rx="8" ry="6"/><ellipse cx="59.500" cy="45.500" rx="8" ry="6"/></g><path d="M36 44q2-3 5-3M55 44q2-3 5-3" stroke="#fff" stroke-width="1.600" fill="none" stroke-linecap="round"/>`,
  monocle: `<circle cx="59" cy="46" r="8" fill="#fff" fill-opacity=".25" stroke="#e0aa2f" stroke-width="2"/>` + ln("M66 50q6 10 2 24", "#e0aa2f",1.300) + ln("M55 43q1.500-2.500 4-2.500", "#fff",1.500),
  patch: ln("M31 30L70 44",DARK,1.800) + f("M52 41q7-4 13 0 1 11-6.500 12T52 41z",DARK),
  strip: `<path d="M43 49q7-4 14 0l-.5 3.500q-6.500-3.500-13 0z" fill="#f6e3c8" stroke="#c99f6c" stroke-width=".9"/>`,
};
const NECK = {
  towel: `<path d="M32 71q-8 3-9 9l-1 24h16l3-29zM68 71q8 3 9 9l1 24H62l-3-29z" fill="#f4f6f7"/><path d="M33 72q-3 9-3 32M67 72q3 9 3 32" stroke="#cdd5da" stroke-width="1.200" fill="none"/><path d="M22 95h16.500M78 95H61.500" stroke="#3fa9f5" stroke-width="3"/>`,
  medal: `<path d="M35 74l15 17 15-17" fill="none" stroke="#d93a3a" stroke-width="5"/><path d="M37 74l13 15 13-15" fill="none" stroke="#fff" stroke-width="1.300"/><circle cx="50" cy="93" r="7.500" fill="#f4bf3a" stroke="#a86f00" stroke-width="1"/><path d="M50 88.500l1.400 2.900 3.200.4-2.300 2.200.6 3.200-2.900-1.500-2.900 1.500.6-3.200-2.300-2.200 3.200-.4z" fill="#a86f00"/>`,
  chain: `<path d="M35 74Q50 99 65 74" fill="none" stroke="#f4bf3a" stroke-width="4" stroke-dasharray="3.400 1.200"/><circle cx="50" cy="89" r="4" fill="#f4bf3a" stroke="#a86f00"/>`,
  whistle: `<path d="M36 74l14 15 14-15" fill="none" stroke="${DARK}" stroke-width="2.200"/><path d="M43 88h17v5h-6a6 6 0 1 1-11 0z" fill="#dfe4e8" stroke="#8a949c" stroke-width="1"/><circle cx="48.500" cy="94" r="1.800" fill="${DARK}"/>`,
  gloves: `<path d="M37 74l-8 11M63 74l8 11" stroke="#f4f6f7" stroke-width="2.200"/><path d="M19 88q0-7 9-7t9 8v12H23q-6-5-4-13zM81 88q0-7-9-7t-9 8v12h14q6-5 4-13z" fill="#d93a3a" stroke="#8c1d22" stroke-width="1"/><path d="M22 96.500h15v4.500H23zM63 96.500h15l-1 4.500H63z" fill="#fff"/><path d="M23 86q2-3 6-2M68 84q4-1 6 2" stroke="#fff" stroke-width="1.500" fill="none" opacity=".6"/>`,
  scarf: `<path d="M33 67Q50 80 67 67l4 9Q50 92 29 76z" fill="#d93a3a"/><path d="M57 80l11-3 5 27H60z" fill="#d93a3a"/>${shade("M57 80l11-3 1 5-11 4z")}<path d="M60.500 92h11M61 97h11M36 72l-2 7M46 76l-1 8M56 76l1 7" stroke="#fff" stroke-width="2.400"/>`,
  tags: ln("M37 74Q50 96 63 74", "#aab3ba",1.800,'stroke-dasharray=".1 2.800"') + `<g fill="#dfe4e8" stroke="#8a949c" stroke-width=".9"><rect x="45" y="86" width="7.500" height="12" rx="3" transform="rotate(8 49 92)"/><rect x="49.500" y="86" width="7.500" height="12" rx="3" transform="rotate(-10 53 92)"/></g>`,
  pearls: Array.from({length:9},(_,i) => {const t=i/8;return dot((36+28*t).toFixed(1),(73.5+48*t*(1-t)).toFixed(1),2.500,"#f7f3ec",'stroke="#c9bfae" stroke-width=".7"')}).join(""),
  lei: Array.from({length:9},(_,i) => {const t=i/8;return flower((32+36*t).toFixed(1)*1,(74+78*t*(1-t)).toFixed(1)*1,["#ff7d66", "#ffd0e0", "#b79be0"][i%3],3)}).join(""),
  cape: f("M30 73Q14 78 2 104h17q6-14 20-22zM70 73q16 5 28 31H81Q75 90 61 82z", "#d93a3a") + ln("M33 75Q50 90 67 75", "#d93a3a",4.500) + dot(50,83,4,"#f4bf3a",'stroke="#a86f00" stroke-width="1"'),
  kerchief: f("M33 71Q50 82 67 71l3 5L50 98 30 76z", "#d93a3a") + `<g fill="#fff"><circle cx="42" cy="81" r="1.300"/><circle cx="50" cy="84" r="1.300"/><circle cx="58" cy="81" r="1.300"/><circle cx="46" cy="88" r="1.300"/><circle cx="54" cy="88" r="1.300"/><circle cx="50" cy="93" r="1.300"/></g>`,
};
const TOP = {
  tee: (c, k, d) => `<path d="${TRUNK}" fill="${c}"/><path d="M38 73.500q12 14 24 0" fill="${k}" stroke="#000" stroke-opacity=".25" stroke-width="2.500"/>${shade("M22 104q0-9-4-15l3-1q5 7 6 16zM78 104q0-9 4-15l-3-1q-5 7-6 16z", 0.14)}`,
  tank: (c, k, d) => `<path d="${TRUNK}" fill="${k}"/><path d="M22 104q0-9-4-15M78 104q0-9 4-15" stroke="${d}" stroke-width="2" fill="none"/><path d="M28 104V80l8-4q1 15 14 15t14-15l8 4v24z" fill="${c}"/><path d="M36 76q1 15 14 15t14-15" fill="none" stroke="#000" opacity=".2" stroke-width="2"/>`,
  hoodie: (c) => `<path d="M25 73Q50 58 75 73l3 10Q50 97 22 83z" fill="${c}"/>${shade("M25 73Q50 58 75 73l3 10Q50 97 22 83z", 0.32)}<path d="M6 104C6 86 20 79 36 75Q50 97 64 75C80 79 94 86 94 104z" fill="${c}"/><path d="M43 87v13M57 87v13" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity=".85"/>${shade("M22 104q0-9-4-15l3-1q5 7 6 16zM78 104q0-9 4-15l-3-1q-5 7-6 16z", 0.14)}`,
  zip: (c) => `<path d="${TRUNK}" fill="${c}"/><path d="M37 66q13 11 26 0l3 11-16 10-16-10z" fill="${c}"/><path d="M37 66q13 11 26 0l3 11-16 10-16-10z" fill="#fff" opacity=".22"/><path d="M50 87v17" stroke="#fff" stroke-width="2.200"/><path d="M15 85l-4 19M20 83l-4 21M85 85l4 19M80 83l4 21" stroke="#fff" stroke-width="2.200" opacity=".85"/>`,
};
const SLEEVES = shade("M22 104q0-9-4-15l3-1q5 7 6 16zM78 104q0-9 4-15l-3-1q-5 7-6 16z", 0.14);
Object.assign(TOP, {
  jersey: (c, k) => `<path d="${TRUNK}" fill="${c}"/><path d="M38.500 73l11.500 13 11.500-13" fill="${k}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M12 84.500q9-6 17-8M88 84.500q-9-6-17-8" stroke="#fff" stroke-width="3.200" fill="none"/><path d="M45 92.500h10.500l-6 12" stroke="#fff" stroke-width="3" fill="none"/>${SLEEVES}`,
  stripe: (c, k) => `<path d="${TRUNK}" fill="#f4f6f7"/><path d="M19 80.500q31 8 62 0v5q-31 8-66 0zM9.500 91q40 8 81 0l2.500 6q-43 8-86 0z" fill="${c}"/><path d="M38 73.500q12 14 24 0" fill="${k}" stroke="${c}" stroke-width="3"/>${SLEEVES}`,
  polo: (c, k) => `<path d="${TRUNK}" fill="${c}"/><path d="M41 72l9 15 9-15z" fill="${k}"/><path d="M39.500 69.500L50 86l-9 6-7-18zM60.500 69.500L50 86l9 6 7-18z" fill="${c}"/>${shade("M39.500 69.500L50 86l-9 6-7-18zM60.500 69.500L50 86l9 6 7-18z", 0.2)}<path d="M50 87v17" stroke="#000" opacity=".25" stroke-width="2"/><circle cx="50" cy="94" r="1.300" fill="#fff"/>${SLEEVES}`,
  sport: (c, k, d) => `<path d="${TRUNK}" fill="${k}"/><path d="M22 104q0-9-4-15M78 104q0-9 4-15" stroke="${d}" stroke-width="2" fill="none"/><path d="M31 76l5-1.800Q38 88 50 88t14-13.800l5 1.800q0 9 5 14v14H26V90q5-5 5-14z" fill="${c}"/><path d="M33.500 75.500Q36 91 50 91t16.500-15.500" fill="none" stroke="#fff" opacity=".7" stroke-width="1.600"/>`,
  vest: (c) => `<path d="${TRUNK}" fill="#30363b"/><path d="M36 70q14 9 28 0l9 6q-1 14 4 28H23q5-14 4-28z" fill="${c}"/><path d="M27 84q11 5 23 5t23-5M25 95q12 5 25 5t25-5" stroke="#000" opacity=".22" stroke-width="2" fill="none"/><path d="M36 70q14 9 28 0l3 8q-17 10-34 0z" fill="#fff" opacity=".2"/><path d="M50 78v26" stroke="#fff" stroke-width="1.800"/>`,
  rain: (c) => `<path d="M24 74q26-19 52 0l2 9q-28 14-56 0z" fill="${c}"/>${shade("M24 74q26-19 52 0l2 9q-28 14-56 0z", 0.26)}<path d="${TRUNK}" fill="${c}"/><path d="M37 67q13 9 26 0l4 11-17 9-17-9z" fill="${c}"/>${shade("M37 67q13 9 26 0l4 11-17 9-17-9z", 0.14)}<path d="M50 87v17" stroke="#000" opacity=".25" stroke-width="2"/><circle cx="55" cy="93" r="1.700" fill="#fff"/><circle cx="55" cy="101" r="1.700" fill="#fff"/>${SLEEVES}`,
  basket: (c,k,d) => f(TRUNK,k) + ln("M22 104q0-9-4-15M78 104q0-9 4-15",d,2) + f("M30 104V79l7-4q3 14 13 14t13-14l7 4v25z",c) + ln("M37 75.500q3 14 13 14t13-14M30.500 80v24M69.500 80v24", "#fff",2) + `<text x="50" y="103" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="13" fill="#fff">23</text>`,
  suit: (c) => f(TRUNK,"#2b3138") + f("M39 72Q50 82 61 72l-11 32z", "#f7f8f9") + f("M47 79h6l-1.500 4 3 15-4.500 6-4.500-6 3-15z",c) + f("M39 70l-9 6 6 10-4 3 18 15zM61 70l9 6-6 10 4 3-18 15z", "#3b434b"),
  hawaii: (c,k) => f(TRUNK,c) + flower(20,91,"#fff",3) + flower(31,84,"#ffd0e0",2.700) + flower(30,99,"#fff",3) + flower(70,84,"#fff",2.700) + flower(80,92,"#ffd0e0",3) + flower(68,99,"#fff",3) + f("M39 72l11 19 11-19z",k) + f("M39 69.500L49 89l-9 2-7-17zM61 69.500L51 89l9 2 7-17z",c) + shade("M39 69.500L49 89l-9 2-7-17zM61 69.500L51 89l9 2 7-17z",.18) + ln("M50 90v14", "#000",1.500,'opacity=".25"'),
  // The app's own shirt: always dark, with the logo glowing in the picked color.
  logo: (c, k) => { const glow = c === WEAR.graphite ? "#c9d3da" : `color-mix(in srgb, ${c} 86%, #fff)`; return `<path d="${TRUNK}" fill="#14181b"/><g style="fill:${glow}"><path d="M10.500 88.500L24 77.800l3.200-1.100L9 92zM6.600 97.500Q7 94.500 8 92.800L32 74.900l2.600-.8L6.300 101z" opacity=".9"/><path d="M89.500 88.500L76 77.800l-3.200-1.100L91 92zM93.400 97.500q-.4-3-1.400-4.700L68 74.900l-2.600-.8L93.700 101z" opacity=".9"/><path d="M38 73.500q12 14 24 0" style="fill:${k};stroke:${glow}" stroke-width="2.600"/><g transform="translate(50.400 90.800) scale(.3)"><path d="${LOGO}" fill-rule="evenodd" style="stroke:${glow}" stroke-width="15" stroke-linejoin="round" opacity=".13"/><path d="${LOGO}" fill-rule="evenodd" style="stroke:${glow}" stroke-width="7" stroke-linejoin="round" opacity=".2"/><path d="${LOGO}" fill-rule="evenodd"/></g></g>${SLEEVES}`; },
});
const HALF = 'fill="var(--k2)" opacity=".4"', soft = (d, w) => `<path d="${d}" stroke="var(--k2)" stroke-width="${w}" opacity=".4" fill="none"/>`;
// What's behind the character in the round picture.
const BACK = {
  plain: `<circle cx="50" cy="50" r="43" fill="var(--k2)" opacity=".38"/>`,
  burst: `<path d="${Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, q = (t) => `${(50 + 90 * Math.cos(t)).toFixed(0)} ${(48 + 90 * Math.sin(t)).toFixed(0)}`; return `M50 48L${q(a)}L${q(a + 0.26)}z`; }).join("")}" ${HALF}/>`,
  dots: `<g ${HALF}>${Array.from({length:42},(_,i) => `<circle cx="${(i%6)*19+(Math.floor(i/6)%2?10:1)}" cy="${Math.floor(i/6)*16}" r="4"/>`).join("")}</g>`,
  half: `<path d="M100-3v106H0z" ${HALF}/>`,
  lanes: soft("M8 103C10 40 40 10 103 6M28 103C30 60 55 32 103 28M-8 103C-6 20 30-14 103-16",5),
  grid: soft("M10-3v106M30-3v106M50-3v106M70-3v106M90-3v106M0 10h100M0 30h100M0 50h100M0 70h100M0 90h100",1.800),
  confetti: `<g fill="var(--k2)" opacity=".8">${[[8,12,20],[22,30,70],[12,55,10],[90,14,45],[80,36,15],[92,60,80],[30,8,50],[68,8,10],[6,82,60],[94,86,30],[50,3,80]].map(([x,y,a]) => `<rect x="${x}" y="${y}" width="6" height="3" rx="1" transform="rotate(${a} ${x} ${y})"/>`).join("")}</g>`,
  plates: `<g fill="none" stroke="var(--k2)" opacity=".45"><circle cx="50" cy="48" r="45" stroke-width="5"/><circle cx="50" cy="48" r="34" stroke-width="2.500"/><circle cx="50" cy="48" r="55" stroke-width="2.500"/></g>`,
  stars: `<g fill="var(--k2)" opacity=".6">${[[12,14,6],[86,18,7],[10,48,4],[92,50,5],[26,4,3.500],[72,4,4],[6,80,5],[95,84,4]].map(a=> `<path d="${star(...a)}"/>`).join("")}</g>`,
};
const COVERED = ["cap", "back", "beanie", "helmet", "swim", "bandana", "cowboy", "propeller", "tophat", "sunhat", "santa"], LOW = ["long", "bob", "pony", "braids", "wavy", "dreads", "bangs", "sidebraid"], TALL = ["bun", "afro", "bigcurl"]; // hair that still shows from under a hat
const FLAT = { thin: "M29 38v7l2.500-3V36zM71 38v7l-2.500-3V36z", short: "M29 38v7l2.500-3V36zM71 38v7l-2.500-3V36z" };
for (const k of ["slick", "quiff", "mullet"]) FLAT[k] = FLAT.short;
for (const k of LOW) FLAT[k] = "M28 36v11l3.500-5 1-7zM72 36v11l-3.500-5-1-7z";

// ---- Faces. Moods that are missing here have the normal eyes or eyebrows ----
const shut = ln("M38 47q3.500-4 7 0M55 47q3.500-4 7 0", DARK, 2.3), tear = (x, y, k = 1) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 0q-3.400 5 0 6.800 3.400-1.800 0-6.800z" fill="#6cc4ff"/>`, drop = tear(68.5, 33, 1.1);
const both = (draw) => [41.5, 58.5].map(draw).join("");
const EYES = {
  laugh: shut, shy: shut, dizzy: ln("M39 43.500l5 5M44 43.500l-5 5M56 43.500l5 5M61 43.500l-5 5", DARK, 2.1),
  angry: both((x) => `<ellipse cx="${x}" cy="46.500" rx="2.500" ry="2.700" fill="${DARK}"/>`), yell: both((x) => `<ellipse cx="${x}" cy="46.500" rx="2.500" ry="2.700" fill="${DARK}"/>`),
  locked: both((x) => f(`M${x - 3.600} 45.200h7.200q-.6 3.400-3.600 3.400t-3.600-3.400z`, DARK) + dot(x + 1, 46.3, 0.7, "#fff")),
  bored: both((x) => f(`M${x - 3.600} 46h7.200q-.3 3.300-3.600 3.300T${x - 3.600} 46z`, DARK) + ln(`M${x - 4} 45.800h8`, DARK, 1.8)),
  tired: ln("M38 45.500q3.500 3.200 7 0M55 45.500q3.500 3.200 7 0", DARK, 2.3),
  cry: both((x) => `<ellipse cx="${x}" cy="46.500" rx="3.400" ry="3.900" fill="${DARK}"/>` + dot(x + 1.1, 45, 1.3, "#fff") + dot(x - 1, 48.3, 0.8, "#fff")),
  nervous: both((x) => dot(x, 45.5, 4, "#fff", 'stroke="#000" stroke-opacity=".15" stroke-width=".8"') + dot(x, 45.8, 1.7, DARK)),
};
const BROWS = {
  angry: "M36.500 38.800l8.500 4M63.500 38.800l-8.500 4", yell: "M36.500 38l8.500 4.500M63.500 38l-8.500 4.500", locked: "M36.500 41l8.800 1.800M63.500 41l-8.800 1.800", game: "M37 39.500q4-2 8 2M63 39.500q-4-2-8 2",
  doubt: "M37 42.500l8 .4M55 38.500q4-4.500 8.500-1", bored: "M37 41.500h8M55 41.500h8", tired: "M37 41.500q4-3 8-3.500M63 41.500q-4-3-8-3.500", cry: "M37 41.500q4-4 8-4.500M63 41.500q-4-4-8-4.500", nervous: "M37 39.500q4-3.500 8-3.500M63 39.500q-4-3.500-8-3.500", sad: "M37 42.500q4-3.500 8-4M63 42.500q-4-3.500-8-4",
};
const open = (d) => f(d, "#7a1f2b"), say = (d, w = 2.2) => ln(d, DARK, w);
const MOUTH = {
  smile: say("M43 56q7 6 14 0"), wink: say("M44 56q8 6 13-1"), grin: open("M42 55h16q-1 8.500-8 8.500T42 55z") + f("M42.600 55h14.800l-.6 2.800H43.200z", "#fff"), calm: say("M44.500 57q5.500 2 11 0"), game: say("M44 58h9l4-1.500"), sad: say("M43.500 62.500q6.500-6 13 0"),
  laugh: open("M40.500 54h19q0 12-9.500 12t-9.500-12z") + f("M41 54h18l-.6 3.200H41.600z", "#fff") + f("M45 63.500q5-4 10 0-5 4-10 0z", "#ef6f7d"),
  tongue: ln("M42 55.500q8 5 16 0",DARK,2.200) + f("M47.500 57.800h7.500v4.500a3.700 3.700 0 0 1-7.500 0z", "#ef6f7d") + ln("M51.200 58.500v3", "#b8404f",1.100),
  smirk: ln("M44 58.500q8 1.500 13-4",DARK,2.200),
  dizzy: ln("M42 58.500q2-3 4 0t4 0 4 0 4 0",DARK,2),
  shy: ln("M45 56.500q5 4 10 0",DARK,2.100) + `<ellipse cx="36.500" cy="53" rx="4.500" ry="2.800" fill="#f0506a" opacity=".45"/><ellipse cx="63.500" cy="53" rx="4.500" ry="2.800" fill="#f0506a" opacity=".45"/>`,
  angry: say("M43.500 60q6.500-5 13 0"), locked: say("M44.500 58.500h11", 2.4), doubt: say("M44 57.500q5 2.500 12.500 1.500"), bored: say("M44 58.800h12"), nervous: say("M42.500 58.500q1.900-2.600 3.800 0t3.800 0 3.800 0 3.800 0", 2) + drop,
  yell: open("M42.500 55.500q7.500-3 15 0 1.500 9.500-7.500 9.500t-7.500-9.500z") + f("M43.200 55.800q6.800-2.500 13.600 0l-.3 2.400q-6.500-1.800-13 0z", "#fff") + f("M45.500 62.700q4.500-2.700 9 0-4.500 3.300-9 0z", "#ef6f7d"),
  tired: `<ellipse cx="50" cy="59.500" rx="4.200" ry="3.600" fill="#7a1f2b"/>` + f("M47 60.700q3-1.700 6 0-.5 2.400-3 2.400t-3-2.400z", "#ef6f7d") + drop + tear(32, 39, 0.8),
  cry: open("M43.500 62.500q0-6.500 6.500-6.500t6.500 6.500q-6.500-2.600-13 0z") + tear(37.8, 50) + tear(62.2, 50) + tear(36.3, 58, 0.7) + tear(63.7, 58, 0.7),
};
// Everything around the eyes. shut: a closed eye on the right has none.
// Every shape in every color. s is 1 for the left one and -1 for the right one, c the color, nothing for dark.
const white = (x, a, b) => `<ellipse cx="${x}" cy="46" rx="${a}" ry="${b}" fill="#fff" stroke="${DARK}" stroke-width="1.100"/>`;
const ball = (x, y, r, c) => (c ? dot(x, y, r + 0.2, c) + dot(x, y, r * 0.55, DARK) : dot(x, y, r, DARK)) + dot(x + 0.8, y - 0.9, 0.8, "#fff");
const dark = (x, a, b, c) => `<ellipse cx="${x}" cy="46" rx="${a}" ry="${b}" fill="${DARK}"/>${c ? `<ellipse cx="${x}" cy="${46 + b * 0.42}" rx="${a * 0.62}" ry="${b * 0.42}" fill="${c}"/>` : ""}`;
const SHAPES = {
  plain: (x, s, c) => `<ellipse cx="${x}" cy="46" rx="${c ? 2.8 : 2.5}" ry="${c ? 3.2 : 2.9}" fill="${DARK}"/>` + (c ? dot(x, 46.2, 2, c) + dot(x, 46.2, 1, DARK) : "") + dot(x + 0.9, 45, 0.9, "#fff"),
  big: (x, s, c) => dark(x, 3.2, 3.8, c) + dot(x + 1.1, 44.6, 1.2, "#fff") + (c ? "" : dot(x - 1, 47.6, 0.6, "#fff")),
  round: (x, s, c) => white(x, 4.5, 4.5) + ball(x, 46.2, 2.5, c),
  half: (x, s, c, k) => white(x, 4.4, 4) + ball(x, 47, 2.2, c) + f(`M${x - 5.2} 46a5.200 4.800 0 0 1 10.400 0z`, k) + ln(`M${x - 4.7} 45.900h9.400`, DARK, 1.5),
  starry: (x, s, c) => dark(x, 3.9, 4.4, c) + f(star(x + 0.5, 44.7, 2.1), "#fff") + (c ? "" : dot(x - 1.3, 48.2, 0.7, "#fff")),
};
const WIDE = (d, closed) => ({ // for eyes that are bigger than the plain ones
  lash: ln([[41.5, 1], [58.5, -1]].slice(0, closed ? 1 : 2).map(([x, s]) => `M${x - 3.6 * s} 43.400l${-2.4 * s}-1.800M${x - 1.8 * s} 42.200l${-1.3 * s}-2.400M${x - 4.5 * s} 45.300l${-2.6 * s}-.500`).join(""), DARK, 1.4),
  liner: ln(`M36.600 45.500q4.600-6 9.400 .2M36.600 45.500l-2.800-2.700${closed ? "" : "M63.400 45.500q-4.600-6-9.400 .2M63.400 45.500l2.800-2.700"}`, DARK, 1.8), sleepy: "",
});
const LIDS = (k, d, closed) => ({
  lash: ln(`M39.600 44.300l-3.200-1.700M39 46.200l-3.300-.3M40.800 43.100l-1.900-2.300${closed ? "" : "M60.400 44.300l3.200-1.700M61 46.200l3.300-.3M59.200 43.100l1.900-2.300"}`, DARK, 1.5),
  sleepy: f(`M38 45.600v-3.200h7v3.200z${closed ? "" : "M55 45.600v-3.200h7v3.200z"}`, k) + ln(`M38.200 45.600h6.600${closed ? "" : "M55.200 45.600h6.600"}`, DARK, 1.7),
  lines: ln("M34.500 44.500l-2.300-1.200M34.300 47l-2.500.3M65.500 44.500l2.300-1.200M65.700 47l2.500.3M38.500 51q3 1.300 6 0M55.500 51q3 1.300 6 0M41 32.500q9-2 18 0M43 28.500q7-1.500 14 0", d, 1.3),
  freckles: `<g fill="${d}"><circle cx="35" cy="52" r=".9"/><circle cx="38" cy="54" r=".9"/><circle cx="40.500" cy="51.700" r=".9"/><circle cx="59.500" cy="51.700" r=".9"/><circle cx="62" cy="54" r=".9"/><circle cx="65" cy="52" r=".9"/><circle cx="48" cy="52.500" r=".7"/></g>`,
  mole: dot(59,60.500,1.200,DARK),
  liner: ln("M37.600 45.500q4-4.500 7.800 0M62.400 45.500q-4-4.500-7.800 0M37.800 45.500l-3.200-2.500M62.200 45.500l3.200-2.500",DARK, 1.7),
});
const BEARD = (h, hi) => ({
  stubble: f("M30.500 48a19.500 20.500 0 0 0 39 0q-3 7-9 5-10.500-3-21 0-6 2-9-5z", h, 'opacity=".32"'), beard: f("M29.500 44v4a20.500 21.500 0 0 0 41 0v-4q-2 10-9 8-11.500-4-23 0-7 2-9-8z", h),
  stache: f("M50 52.500q-9-2-12.500 4 7 1.500 12.500-1.500 5.500 3 12.500 1.500-3.500-6-12.500-4z", h),
  goatee: f("M50 51.800q-6.500-1.600-10 2.200-2.600 3.200-1.400 8.500 1.600 6 6.400 9 3.400 2.200 5 3.700 1.600-1.500 5-3.700 4.800-3 6.400-9 1.200-5.300-1.400-8.500-3.500-3.800-10-2.200zM42.300 56q7.700-3 15.400 0 .5 7-7.700 7t-7.700-7z", h, 'fill-rule="evenodd"') + ln("M45.500 67l2 3M50 66.500v4.500M54.500 67l-2 3", hi, 1.1, 'opacity=".55"'),
  long: f("M29.500 44v6C29 62 29.500 72 33.500 79 36 84 40 83.500 42.500 86.500 46 89.500 54 89.500 57.500 86.500 60 83.500 64 84 66.500 79 70.500 72 71 62 70.500 50v-6q-2 10-9 8-11.500-4-23 0-7 2-9-8z", h) + ln("M36 65q0 7 3 13M43.500 70q.5 7 2.500 12M56.500 70q-.5 7-2.500 12M64 65q0 7-3 13", hi, 1.6, 'opacity=".55"'),
  handle: f("M50 52q-7-2-11 2-4 3-7-1 0 7 7 6 6 0 11-4 5 4 11 4 7 1 7-6-3 4-7 1-4-4-11-2z",h),
  soul: f("M46.300 61.300q1.900.9 3.700.2 1.800.7 3.700-.2.700 2.700-.9 4.700-1.300 1.700-2.800 2.800-1.500-1.100-2.800-2.800-1.600-2-.9-4.700z", h) + ln("M48.300 63.200l.6 2.400M51.700 63.200l-.6 2.400", hi, 0.9, 'opacity=".6"'),
  walrus: f("M50 50.500q-11-2-14 9 7 3 14-1 7 4 14 1-3-11-14-9z",h) + ln("M44 54l-2 4M50 53v4M56 54l2 4",hi,1.200,'opacity=".7"'),
  none: "",
});

// bare: without the round picture's background, for standing on a banner.
export function person(text, bare = false) {
  const m = charOf(text), [k, d] = SKIN[m.skin], [h, hi] = HAIR[m.hairc], c = WEAR[m.wear], g = WEAR[m.gearc], [behind, front, strand] = CUT[m.hair], hat = COVERED.includes(m.head), wink = m.mood === "wink";
  const own = m.shape !== "plain" || m.iris !== "plain", mood = own && ["angry", "yell", "locked", "bored", "nervous"].includes(m.mood) ? null : EYES[m.mood], tint = (i) => (m.iris === "odd" ? [IRIS.blue, IRIS.brown][i] : IRIS[m.iris]);
  const eye = (x, i) => SHAPES[m.shape](x, i ? -1 : 1, tint(i), k), eyes = mood ?? eye(41.5, 0) + (wink ? ln("M55 46.500q3.500-3 7 0", DARK, 2.2) : eye(58.5, 1));
  const lids = mood && ["lash", "sleepy", "liner"].includes(m.eyes) ? "" : (m.shape !== "plain" ? WIDE(d, wink)[m.eyes] : null) ?? LIDS(k, d, wink)[m.eyes] ?? "";
  const brows = ln(BROWS[m.mood] ?? "M37 40.500q4-2 8 0M63 40.500q-4-2-8 0", m.hair === "none" && m.hairc === "gray" ? d : h, m.eyes === "thick" ? 4 : 2.2);
  // A full beard hides the mouth, so that's drawn in the color of the skin. Mustaches go on top of it.
  const beard = BEARD(h, hi)[m.beard], over = ["stache", "handle", "walrus"].includes(m.beard), mouth = ["beard", "long"].includes(m.beard) ? MOUTH[m.mood].replaceAll(`stroke="${DARK}"`, `stroke="${k}"`) : MOUTH[m.mood];
  return `<svg viewBox="0 ${bare ? -6 : -3} 100 ${bare ? 107 : 103}" aria-hidden="true">${bare ? "" : `<g class="k-${m.bg}"><path d="M0-3h100v103H0z" fill="var(--k3)"/>${BACK[m.pattern]}</g>`}
    ${behind && !(hat && TALL.includes(m.hair)) ? `<path d="${behind}" fill="${h}"/>${shade(behind, 0.16)}` : ""}<path d="M40 56h20v18Q50 88 40 74z" fill="${k}"/><path d="M40 62q10 10 20 0v7q-10 9-20 0z" fill="${d}"/>
    ${TOP[m.top](c, k, d)}<circle cx="29.500" cy="47" r="5" fill="${k}"/><circle cx="70.500" cy="47" r="5" fill="${k}"/><path d="M28.500 45q2 1 1 4M71.500 45q-2 1-1 4" stroke="${d}" stroke-width="1.400" fill="none" stroke-linecap="round"/>
    <path d="M30 37a20 21 0 0 1 40 0v11C70 60 61 69 50 69S30 60 30 48z" fill="${k}"/><circle cx="36.500" cy="53" r="3.600" fill="#e8593f" opacity="${m.mood === "angry" || m.mood === "yell" ? ".34" : ".16"}"/><circle cx="63.500" cy="53" r="3.600" fill="#e8593f" opacity="${m.mood === "angry" || m.mood === "yell" ? ".34" : ".16"}"/>
    ${over ? "" : beard}${eyes}${lids}${brows}<path d="M50 48.500q2 2.500-.5 3" fill="none" stroke="${d}" stroke-width="1.700" stroke-linecap="round"/>${mouth}${over ? beard : ""}
    ${front && !hat ? `<path d="${front}" fill="${h}"/>${strand && !hat ? `<path d="${strand}" fill="none" stroke="${hi}" stroke-width="2.200" stroke-linecap="round"/>` : ""}` : hat && FLAT[m.hair] ? `<path d="${FLAT[m.hair]}" fill="${h}"/>` : ""}
    ${FACE[m.face] ?? ""}${m.head === "none" ? "" : HEAD[m.head](g, m.hair === "none" ? k : h)}${NECK[m.neck] ?? ""}</svg>`;
}
