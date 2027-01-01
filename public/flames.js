// The flames. Colors are free, the others are bought with a challenge's tokens. All of them grow on day 1, 7, 30 and 100.
const FIRE = {
  orange: ["#ff4d1c", "#ff9a1f", "#ffe26b"], green: ["#0c9c3d", "#5fe04a", "#e6ff8a"], blue: ["#1c63ff", "#38b6ff", "#d3f6ff"],
  violet: ["#7a2cf5", "#c266ff", "#ffd6ff"], gold: ["#c98500", "#ffc62b", "#fff6c2"],
};
const stage = (n) => (n >= 100 ? 3 : n >= 30 ? 2 : n >= 7 ? 1 : 0);
const svg = (h, box, body, cls = "") => `<svg class="flame ${cls}" viewBox="${box}" style="height:${h}px" aria-hidden="true">${body}</svg>`;
const grown = (k, x, y, body) => `<g transform="translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})">${body}</g>`;
const grad = (id, stops, dir = `x1="0" y1="1" x2="0" y2="0"`) => `<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? "" : ` stop-opacity="${a}"`}/>`).join("")}</linearGradient>`;

// Fire made of separate tongues, so every one of them moves on its own.
const tongue = (x, w, h, i, fill, base = 114) => `<path class="tongue t${i % 5}" fill="${fill}" d="M${x - w} ${base}C${x - w * 1.35} ${base - h * 0.42} ${x - w * 0.15} ${base - h * 0.55} ${x + (i % 2 ? -3 : 3)} ${base - h}C${x + w * 0.25} ${base - h * 0.66} ${x + w * 1.4} ${base - h * 0.46} ${x + w} ${base}q${-w} ${w * 0.55} ${-2 * w} 0z"/>`;
function blaze(id, s, [hot, mid, deep], spread = 1, high = 1) {
  const tall = [58, 82, 104, 118][s] * high, wide = [0.66, 0.9, 1.05, 1.15][s] * spread, set = (list, fill, from) => list.map(([x, w, h], i) => tongue(50 + x * wide, w * wide, h * tall, i + from, fill)).join("");
  return { defs: grad(`${id}a`, [[0, mid], [1, deep]]) + grad(`${id}b`, [[0, hot], [1, mid]]) + grad(`${id}c`, [[0, "#fff"], [1, hot]]),
    back: set([[-36, 13, 0.66], [36, 13, 0.7], [-20, 17, 0.9], [21, 17, 0.94], [0, 20, 1.08]], `url(#${id}a)`, 0) + set([[-28, 11, 0.5], [29, 11, 0.54], [-11, 14, 0.72], [13, 14, 0.76]], `url(#${id}b)`, 2),
    front: set([[-22, 10, 0.24], [22, 10, 0.26], [0, 14, 0.2]], `url(#${id}b)`, 1) + set([[-10, 7, 0.14], [11, 7, 0.15]], `url(#${id}c)`, 3),
    embers: s ? [[16, 60], [86, 52], [30, 22], [72, 16], [50, 4]].slice(0, s + 2).map(([x, y], i) => `<circle class="ember t${i % 5}" cx="${x}" cy="${y}" r="${2 - i * 0.2}" fill="${hot}"/>`).join("") : "" };
}

// Pixel: two pictures taking turns.
const PIX = [["....a.....", "....aa....", "...aaa..a.", ".a.aaba.a.", ".aaabbaaa.", "aaabbbbaaa", "aabbbcbbaa", "aabbccbbaa", "aabccccbaa", ".abbccbba.", "..aabbaa.."], [".....a....", "...aaa....", ".a.aaaa...", ".aaabba.a.", ".aabbbaaa.", "aaabbbbaaa", "aabbcbbbaa", "aabbccbbaa", "aabccccbaa", ".abbccbba.", "..aabbaa.."]];
const tint = [{ a: "#ff4d1c", b: "#ff9a1f", c: "#ffe26b" }, { a: "#ff4d1c", b: "#ff9a1f", c: "#ffe26b" }, { a: "#f0321a", b: "#ff9a1f", c: "#fff3a8" }, { a: "#8b2cf5", b: "#ff4fa3", c: "#ffe26b" }];
const dots = (map, t) => map.map((r, y) => [...r].map((c, x) => (c === "." ? "" : `<rect x="${x * 4}" y="${4 + y * 4}" width="4.1" height="4.1" fill="${t[c]}"/>`)).join("")).join("");
const bits = (list, fill) => list.map(([x, y]) => `<rect x="${x}" y="${y}" width="4" height="4" fill="${fill}"/>`).join("");

