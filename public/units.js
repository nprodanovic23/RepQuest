// Shows every challenge in the units this person picked, and turns what they type back into the challenge's own unit.
// A challenge in km stays in km on the server. For someone who uses miles it's rewritten as it comes in, so no screen has to think about it.
import { swapUnit, inUnits } from "./rules.js";
const exact = (n, k) => (typeof n === "number" ? Math.round(n * k * 1e4) / 1e4 : n), cents = (n) => Math.round(n * 100) / 100;

// was keeps the original, for sending changes back.
export function mine(c, system) {
  const to = swapUnit(c.unit, system);
  if (!to) return c;
  const [unit, k] = to, x = (n) => exact(n, k), rules = (r) => ({ ...r, ...("target" in r && { target: x(r.target) }), ...("step" in r && { step: x(r.step) }), ...("cap" in r && { cap: x(r.cap) }) });
  const past = () => { try { return JSON.stringify(JSON.parse(c.past).map(rules)); } catch { return c.past; } };
  return {
    ...c, was: c, k, unit, target: x(c.target), ...(c.shared && { share: x(c.share), total: x(c.total) }), ...(!c.random && { base: x(c.base), step: x(c.step), cap: x(c.cap), past: c.past ? past() : c.past, edit: c.edit && { ...c.edit, data: rules(c.edit.data) } }),
    ...(c.people && { people: c.people.map((p) => ({ ...p, amount: x(p.amount), goal: x(p.goal), week: c.random ? p.week : x(p.week), ...("sum" in p && { sum: x(p.sum) }), ...(p.owed && { owed: p.owed.map((o) => ({ ...o, amount: x(o.amount) })) }) })) }),
  };
}
// Everything the server answers goes through here.
export function received(name, data, system) {
  const all = (list) => list.map((c) => mine(c, system));
  if (name === "state") return { ...data, ...Object.fromEntries(["challenges", "upcoming", "invites", "old"].map((k) => [k, all(data[k])])) };
  if (name === "link/open" || name === "challenge/peek") return data.challenge ? { ...data, challenge: mine(data.challenge, system) } : data;
  if (name === "profile") return { ...data, flames: data.flames.map((f) => { const [amount, unit] = inUnits(f.amount, f.unit, system); return { ...f, amount, unit }; }) };
  if (name === "news") return { ...data, list: data.list.map((e) => { if (!e.unit) return e; const [n, unit] = inUnits(e.n, e.unit, system); return { ...e, n, unit }; }) };
  if (name === "calendar") return { ...data, days: data.days.map((d) => { const [amount, unit] = inUnits(d.amount, d.unit, system); return { ...d, amount, unit, goal: inUnits(d.goal, d.unit, system)[0] }; }) };
  if (name === "board") {
    const to = new Map(data.challenges.filter((c) => !c.random).map((c) => [c.id, swapUnit(c.unit, system)])), own = (r) => (to.get(r.challenge) ? { ...r, amount: exact(r.amount, to.get(r.challenge)[1]) } : r);
    return { ...data, days: data.days.map(own), totals: data.totals.map(own), challenges: data.challenges.map((c) => (to.get(c.id) ? { ...c, unit: to.get(c.id)[0] } : c)) };
  }
  return data;
}
// An amount back in the challenge's own unit. pairs: amounts on screen and what they really are, so 3.11 miles is the whole 5 km and not a bit more or less.
export function original(c, n, pairs = []) {
  const known = pairs.find(([shown]) => Math.abs(cents(shown) - cents(n)) < 0.005);
  if (known) return known[1];
  if (!c.k) return n;
  const real = n / c.k; // the roundest number that looks the same on screen
  return [1, 10, 100, 1e3, 1e4].map((d) => Math.round(real * d) / d).find((r) => cents(r * c.k) === cents(n)) ?? exact(real, 1);
}
// People's own exercises: [name, amount, unit]. They're stored as they were typed.
export const myList = (list, system) => list.map(([name, n, unit]) => [name, ...inUnits(n, unit, system)]);
// Rows that weren't touched go back exactly as they were.
export const theirList = (rows, before, system) => { const seen = myList(before, system).map(String); return rows.map((r) => before[seen.indexOf(String(r))] ?? r); };
