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
const HEAT = [["#ffd84a", "#ff6a13", "#c4121f"], ["#7fe9ff", "#2f8dff", "#5b2bff"], ["#e4ff7a", "#38d94f", "#067a4a"]];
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

const zap = (d, w = 3.4, cls = "") => `<g class="arc ${cls}" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" stroke="#3f7bff" stroke-width="${w * 2.3}" opacity=".45"/><path d="${d}" stroke="#ffd93b" stroke-width="${w}"/><path d="${d}" stroke="#fffbe0" stroke-width="${w * 0.4}"/></g>`;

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
  bolt(s, h) {
    return svg(h, "0 0 40 48", `<defs><radialGradient id="orb"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffd93b"/><stop offset="1" stop-color="#3f7bff" stop-opacity="0"/></radialGradient></defs>${grown([0.66, 0.86, 1, 1.08][s], 20, 48, `
      <circle class="core" cx="20" cy="38" r="${[10, 12, 15, 18][s]}" fill="url(#orb)"/>
      ${s >= 1 ? zap("M12 44L5 34l5-1-5-12", 1.8, "t1") + zap("M28 44l8-11-5-1 4-13", 1.8, "t3") : ""}${s >= 2 ? zap("M9 45L0 40l2-7-5-5", 1.3, "t2") + zap("M31 45l9-6-2-6 5-6", 1.3, "t4") : ""}
      <g class="strike"><path d="M25 -1L8 27h9l-5 20L33 18H22z" fill="#3f7bff" opacity=".5" stroke="#3f7bff" stroke-width="5" stroke-linejoin="round"/><path d="M25 -1L8 27h9l-5 20L33 18H22z" fill="#ffc21a" stroke="#5b3a00" stroke-width="1.4" stroke-linejoin="round"/><path d="M25 -1L8 27h9l1.500-5L21 17z" fill="#fff3a8"/><path d="M12 47l5-20 5-9h11z" fill="#ff9a1f" opacity=".55"/></g>
      ${s > 2 ? `<g class="cloud"><path d="M5 3a6 6 0 0 1 8-6 8 8 0 0 1 15-1 6 6 0 0 1 8 7 4 4 0 0 1-2 5H7a4 4 0 0 1-2-5z" fill="#3a4358"/><path d="M5 3a6 6 0 0 1 8-6 8 8 0 0 1 15-1q-9 0-11 6Q11-1 5 3z" fill="#66718c"/></g>` : ""}`)}`);
  },
  ghost(s, h) {
    const eye = ["#1b2140", "#1b2140", "#1b2140", "#ff4fa3"][s], body = "M20 2C31 2 36 11 36 22v21q-3 5-6 0t-5 1-5 0-5 0-5-1-6 0V22C4 11 9 2 20 2z";
    return svg(h, "0 0 40 48", `<defs>${grad(`gh${s}`, [[0, s > 2 ? "#8d5bff" : "#7fb0ff", 0.55], [0.45, s > 2 ? "#cdb8ff" : "#cfe2ff"], [1, "#fff"]])}<radialGradient id="aura${s}"><stop offset="0" stop-color="${s > 2 ? "#a05bff" : "#7fb0ff"}" stop-opacity=".7"/><stop offset="1" stop-color="${s > 2 ? "#a05bff" : "#7fb0ff"}" stop-opacity="0"/></radialGradient></defs>${grown([0.62, 0.82, 0.94, 1][s], 20, 48, `
      <circle class="core" cx="20" cy="24" r="${[20, 23, 27, 31][s]}" fill="url(#aura${s})"/><g class="float">
      ${s >= 1 ? `<path class="wave" d="M6 24q-8 1-7-8 4 4 9 2z" fill="#e6efff"/><path class="wave two" d="M34 24q8 1 7-8-4 4-9 2z" fill="#e6efff"/>` : ""}
      <path d="${body}" fill="url(#gh${s})" stroke="#1b2140" stroke-width="1.500" stroke-linejoin="round"/><path d="M12 8q-5 5-4 14" stroke="#fff" stroke-width="2.600" fill="none" stroke-linecap="round" opacity=".9"/>
      <path d="M11.500 19q4-4 6 1 0 6-3 6-3.500 0-3-7zM28.500 19q-4-4-6 1 0 6 3 6 3.500 0 3-7z" fill="${eye}"/><circle cx="15.500" cy="21" r="1.200" fill="#fff"/><circle cx="26" cy="21" r="1.200" fill="#fff"/><path d="M16 30q4-2 8 0 1 7-4 7t-4-7z" fill="#1b2140"/><path d="M17.500 34.500q2.500-1.500 5 0-1 2-2.500 2t-2.500-2z" fill="#ff7aa8"/>
      ${s > 2 ? `<path d="M9 5l1-9 5 5 5-8 5 8 5-5 1 9q-11-5-22 0z" fill="#f4bf3a" stroke="#1b2140" stroke-width="1.200" stroke-linejoin="round"/>` : ""}</g>
      ${s >= 2 ? [[2, 40], [38, 38]].concat(s > 2 ? [[-2, 6], [42, 4]] : []).map(([x, y], i) => `<g class="wisp t${i}"><path d="M${x} ${y - 7}q5 6 0 10-5-3 0-10z" fill="#a9c8ff"/><circle cx="${x}" cy="${y}" r="1.300" fill="#fff"/></g>`).join("") : ""}`)}`);
  },
  skull(s, h) {
    const heat = HEAT[s > 2 ? 2 : 0], id = `sk${s}`, f = blaze(id, s, heat, 0.95), glow = s > 2 ? "#b6ff5a" : "#ff8a1f";
    return svg(h, "0 0 100 120", `<defs>${f.defs}${grad(`${id}d`, [[0, "#a99c86"], [0.5, "#e6dcc8"], [1, "#fffaf0"]])}</defs>${f.back}${f.embers}${grown([0.78, 0.88, 0.96, 1][s], 50, 116, `
      ${s >= 2 ? `<path d="M26 54C10 50 6 34 14 20c1 12 8 18 20 20zM74 54c16-4 20-20 12-34-1 12-8 18-20 20z" fill="#3b2f2a" stroke="#120d0b" stroke-width="2.500" stroke-linejoin="round"/><path d="M14 20c1 12 8 18 20 20l-3 5C18 42 11 34 14 20zM86 20c-1 12-8 18-20 20l3 5c13-3 20-11 17-25z" fill="#7a655a"/>` : ""}
      <path d="M50 34c20 0 31 13 31 29 0 9-3 14-8 18l-1 12q-1 5-6 5l-1 8q-1 5-6 5H41q-5 0-6-5l-1-8q-5 0-6-5l-1-12c-5-4-8-9-8-18 0-16 11-29 31-29z" fill="url(#${id}d)" stroke="#120d0b" stroke-width="3" stroke-linejoin="round"/>
      <path d="M50 34c20 0 31 13 31 29 0 9-3 14-8 18l-1 12q-1 5-6 5l-1 8q-1 5-6 5h-6c14-14 22-50-3-77z" fill="#6e604e" opacity=".32"/>
      <path d="M27 66q3-9 12-8 9 2 7 11-3 9-12 8-8-2-7-11zM73 66q-3-9-12-8-9 2-7 11 3 9 12 8 8-2 7-11z" fill="#120d0b"/><g class="core"><circle cx="37" cy="68" r="4.200" fill="${glow}"/><circle cx="63" cy="68" r="4.200" fill="${glow}"/><circle cx="37" cy="68" r="1.700" fill="#fff"/><circle cx="63" cy="68" r="1.700" fill="#fff"/></g>
      <path d="M25 60l20 5M75 60l-20 5" stroke="#120d0b" stroke-width="3.500" stroke-linecap="round"/><path d="M50 75l-5 9h4l1-2 1 2h4z" fill="#120d0b"/><path d="M36 93h28v12q-14 5-28 0z" fill="#120d0b"/><path d="M37 93h5v5h-5zM43.500 93h6v6h-6zM51 93h6v6h-6zM58.500 93h4.500v5h-4.500zM39 105v-5h5v6zM45.500 106.500V101h4v5.700zM51 106.700V101h4v5.500zM56.500 106v-5h5v4.500z" fill="#fffaf0"/>
      ${s >= 2 ? `<path d="M58 35l-3 9 6 4-3 7" fill="none" stroke="#120d0b" stroke-width="2" stroke-linejoin="round"/>` : ""}`)}${f.front}`, "tall");
  },
  dragon(s, h) {
    const id = `dr${s}`, heat = HEAT[s > 2 ? 1 : 0], f = blaze(id, s, heat, 1.2, 1.12), g = `url(#${id}g)`, blue = s > 2;
    return svg(h, "0 0 100 120", `<defs>${f.defs}${grad(`${id}g`, [[0, "#fff3bf"], [0.45, "#f0b429"], [1, "#8a4b00"]], `x1="0" y1="0" x2="1" y2="1"`)}${grad(`${id}r`, [[0, heat[0], 0], [0.18, "#fff"], [0.45, heat[0]], [1, heat[1], 0]], `x1="0" y1="0" x2="1" y2="0"`)}</defs>${f.back}${f.embers}${grown([0.86, 1, 1.1, 1.16][s], 52, 112, `
      <path d="M46 40C36 28 32 14 35-2 41 14 50 22 62 30z" fill="${g}" stroke="#0c0d11" stroke-width="2" stroke-linejoin="round"/>
      <path d="M22 120C10 100 14 72 36 48L50 32 67 34 85 46 95 51 97 58 89 63 71 62 59 66 73 71 87 71 83 79 66 83 53 80C44 90 46 106 56 120z" fill="#1b1e27" stroke="#0c0d11" stroke-width="3" stroke-linejoin="round"/>
      <path d="M50 32L67 34 85 46 95 51 76 52 57 45z" fill="#4c5468"/><path d="M57 45L76 52 95 51 97 58 89 63 71 62 59 66 46 56z" fill="#2d3240"/><path d="M36 48L50 32 57 45 46 56 32 78 24 96C18 80 24 62 36 48z" fill="#353b4b"/>
      <path d="M32 78l14-22 13 10-6 14c-9 10-7 26 3 40H40z" fill="#262a36"/><path d="M40 92l9 2M39 100l10 2M40 108l12 2" stroke="${heat[1]}" stroke-width="2.200" stroke-linecap="round" class="core"/>
      <path d="M59 66L73 71 87 71 83 79 66 83 53 80z" fill="#262a36"/><path class="core" d="M59 66L89 63 86 71 73 71z" fill="${s >= 1 ? heat[1] : "#5e0d14"}"/>
      <path d="M89 63l-2 6-3-5.500zM81 62.700l-2 5-3-5zM77 71l2-4.500 2.500 4.500z" fill="#fff"/>
      <path d="M42 42C28 38 10 28 2 6 18 22 34 24 54 33z" fill="${g}" stroke="#0c0d11" stroke-width="2" stroke-linejoin="round"/><path d="M14 20l5-5M22 26l5-6M31 31l4-6" stroke="#8a4b00" stroke-width="1.600"/>
      <path d="M48 57L29 55 41 64 25 70 42 72 34 84 54 79z" fill="${g}" stroke="#0c0d11" stroke-width="1.600" stroke-linejoin="round"/>
      <path d="M57 41L78 48 66 45z" fill="${g}"/><path class="core" d="M60 45L75 50 65 52z" fill="${blue ? "#aef5ff" : "#ffb01f"}" stroke="${blue ? "#5fe0ff" : "#ff8a00"}" stroke-width="1"/><path d="M68 47.500l-1 4" stroke="#0c0d11" stroke-width="1.800"/><path d="M88 52l4 1.500-3 1z" fill="#0c0d11"/>
      <path d="M27 66l-9-6 4 14zM19 82l-9-3 7 12z" fill="${g}" stroke="#0c0d11" stroke-width="1.200"/>
      ${s >= 2 ? `<g class="breath"><path d="M88 66q12-12 38-13-5 7 3 10-5 3-2 10-22 4-39-7z" fill="url(#${id}r)"/></g>` : ""}`)}${f.front}`, "tall");
  },
};
// These two have so much detail that they're drawn a good deal bigger than a plain flame.
const BIG = { dragon: 1.6, skull: 1.45, ghost: 1.12, bolt: 1.12, ice: 1.15, pixel: 1 };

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
