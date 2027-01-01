// Draws last week as a picture that can be shared. Nothing is sent anywhere, it's made right here on the phone.
const dark = "#101314", ink = "#f3f5f6", soft = "#a3abb0", quiet = "#23282b";
export function drawRecap(canvas, r, color) {
  const g = canvas.getContext("2d"), W = canvas.width, H = canvas.height, font = getComputedStyle(document.body).fontFamily, x0 = 84, wide = W - 2 * x0;
  const put = (text, x, y, size, fill, weight = 600, align = "left", room = wide) => { g.font = `${weight} ${size}px ${font}`; while (size > 22 && g.measureText(text).width > room) g.font = `${weight} ${--size}px ${font}`; g.fillStyle = fill; g.textAlign = align; g.fillText(text, x, y); };
  const block = (x, y, w, h, round, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, round); g.fill(); };
  // A color that's dark in the light theme is made lighter, so it can be seen on the dark picture.
  g.fillStyle = color; const [cr, cg, cb] = (g.fillStyle.match(/[0-9a-f]{2}/gi) ?? ["37", "d6", "7a"]).map((h) => parseInt(h, 16)), lift = Math.max(0, 0.62 - (0.3 * cr + 0.59 * cg + 0.11 * cb) / 255), main = `rgb(${[cr, cg, cb].map((v) => Math.round(v + (255 - v) * lift)).join(" ")})`;
  g.fillStyle = dark; g.fillRect(0, 0, W, H); g.fillStyle = main; g.fillRect(0, 0, W, 14);
  put("RepQuest", x0, 118, 40, main, 800); put(r.title, W - x0, 118, 34, soft, 500, "right", 560);
  put(`${r.name}'s week`, x0, 226, 76, ink, 800);
  put(Number(r.xp).toLocaleString("en"), x0, 420, 170, main, 800, "left", 620); g.font = `800 170px ${font}`; put("XP", W - x0, 420, 72, soft, 700, "right");
  const tiles = [[String(r.done), r.done === 1 ? "goal finished" : "goals finished"], [`${r.active}/7`, "days active"], [String(r.streak), "day streak"]], tw = (wide - 48) / 3;
  tiles.forEach(([n, t], i) => { const x = x0 + i * (tw + 24); block(x, 478, tw, 168, 24, quiet); put(n, x + tw / 2, 566, 72, ink, 800, "center", tw - 30); put(t, x + tw / 2, 616, 30, soft, 500, "center", tw - 24); });
  const top = Math.max(1, ...r.bars.map(([, n]) => n)), bw = (wide - 6 * 20) / 7;
  r.bars.forEach(([d, n], i) => { const x = x0 + i * (bw + 20), h = Math.max(10, (n / top) * 210); block(x, 920 - h, bw, h, 12, n ? main : quiet); put(d, x + bw / 2, 966, 32, soft, 600, "center"); });
  if (r.top.length) { g.fillStyle = quiet; g.fillRect(x0, 1008, wide, 3); }
  r.top.forEach(([t, n], i) => { const y = 1076 + i * 66; put(n, W - x0, y, 38, main, 700, "right", 380); const nw = Math.min(380, g.measureText(n).width); put(t, x0, y, 38, ink, 600, "left", wide - nw - 40); });
}