// Ice: a flame frozen into facets. Every facet has its own shade, and light runs over them.
const P = { tip: [22, 0], a: [27, 10], b: [34, 20], c: [37, 32], d: [32, 43], e: [20, 47], f: [8, 43], g: [3, 32], h: [7, 21], i: [12, 25], j: [15, 13], m: [20, 17], n: [26, 26], o: [14, 33], p: [22, 34], q: [17, 24] };
const FACETS = ["tip a m 6", "tip m j 2", "a b n 4", "a n m 5", "j m q 1", "j q i 3", "i q o 0", "h i g 2", "i o g 4", "m n q 6", "q n p 3", "q p o 5", "b c n 2", "n c p 4", "c d p 1", "d e p 3", "o p e 6", "o e f 2", "g o f 1"].map((s) => { const [x, y, z, k] = s.split(" "); return [[P[x], P[y], P[z]].map((q) => q.join(" ")).join("L"), Number(k)]; });
const COLD = ["#1566c0", "#2583dd", "#46a4ee", "#6fc3f8", "#9adcfd", "#c6f0ff", "#f0fcff"], FROZEN = "M22 0L27 10 34 20 37 32 32 43 20 47 8 43 3 32 7 21 12 25 15 13z";
const flake = (x, y, r, i) => `<g class="flake t${i}" stroke="#e8fbff" stroke-width="1.2" stroke-linecap="round">${[0, 60, 120].map((d) => `<path d="M${x} ${y - r}v${r * 2}" transform="rotate(${d} ${x} ${y})"/>`).join("")}</g>`;
const shard = (x, y, h, w, lean) => `<g transform="rotate(${lean} ${x} ${y})"><path d="M${x} ${y - h}L${x + w} ${y - h * 0.6}V${y}H${x}z" fill="#2583dd"/><path d="M${x} ${y - h}L${x - w} ${y - h * 0.55}V${y}H${x}z" fill="#9adcfd"/><path d="M${x} ${y - h}l${w * 0.35} ${h * 0.4}L${x} ${y}l${-w * 0.3} ${-h * 0.55}z" fill="#f0fcff" opacity=".85"/></g>`;

// Small pieces the bigger flames are drawn with.
const fillIn = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`, line = (d, color, w = 2, more = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const edge = (color, w) => `stroke="${color}" stroke-width="${w}" stroke-linejoin="round"`, mirrored = (x) => `${x}<g transform="matrix(-1 0 0 1 100 0)">${x}</g>`;
const halo = (id, color, strong = 0.6) => `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${strong}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const drift = (list, fill) => list.map(([x, y, r], i) => `<circle class="ember t${i % 5}" cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join("");
const zap = (d, color, i) => `<g class="arc t${i}">${line(d, color, 4.4, `opacity=".35"`)}${line(d, color, 1.7)}${line(d, "#fff", 0.8)}</g>`;
// Calm fire: rounded shapes inside each other that only breathe. One set for each stage.
const CALM = [
  ["M50 120C28 120 15 110 16 95C22 98 26 97 27 90C32 93 34 97 35 101C42 96 41 88 47 82C50 90 57 93 60 99C64 96 65 92 65 88C73 92 75 98 76 101C80 100 82 97 83 93C88 108 74 120 50 120Z"],
  ["M50 120C18 120 4 102 8 80C11 67 20 62 20 49C29 54 33 61 34 69C40 58 38 45 47 30C53 44 66 50 67 66C71 62 73 57 72 50C84 58 95 72 92 88C89 108 76 120 50 120Z", "M50 120C27 120 14 106 18 90C21 80 29 77 30 66C37 71 40 76 41 82C47 72 46 62 54 50C58 62 68 66 68 79C72 76 74 73 74 68C82 75 87 84 84 94C81 110 70 120 50 120Z"],
  ["M50 120C14 120-4 98 2 70C6 54 16 46 13 24C25 32 32 42 33 53C41 38 35 14 50-12C56 12 73 22 73 44C79 38 82 29 80 16C96 32 105 54 99 78C95 104 80 120 50 120Z", "M50 120C22 120 7 101 13 79C17 65 26 60 26 44C35 51 39 58 40 66C47 52 45 34 54 16C59 34 71 42 71 59C76 54 78 49 78 41C88 52 95 68 90 84C86 106 72 120 50 120Z"],
  ["M50 120C10 120-10 94 0 62C4 50-4 38-8 24C8 26 20 36 24 50C34 34 22 10 34-14C38 2 48 8 52 22C60 10 58-4 68-18C72 4 84 16 80 40C90 34 96 24 108 20C102 36 104 50 104 66C106 100 84 120 50 120Z", "M50 120C18 120 4 98 11 74C15 60 24 54 22 36C32 42 38 52 39 60C47 46 40 28 48 10C54 24 64 30 66 46C72 38 72 26 78 18C82 32 96 48 92 76C90 104 74 120 50 120Z", "M50 120C26 120 14 104 20 86C24 74 32 70 32 56C40 62 43 68 44 75C50 64 50 52 57 40C60 54 70 60 69 74C73 70 75 66 75 60C83 69 87 80 83 92C80 110 69 120 50 120Z"],
];
const LAP = ["", "M50 120C34 120 23 115 20 106C29 108 34 111 37 113C42 109 46 108 50 105C54 109 58 110 63 113C67 110 72 108 80 106C77 115 66 120 50 120Z", "M50 120C28 120 14 110 13 94C22 98 26 104 28 108C30 102 30 98 35 93C38 100 42 104 46 106C48 102 50 99 54 96C56 102 60 105 64 106C66 101 69 98 71 92C76 98 77 102 77 106C80 102 84 98 88 92C88 110 72 120 50 120Z", "M50 120C24 120 8 108 8 84C18 90 22 98 25 104C28 96 26 90 32 82C36 92 40 99 45 102C48 96 48 92 54 86C57 95 60 100 64 102C67 95 66 88 72 80C77 90 78 96 77 102C82 96 86 90 93 82C95 108 76 120 50 120Z"];
const GLOW = [["#8f1414", "#e8481a", "#ffae3d", "#ffe08a"], ["#b3121d", "#ff4d12", "#ffb020", "#fff1b0"], ["#c40f1f", "#ff5a10", "#ffc42e", "#fffbd6"], ["#046b3c", "#17b455", "#a6f34a", "#f6ffd0"]];

const STYLES = {
  pixel(s, h) {
    const t = tint[s];
    return svg(h, "0 0 40 48", grown([0.62, 0.86, 1.02, 1.14][s], 20, 48, `<g class="fa">${dots(PIX[0], t)}</g><g class="fb">${dots(PIX[1], t)}</g>${s >= 2 ? `<g class="fa">${bits([[-3, 12], [38, 6]], t.c)}</g><g class="fb">${bits([[-1, 4], [36, 14]], t.b)}</g>` : ""}${s > 2 ? `<g class="fb">${bits([[6, 0], [30, -4]], "#fff")}</g>` : ""}`));
  },
  ice(s, h) {
    return svg(h, "0 0 40 48", `<defs><clipPath id="ice"><path d="${FROZEN}"/></clipPath>${grad("icel", [[0, "#fff", 0], [0.5, "#fff", 0.95], [1, "#fff", 0]], `x1="0" y1="0" x2="1" y2="0"`)}</defs>${grown([0.62, 0.84, 1, 1.1][s], 20, 48, `
      ${s >= 1 ? shard(7, 47, 20, 4, -24) + shard(33, 47, 22, 4, 24) : ""}${s >= 2 ? shard(3, 47, 14, 3.4, -46) + shard(37, 47, 15, 3.4, 46) + shard(12, 47, 34, 3.6, -15) + shard(31, 47, 36, 3.6, 13) : ""}
      ${FACETS.map(([d, k]) => `<path d="M${d}z" fill="${COLD[k]}" stroke="${COLD[k]}" stroke-width=".4"/>`).join("")}
      <g clip-path="url(#ice)"><path class="shine" d="M-16 -4h9L5 52h-9z" fill="url(#icel)"/><ellipse class="core" cx="21" cy="35" rx="8" ry="10" fill="#fff" opacity=".35"/></g>
      <path d="${FROZEN}" fill="none" stroke="#e8fbff" stroke-width=".9" stroke-linejoin="round"/>
      <ellipse class="mist" cx="15" cy="46.5" rx="15" ry="2.6" fill="#d3f6ff" opacity=".5"/><ellipse class="mist two" cx="26" cy="47.5" rx="14" ry="2.2" fill="#fff" opacity=".4"/>
      ${s >= 2 ? flake(3, 12, 3, 0) + flake(37, 7, 3.4, 2) : ""}${s > 2 ? flake(8, 1, 2.6, 3) + flake(41, 20, 2.4, 4) + flake(-2, 24, 2.4, 1) : ""}`)}`);
  },
  // A flame split by a bolt with two cut sides, a bright one and a dark one.
  bolt(s, h) {
    const id = `bo${s}`, late = s > 2, [deep, mid, rim] = late ? ["#2a0b7a", "#8a3dff", "#d9a8ff"] : ["#0b2a8f", "#1f7bff", "#7fe3ff"], [far, near] = CALM[1];
    return svg(h, "0 0 100 120", `<defs>${grad(`${id}a`, [[0, mid], [0.55, deep], [1, "#0a1238"]], `x1="0" y1="1" x2="0" y2="0"`)}${grad(`${id}b`, [[0, rim], [1, mid]])}${grad(`${id}c`, [[0, "#ffab00"], [0.45, "#ffe14a"], [1, "#fffdf0"]])}${grad(`${id}d`, [[0, "#d43c00"], [0.5, "#ff8a00"], [1, "#ffc02e"]])}${halo(`${id}e`, mid)}</defs>${grown([0.7, 0.84, 0.95, 1][s], 50, 118, `
      <ellipse class="core" cx="50" cy="66" rx="60" ry="62" fill="url(#${id}e)"/>${fillIn(far, `url(#${id}a)`, `class="calm" ${edge(mid, 1.6)}`)}${fillIn(near, `url(#${id}b)`, `class="calm two" opacity=".5"`)}
      ${s > 0 ? zap("M33 64L18 58 14 42 2 36", rim, 1) + zap("M70 74L86 80 89 96 101 101", rim, 3) : ""}${s > 1 ? zap("M72 26L88 18 91 4 101-2", rim, 2) + zap("M34 96L16 100 10 114", rim, 4) : ""}
      <g class="strike">${fillIn("M82-16L25 65 49 60 27 124 86 41 60 46Z", "#0a1238", edge("#0a1238", 7))}${fillIn("M82-16L25 65 49 60 27 124 86 41 60 46Z", rim, edge(rim, 2.4))}${fillIn("M82-16L25 65 49 60 27 124 62 56 52 51Z", `url(#${id}c)`)}${fillIn("M82-16L52 51 62 56 27 124 86 41 60 46Z", `url(#${id}d)`)}${line("M80-12L52 51 62 56 30 117", "#fff", 1.3, `opacity=".9"`)}</g>`)}`);
  },
  ghost(s, h) {
    const id = `gh${s}`, late = s > 2, [low, mid, top] = late ? ["#5a1fd0", "#b98aff", "#fbf5ff"] : ["#2f6fe0", "#a9ccff", "#ffffff"], ink = "#121a3c", dark = "#0a1030", eye = late ? "#e07bff" : "#5cc8ff", drop = ([x, y], i) => fillIn(`M${x} ${y - 8}q6 7 0 12-6-5 0-12z`, mid, `class="ember t${i}"`);
    return svg(h, "0 0 100 120", `<defs>${grad(`${id}a`, [[0, low, 0.9], [0.38, mid], [1, top]])}${halo(`${id}b`, mid, 0.5)}</defs><ellipse class="core" cx="50" cy="62" rx="54" ry="58" fill="url(#${id}b)"/><g class="float">${grown([0.7, 0.84, 0.95, 1][s], 50, 116, `
      ${s ? `<g class="wave">${fillIn("M84 54Q102 56 104 38 94 44 86 42Z", top, edge(ink, 3))}</g><g class="wave two">${fillIn("M18 54Q0 52-2 36 8 42 18 40Z", top, edge(ink, 3))}</g>` : ""}
      ${fillIn("M54 6C78 6 90 24 88 46C86 70 72 82 60 90 48 98 40 104 44 116 24 116 14 100 24 86 10 84 12 64 15 48C18 24 32 6 54 6Z", `url(#${id}a)`, edge(ink, 3))}${line("M31 26Q24 36 24 50", "#fff", 5, `opacity=".95"`)}
      <g transform="translate(50 52) scale(.95) translate(-52 -72)">${fillIn("M28 50L46 60Q45 69 37 68 28 66 28 50ZM76 50L58 60Q59 69 67 68 76 66 76 50Z", dark)}<g class="core"><circle cx="39" cy="62.500" r="2.800" fill="${eye}"/><circle cx="65" cy="62.500" r="2.800" fill="${eye}"/></g>${fillIn("M32 74Q52 84 73 73 70 94 52 95 36 94 32 74Z", dark)}${fillIn("M36 77l4 6 4-4 4 6 4-5 4 5 4-6 4 4 4-7Q52 84 36 77z", "#fff")}</g>`)}</g>${s ? [[4, 88], [96, 80], [8, 20], [94, 18]].slice(0, s + 1).map(drop).join("") : ""}`);
  },
  // Embers at its chin on day 1, fire around it on day 7, a blaze on day 30 and a green inferno on day 100.
  skull(s, h) {
    const id = `sk${s}`, c = GLOW[s], glow = s > 2 ? "#b6ff5a" : "#ffb020", ink = "#120c0a", k = s ? 1 : 0.96, [a, b, d] = CALM[s];
    const bone = "M50 26L68 30 80 44 81 62 76 74 79 82 68 88 66 98 34 98 32 88 21 82 24 74 19 62 20 44 32 30Z";
    return svg(h, "0 0 100 120", `<defs>${grad(`${id}a`, [[0, c[1]], [1, c[0]]])}${grad(`${id}b`, [[0, c[2]], [1, c[1]]])}${grad(`${id}c`, [[0, c[3]], [1, c[2]]])}${grad(`${id}d`, [[0, "#8d8272"], [0.5, "#ddd2bd"], [1, "#fffaf0"]])}${halo(`${id}e`, c[1], 0.5)}</defs>
      ${s > 1 ? `<ellipse class="core" cx="50" cy="60" rx="66" ry="70" fill="url(#${id}e)"/>` : ""}${grown(k, 50, 120, `${fillIn(a, `url(#${id}a)`, `class="calm"`)}${b ? fillIn(b, `url(#${id}b)`, `class="calm two"`) : ""}${d ? fillIn(d, `url(#${id}c)`, `class="calm three" opacity=".9"`) : ""}`)}${drift([[18, 84, 1.8], [82, 78, 1.5], [14, 30, 2], [90, 22, 1.8], [34, 4, 1.7], [66, -6, 1.5], [100, 50, 1.6]].slice(0, [2, 3, 5, 7][s]), c[2])}
      ${grown([0.74, 0.8, 0.9, 0.92][s], 50, 114, `${fillIn("M50 26L68 30 80 44 81 62 76 74 79 82 68 88 66 104 58 112H42L34 104 32 88 21 82 24 74 19 62 20 44 32 30Z", ink, edge(ink, 5))}${fillIn(bone, `url(#${id}d)`)}${fillIn("M50 26L68 30 80 44 81 62 76 74 79 82 68 88 66 98H56L60 74 56 50Z", "#5c4f3e", `opacity=".35"`)}
      ${mirrored(`${fillIn("M24 56L45 65 44 77 32 78 25 69Z", ink)}${fillIn("M29 62L42 68 41 74 33 74Z", glow, `class="core"`)}${fillIn("M22 50L46 62 45 57 30 46Z", "#fffaf0", `opacity=".9"`)}${fillIn("M21 82L32 88 33 94 27 90Z", ink, `opacity=".5"`)}`)}${fillIn("M50 72L43 86 48 84 50 87 52 84 57 86Z", ink)}${fillIn("M35 92H65L63 108 57 112H43L37 108Z", ink)}
      ${[37.5, 42.7, 47.9, 53.1, 58.3].map((x) => fillIn(`M${x} 92h4.200l-.5 7h-3.200z`, "#fffaf0")).join("")}${[40.5, 45.6, 50.6, 55.6].map((x) => fillIn(`M${x} 110l.4-7h3.200l.4 7z`, "#ddd2bd")).join("")}${s > 1 ? line("M60 28L56 38 62 44 58 52", ink, 1.8) : ""}`)}
      ${s ? fillIn(LAP[s], `url(#${id}b)`, `class="calm three" ${s > 1 ? `transform="translate(0 ${s > 2 ? 42 : 30}) scale(1 ${s > 2 ? 0.65 : 0.75})"` : ""}`) : ""}${s ? fillIn(LAP[1], `url(#${id}c)`, `class="calm two"`) : fillIn("M50 120C38 120 28 117 25 110C32 111 36 113 39 115C43 111 47 110 50 107C53 111 58 112 62 115C66 112 70 111 76 110C72 117 62 120 50 120Z", `url(#${id}c)`, `class="calm two"`)}`, "tall");
  },
  // The black dragon: gold horns, cut scales, a wing behind it, and a blast of fire that grows with the streak.
  dragon(s, h) {
    const id = `dr${s}`, blue = s > 2, heat = blue ? ["#8ff0ff", "#2b8dff", "#3d22d8"] : ["#ffd23e", "#ff6a13", "#c4121f"], [hot, mid, deep] = heat, ink = "#07080c", f = blaze(id, s, heat, 1.25, 1.1), gold = `url(#${id}g)`, skin = `url(#${id}s)`, plate = `url(#${id}p)`, rim = blue ? "#7fc4ff" : "#ff9a4a";
    const jet = `<g class="breath">${fillIn("M118 48C128 40 132 30 130 20 142 30 146 42 138 54ZM140 82C152 80 158 72 160 62 166 78 160 92 146 96ZM118 106C126 112 128 120 126 128 136 120 138 110 132 102Z", deep, `class="lick"`)}${fillIn("M76 70C88 58 100 62 112 46C112 56 122 56 136 44C130 58 146 62 142 76C150 82 142 92 146 104C134 98 130 110 116 112C118 104 106 108 98 100C92 100 84 92 78 82Z", `url(#${id}x)`)}${fillIn("M78 71C90 63 100 68 111 58C112 66 122 66 130 60C127 70 137 74 132 82C138 90 130 96 130 102C120 96 116 104 106 102C106 96 92 94 80 82Z", mid)}${fillIn("M79 72C91 67 101 72 110 67C112 73 119 73 124 71C121 78 126 83 121 88C118 92 118 95 112 94C104 90 92 90 81 81Z", hot)}${fillIn("M80 73C90 71 98 76 106 74C110 78 112 80 108 84C100 86 90 85 82 80Z", "#fff")}</g>`;
    return svg(h, ["-4 -4 108 124", "-30 -4 162 124", "-32 -8 184 128", "-34 -12 202 132"][s], `<defs>${f.defs}${grad(`${id}g`, [[0, "#fff6cf"], [0.4, "#ffc63a"], [1, "#7d3f00"]], `x1="0" y1="0" x2="1" y2="1"`)}${grad(`${id}s`, [[0, "#0d0f17"], [0.55, "#232838"], [1, "#454e66"]])}${grad(`${id}p`, [[0, "#2c3347"], [1, "#8b97b5"]])}${grad(`${id}x`, [[0, mid], [1, deep]], `x1="0" y1="0" x2="1" y2="0"`)}${grad(`${id}w`, [[0, deep], [1, "#1a0a14"]])}${halo(`${id}h`, mid, 0.9)}</defs>${f.back}${f.embers}${grown([0.82, 0.92, 1, 1.04][s], 50, 116, `<g transform="translate(-9 0)">
      ${s ? `<g class="wing">${fillIn("M34 84C22 70 8 40-14 20-12 34-18 44-26 52-14 52-10 60-12 72-2 68 6 74 6 86 14 82 22 88 26 98Z", `url(#${id}w)`, edge(ink, 2.6))}${line("M33 82C20 62 6 36-13 21M25 72C12 58-6 52-24 52M28 80C16 72 2 70-11 72M30 88C22 82 14 82 7 85", rim, 1.5, `opacity=".75"`)}${fillIn("M-13 22L-22 6-4 18Z", gold, edge(ink, 1.6))}</g>` : ""}
      ${[[33, 50, -34], [22, 64, -52], [15, 80, -72], [14, 97, -88]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})">${fillIn(`M${x - 6} ${y + 2}L${x + 1} ${y - 15} ${x + 7} ${y + 2}Z`, gold, edge(ink, 1.8))}</g>`).join("")}
      ${fillIn("M16 122C6 100 10 78 24 62C32 52 40 46 50 42L68 66C57 74 54 86 58 100C60 110 64 116 68 122Z", skin, edge(ink, 3))}${[[48, 74], [44, 84], [44, 95], [47, 106]].map(([x, y]) => fillIn(`M${x} ${y}Q${x + 7} ${y + 3} ${x + 13} ${y - 2}L${x + 12} ${y + 6}Q${x + 6} ${y + 10} ${x - 1} ${y + 7}Z`, mid, `class="core" ${edge(ink, 1.2)}`)).join("")}
      ${[[30, 66], [23, 78], [34, 78], [20, 92], [31, 92], [22, 106], [33, 106]].map(([x, y]) => line(`M${x - 5} ${y}l5 6 5-6`, "#6d7895", 1.5, `opacity=".7"`)).join("")}
      ${fillIn("M62 30C54 20 48 4 52-16C57 0 66 10 74 32Z", gold, edge(ink, 2.2))}${fillIn("M50 54L26 46 39 57 20 62 39 66 27 80 54 72Z", plate, edge(ink, 2))}
      <circle class="core" cx="82" cy="72" r="26" fill="url(#${id}h)"/>${fillIn("M60 62L80 57 95 59 88 87 74 78 60 72Z", "#3a0509")}${fillIn("M66 66L82 62 91 64 85 80 75 75Z", mid, `class="core"`)}
      ${fillIn("M54 64L66 72 77 80 90 85 88 92 76 93 61 87 49 76Z", skin, edge(ink, 2.8))}${fillIn("M61 87L64 96 69 90ZM74 92L78 100 82 92Z", gold, edge(ink, 1.3))}${fillIn("M71 77L74 67 78 80ZM79 81L83 72 86 84Z", "#fff", edge(ink, 0.8))}
      ${fillIn("M38 50L43 35 56 25 70 29 77 36 91 41 101 49 101 57 94 61 81 58 68 62 58 69 45 67Z", skin, edge(ink, 2.8))}${fillIn("M56 25L70 29 77 36 91 41 101 49 86 47 72 40 56 36 44 40Z", plate)}${fillIn("M95 60L92 72 88 59.500ZM85 58.500L82.500 68 78.500 59ZM76 60L74 68 70.500 61.500Z", "#fff", edge(ink, 0.8))}${line("M58 66L69 60 81 56 94 59", rim, 1.3, `opacity=".8"`)}
      ${fillIn("M57 39L79 46 72 51 61 49Z", ink)}${fillIn("M61 42L76 46.500 71 49.500 63.500 47.500Z", blue ? "#d8fbff" : "#ffe14a", `class="core"`)}${line("M69 44.500L68.300 48.500", ink, 1.6)}${fillIn("M52 33L70 37 84 46 76 46 56 40Z", gold, edge(ink, 1.6))}${fillIn("M92 48l5 2-3.500 1.800z", ink)}
      ${fillIn("M52 34C36 30 18 16 10-10C26 6 44 12 64 27Z", gold, edge(ink, 2.4))}${line("M19 7l6-5M27 15l6-6M36 22l6-7M45 27l6-7", "#7d3f00", 1.6, `opacity=".75"`)}${line("M14-2C26 14 38 24 51 30", "#fff6cf", 1.4, `opacity=".8"`)}
      ${s ? grown([0, 0.8, 1.14, 1.34][s], 78, 73, jet) : ""}</g>`)}${f.front}`, s ? "tall far" : "tall");
  },
  // A solar eclipse: a crescent, then a ring of fire, then totality with its corona, and a blue one on day 100. The sky turns around it.
  eclipse(s, h) {
    const id = `ec${s}`, late = s > 2, [hot, mid, deep] = late ? ["#fff", "#9fd8ff", "#7a5cff"] : ["#fff", "#fff0cf", "#ffb057"], R = 27, ray = (r, len, w, o) => `<path transform="rotate(${r.toFixed(1)} 50 58)" d="M${50 - w} ${61 - R}Q${50 - w * 0.25} ${(58 - R - len * 0.45).toFixed(1)} 50 ${(58 - R - len).toFixed(1)} ${50 + w * 0.25} ${(58 - R - len * 0.45).toFixed(1)} ${50 + w} ${61 - R}Z" fill="url(#${id}a)" opacity="${o}"/>`;
    const rays = (n, from, len, w, o) => Array.from({ length: n }, (_, i) => { const r = from + (i * 360) / n, side = Math.sin((r * Math.PI) / 180) ** 2; return ray(r, len * (0.5 + 0.75 * side + (i % 3) * 0.12), w, o); }).join("");
    const radial = (name, stops, more = "") => `<radialGradient id="${id}${name}" ${more}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</radialGradient>`, disc = (r, fill, cls = "") => `<circle class="${cls}" cx="50" cy="58" r="${r}" fill="${fill}"/>`;
    const moon = (x, y, r) => `<g transform="translate(${x} ${y})">${disc(r, `url(#${id}c)`)}<g fill="#2a3050" opacity=".55"><circle cx="42" cy="50" r="5"/><circle cx="57" cy="66" r="6.500"/><circle cx="60" cy="48" r="2.600"/><circle cx="42" cy="70" r="3"/><circle cx="50" cy="41" r="1.800"/></g></g>`;
    const around = (r, secs, from, body) => `<g class="orbit" style="--s:${secs}s;--o:${from}deg"><g transform="translate(50 ${58 - r})">${body}</g></g>`;
    const stars = [[8, 22], [92, 14], [16, 98], [90, 96], [30, 4], [74, 112], [2, 62], [99, 54]].slice(0, [3, 5, 8, 8][s]).map(([x, y], i) => `<path class="twinkle t${i % 5}" fill="#fff" d="${i % 3 ? `M${x - 1} ${y}a1 1 0 0 0 2 0 1 1 0 0 0-2 0z` : `M${x} ${y - 3.6}l.9 2.700 2.700.9-2.700.9-.9 2.700-.9-2.700-2.700-.9 2.700-.9z`}"/>`).join("");
    const sun = s === 0 ? disc(40, `url(#${id}b)`, "core") + disc(R, "#ffc53d") + `<circle cx="50" cy="58" r="${R}" fill="none" stroke="#fff3c4" stroke-width="1.600"/>` + moon(-9, -5, R - 1)
      : s === 1 ? disc(48, `url(#${id}b)`, "core") + disc(R + 3, "#ff9a2a") + disc(R + 2, "#fff0b8") + moon(0, 0, R - 2)
      : `${disc(54, `url(#${id}b)`, "core")}<g class="${h > 90 ? "corona" : ""}">${rays(18, 0, 30, 6, 0.55)}</g><g class="${h > 90 ? "corona two" : ""}">${rays(14, 11, 38, 3.4, 0.8)}</g>${disc(R + 1.6, late ? "#d9b8ff" : "#ff6f91")}${disc(R + 0.8, "#fff")}
        ${[[118, 1], [205, 0.8], [262, 1.1]].map(([r, k]) => `<path class="core" transform="rotate(${r} 50 58)" d="M${50 - 4 * k} 31C${50 - 5 * k} ${31 - 7 * k} ${50 + 5 * k} ${31 - 8 * k} ${50 + 3.5 * k} 31" fill="none" stroke="${late ? "#ff8af0" : "#ff4f6d"}" stroke-width="1.700" stroke-linecap="round"/>`).join("")}${moon(0, 0, R)}
        <g class="glint"><circle cx="69.500" cy="38.500" r="17" fill="url(#${id}d)"/><path d="M69.500 12Q71 36 96 38.500 71 41 69.500 65 68 41 43 38.500 68 36 69.500 12Z" fill="#fff" opacity=".95"/></g>`;
    return svg(h, "0 0 100 116", `<defs>${radial("a", [[0.38, hot], [0.5, mid, 0.9], [0.72, deep, 0.5], [1, deep, 0]], `gradientUnits="userSpaceOnUse" cx="50" cy="58" r="66"`)}${radial("b", [[0.4, mid, 0.95], [0.56, deep, 0.5], [1, deep, 0]])}${radial("c", [[0, "#151a30"], [0.8, "#0a0d1c"], [1, "#04050c"]])}${radial("d", [[0, "#fff"], [0.25, "#fff", 0.9], [1, mid, 0]])}${radial("e", [[0, "#1b1f5c", 0.85], [0.6, "#161a4a", 0.5], [1, "#161a4a", 0]])}</defs>${grown([0.8, 0.84, 0.88, 0.9][s], 50, 58, `
      ${disc(64, `url(#${id}e)`)}${stars}${sun}
      ${s > 0 ? around(46, [0, 16, 13, 11][s], 0, `<circle r="4.200" fill="#4fa8ff"/><path d="M-3.500-1.500q3-2 5 0t2 2.500M-2 2.500q2-1 4 0" stroke="#8ef0a8" stroke-width="1.500" fill="none"/>`) : ""}${s > 1 ? around(57, 21, 150, `<circle r="4.600" fill="#e8b36a"/><path d="M-4.300-1h8.600M-4 1.600h8" stroke="#b97a3a" stroke-width="1"/><ellipse rx="9" ry="2.600" transform="rotate(-18)" fill="none" stroke="#ffe2ae" stroke-width="1.500"/>`) : ""}
      ${late ? `<g class="comet"><path d="M0 0Q-16-3-34-12-18 0-34 2-16 4 0 3Z" fill="#bfe6ff" opacity=".75"/><circle r="3" cy="1.500" fill="#fff"/></g>` : ""}`)}`);
  },
  // Northern lights inside the fire, under a night sky. Only for a whole year of the global event.
  aurora(s, h) {
    const id = `au${s}`, [shape, inner] = [CALM[s][0], CALM[s][1]], top = [82, 30, -8, -16][s];
    const veil = (x, w, tall, fill, i) => `<path class="tongue t${i % 5}" fill="url(#${id}${fill})" d="M${x - w} 122C${x - w * 1.7} ${122 - tall * 0.35} ${x + w * 0.5} ${122 - tall * 0.5} ${x - w * 0.5} ${122 - tall}C${x + w * 0.9} ${122 - tall * 0.82} ${x + w * 2.1} ${122 - tall * 0.42} ${x + w} 122Z"/>`, high = 122 - top;
    const stars = [[36, 92, 1.2], [63, 84, 1], [50, 64, 1.5], [28, 76, 1], [72, 62, 1.2], [44, 38, 1.3], [60, 30, 1], [32, 46, 1]].slice(0, [2, 4, 6, 8][s]).map(([x, y, k], i) => `<path class="twinkle t${i % 5}" fill="#fff" d="M${x} ${y - 3 * k}l${0.8 * k} ${2.200 * k} ${2.200 * k} ${0.8 * k}-${2.200 * k} ${0.8 * k}-${0.8 * k} ${2.200 * k}-${0.8 * k}-${2.200 * k}-${2.200 * k}-${0.8 * k} ${2.200 * k}-${0.8 * k}z"/>`).join("");
    return svg(h, "-8 -20 116 144", `<defs>${halo(`${id}h`, "#3cf2c0", 0.5)}${grad(`${id}n`, [[0, "#102a63"], [0.6, "#1b1450"], [1, "#0c0a2c"]])}${grad(`${id}a`, [[0, "#d8ffe9"], [0.25, "#3df5a6"], [0.7, "#22b8cf", 0.7], [1, "#7c4dff", 0.1]])}${grad(`${id}b`, [[0, "#fff"], [0.2, "#8dffd0"], [0.6, "#a06bff", 0.75], [1, "#ff6bd6", 0.1]])}${grad(`${id}r`, [[0, "#22b8cf"], [0.45, "#3df5a6"], [1, "#b48cff"]])}<clipPath id="${id}c"><path d="${shape}"/></clipPath></defs>
      <ellipse class="core" cx="50" cy="78" rx="62" ry="60" fill="url(#${id}h)"/>${fillIn(shape, `url(#${id}n)`)}<g clip-path="url(#${id}c)">${[[18, 12, 0.66, "b", 0], [84, 12, 0.7, "a", 1], [34, 12, 0.86, "a", 2], [66, 12, 0.9, "b", 3], [50, 11, 0.72, "a", 4]].map(([x, w, k, f, i]) => veil(x, w, high * k, f, i)).join("")}${stars}</g>
      ${line(shape, `url(#${id}r)`, 2.600)}${inner ? line(inner, "#d8ffe9", 1, `opacity=".28"`) : ""}${s ? drift([[6, 50, 1.8], [96, 44, 1.6], [20, 16, 1.4], [84, 8, 1.5]].slice(0, s + 1), "#8dffd0") : ""}
      ${s > 2 ? `<g class="comet"><path d="M0 0Q-16-3-34-12-18 0-34 2-16 4 0 3Z" fill="#c9ffe8" opacity=".75"/><circle r="2.600" cy="1.500" fill="#fff"/></g>` : ""}`, "tall far");
  },
};
// These two have so much detail that they're drawn a good deal bigger than a plain flame.
const BIG = { eclipse: 1.35, aurora: 1.4, dragon: 1.6, skull: 1.45, ghost: 1.22, bolt: 1.3, ice: 1.15, pixel: 1 };

export function flame(n, look = "orange", size = 40) {
  if (look === "duck") return svg(size, "0 0 40 48", `<path fill="#ffd23e" d="M5 32c-1-4 1-6 4-5 3 2 6 2 8 0-4-3-5-7-4-11 1-5 5-8 10-8s9 4 9 9c0 4-2 6-3 9 5 2 7 6 6 10-1 5-7 8-15 8S6 40 5 32z"/><path fill="#ff8a1f" d="M31 14l8 2c0 3-3 5-8 4z"/><circle cx="25" cy="15" r="1.900" fill="#101c15"/><path fill="none" stroke="#e0a800" stroke-width="2" stroke-linecap="round" d="M14 33c3 4 9 4 13 0"/>`, "duck");
  if (!n) return svg(size, "0 0 40 48", `<path d="M20 6c3 8 12 13 12 24a12 12 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 3-4 4-10 3-18z"/>`, "out");
  if (Object.hasOwn(STYLES, look)) return STYLES[look](stage(n), Math.round(size * BIG[look]));
  const [a, b, c] = FIRE[look] ?? FIRE.orange, s = Math.min(1, 0.55 + Math.log10(n + 1) * 0.27); // day 1 is a spark, day 45 is full size
  const sparks = n >= 7 ? `<circle class="spark" cx="9" cy="16" r="1.600" fill="${b}"/><circle class="spark two" cx="32" cy="13" r="1.300" fill="${c}"/>` : "";
  const twin = n >= 30 ? `<path class="lick two" fill="${a}" d="M8 22c-5 5-7 9-5 15 1 4 5 7 9 8zM32 20c5 6 7 11 5 17-1 4-5 7-9 8z"/>` : "";
  const crown = n >= 100 ? `<path class="lick two" fill="${c}" opacity=".9" d="M12 6c1 4 4 5 4 9a4 4 0 0 1-8 0c0-3 3-4 4-9zM29 3c1 4 4 5 4 9a4 4 0 0 1-8 0c0-3 3-4 4-9z"/>` : "";
  return svg(size, "0 0 40 48", `<g transform="translate(20 47) scale(${s.toFixed(3)}) translate(-20 -47)">
    ${twin}${crown}<path class="lick" fill="${a}" d="M20 1c3 10 15 16 15 29a15 16 0 0 1-30 0c0-8 5-11 6-17 4 2 5 5 5 9 4-5 5-13 4-21z"/>
    <path class="lick two" fill="${b}" d="M20 15c2 7 10 10 10 19a10 11 0 0 1-20 0c0-5 3-7 4-11 3 2 3 4 3 6 2-3 3-8 3-14z"/>
    <path class="lick" fill="${c}" d="M20 28c1 4 5 6 5 10a5 6 0 0 1-10 0c0-4 4-5 5-10z"/></g>${sparks}`);
}
