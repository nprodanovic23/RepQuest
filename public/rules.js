// The rules of the game. The phone and the server both use this file, so they always agree.
// Units to pick from. People can also type their own, as long as cleanUnit accepts it (letters and numbers only, so it's safe to show anywhere).
export const UNITS = { Counting: ["reps", "sets", "rounds", "laps", "times", "steps", "floors", "points"], Time: ["sec", "min", "hours"], Distance: ["m", "km", "yards", "miles"], "Weight and energy": ["kg", "lb", "kcal"], Everyday: ["glasses", "liters", "pages"] };
const EVERY_UNIT = Object.values(UNITS).flat(), PARTIAL = ["sec", "min", "hours", "m", "km", "yards", "miles", "kg", "lb", "liters"]; // PARTIAL can be logged in fractions
export function cleanUnit(u) {
  const s = String(u ?? "").trim().replace(/\s+/g, " "), low = s.toLowerCase();
  return EVERY_UNIT.includes(low) ? low : /^[\p{L}\p{N}][\p{L}\p{N} %/.-]{0,11}$/u.test(s) ? s : "";
}
export const isWhole = (unit, goal) => !PARTIAL.includes(unit) && (EVERY_UNIT.includes(unit) || Number.isInteger(goal));
// 1 rep, 2 reps.
const PLURAL = ["reps", "sets", "rounds", "laps", "times", "steps", "floors", "points", "hours", "yards", "miles", "glasses", "liters", "pages"];
export const unitFor = (n, unit) => (Number(n) === 1 && PLURAL.includes(unit) ? (unit === "glasses" ? "glass" : unit.slice(0, -1)) : unit);
export const timed = (unit) => ({ sec: 1, min: 60, hours: 3600 })[unit === "sec" || unit === "min" || unit === "hours" ? unit : ""] ?? 0; // seconds in one, 0 if it isn't time
// Metric and imperial. A challenge keeps the unit it was made with, and whoever uses the other system only sees it in theirs. units.js does that on the phone.
const METRIC = { km: ["miles", 0.621371], m: ["yards", 1.093613], kg: ["lb", 2.204623] }, IMPERIAL = { miles: ["km", 1.609344], yards: ["m", 0.9144], lb: ["kg", 0.453592] };
export const swapUnit = (unit, system) => { const from = system === "imperial" ? METRIC : IMPERIAL; return Object.hasOwn(from, unit) ? from[unit] : null; }; // [their unit, how many of it are in one]
export const inUnits = (n, unit, system) => { const to = swapUnit(unit, system); return to ? [Math.round(n * to[1] * 100) / 100, to[0]] : [n, unit]; };
// Names of the drawings in art.js. Challenges from older versions still have an emoji stored.
export const ICONS = ["dumbbell", "barbell", "kettlebell", "pushup", "plank", "legs", "bar", "yoga", "run", "steps", "shoe", "bike", "swim", "rope", "jump", "mountain", "glove", "target", "timer", "pulse", "bolt", "flame", "star", "trophy"];
const OLD_ICONS = { "💪": "dumbbell", "🔥": "flame", "🏋️": "barbell", "🏃": "run", "🚴": "bike", "🧘": "plank", "🤸": "jump", "🥊": "glove", "🏊": "swim", "🦵": "legs", "🧗": "mountain", "⚡": "bolt", "🪢": "rope", "👟": "shoe", "🦍": "kettlebell", "🎯": "target" };
export const iconName = (x) => (ICONS.includes(x) ? x : OLD_ICONS[x] ?? ICONS[0]);
export const COLORS = ["green", "lime", "teal", "orange", "violet", "pink"];

// ---- Dates (always YYYY-MM-DD) ----
export const addDays = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
const weekday = (day) => new Date(day + "T00:00:00Z").getUTCDay(); // 0 is Sunday
export const monday = (day) => addDays(day, -((weekday(day) + 6) % 7));
const kept = new Map(); // settings are stored as text, so remember what was already read
const read = (s, normal) => {
  if (!kept.has(s)) { if (kept.size > 500) kept.clear(); let v; try { v = JSON.parse(s); } catch { v = null; } kept.set(s, v); }
  return kept.get(s) ?? normal;
};

// ---- Tokens. Every challenge has its own wallet and its own settings ----
// pay 0 means "by difficulty", with the three amounts in hard. gift is what the bonus exercise pays. max is the most someone can hold, week the most power-ups per week (0: no limit).
// How the prices were set: a solid daily goal brings in about 20 tokens in the first week and 30 a week after that. A flame is only for looks and only for one
// challenge, so the first one takes two or three days and even the dragon less than two weeks. A day off costs about half a week, so nobody can live on them.
// Every challenge can change all of them.
export const EARN = { streak: { 7: 3, 30: 10, 100: 30, 200: 50, 365: 100 }, win: 5, perfect: 4, record: 2, first: 1, bonus: 2 };
export const SHOP = {
  light: { cost: 5, icon: "feather", name: "Lighter day", text: "Your goal is 25% lower today." },
  skip: { cost: 12, icon: "bed", name: "Skip a day", text: "Take a day off. Your flame stays lit." },
  rescue: { cost: 15, icon: "lifebuoy", name: "Streak rescue", text: "Too late for a missed day? Bring the flame back." },
  guard: { cost: 3, icon: "umbrella", name: "Umbrella", text: "Blocks the next sabotage against you." },
};
export const SABOTAGE = {
  heavy: { cost: 5, icon: "plate", name: "Extra weight", text: "Their goal goes up for today." },
  fog: { cost: 3, icon: "fog", name: "Fog", text: "Their numbers are blurred on Today until midnight." },
  duck: { cost: 2, icon: "duck", name: "Rubber duck", text: "Their flame is a rubber duck until midnight." },
};
export const sabotageText = (kind, play) => (kind === "heavy" ? `Their goal is ${play.heavy}% higher today.` : SABOTAGE[kind].text);
// Flames. Colors are always free. The others have a price, which every challenge can change.
export const HUES = { orange: "Classic", green: "Toxic", blue: "Cold", violet: "Mystic", gold: "Legend" };
export const FLAMES = { pixel: ["Pixel", 5, "Like an old video game"], ice: ["Ice", 8, "Frozen solid, still burning"], bolt: ["Lightning", 12, "Strikes right through the fire"], ghost: ["Ghost", 12, "It likes watching you work"], skull: ["Skull", 18, "A bigger fire every time, green on day 100"], dragon: ["Dragon", 25, "Breathes fire from day 7, blue from day 100"] };
// Flames that are never sold. Someone gets one with a code, see CODES in src/worker.js, and can then use it in all their challenges.
// The others are earned in the global event, and nobody hears about them before they have one.
export const SECRET = { eclipse: ["Eclipse", "Sun, moon and a sky full of stars"], aurora: ["Aurora", "For a whole year without missing a day"] };
const PRICES = Object.fromEntries(Object.entries(FLAMES).map(([k, x]) => [k, x[1]])), COSTS = Object.fromEntries(Object.entries({ ...SHOP, ...SABOTAGE }).map(([k, x]) => [k, x.cost]));
export const TOKENS = { on: 1, pay: 0, hard: [1, 2, 3], bonus: 1, gift: EARN.bonus, max: 0, week: 0, items: Object.keys(SHOP), flames: PRICES, prices: COSTS };
// bet is the most tokens each person can put in. heavy is what extra weight adds.
export const PLAY = { bets: 1, bet: 5, sab: 0, hits: 1, heavy: 25, sabs: Object.keys(SABOTAGE) };
export const tokenRules = (c) => (c.tokens ? { ...TOKENS, ...read(c.tokens, TOKENS) } : TOKENS);
// What a flame costs in this challenge. 0 is free, null means it isn't sold. Without tokens everything is free.
export const flamePrice = (c, k) => { const t = tokenRules(c); return Object.hasOwn(HUES, k) || (!t.on && Object.hasOwn(FLAMES, k)) ? 0 : t.flames[k] ?? null; };
// What something in the shop or a sabotage costs in this challenge, and what a finished day pays.
export const priceOf = (c, kind) => tokenRules(c).prices[kind] ?? COSTS[kind];
export const payFor = (c, hard) => { const t = tokenRules(c); return t.pay || t.hard[hard - 1]; };
export const playRules = (c) => (c.play ? { ...PLAY, ...read(c.play, PLAY) } : PLAY);
const within = (v, lo, hi, normal) => { const n = Math.round(Number(v)); return v !== "" && v != null && n >= lo && n <= hi ? n : normal; };
const some = (list, all) => Object.keys(all).filter((k) => Array.isArray(list) && list.includes(k));
// Always written the same way, so two versions can be compared as text.
export const cleanTokens = (t) => JSON.stringify({ on: t.on ? 1 : 0, pay: within(t.pay, 0, 999, 0), hard: [0, 1, 2].map((i) => within(t.hard?.[i], 0, 999, TOKENS.hard[i])), bonus: t.bonus ? 1 : 0, gift: within(t.gift, 0, 999, EARN.bonus),
  max: within(t.max, 0, 99999, 0), week: within(t.week, 0, 999, 0), items: some(t.items, SHOP), flames: Object.fromEntries(Object.keys(FLAMES).filter((k) => !t.flames || k in t.flames).map((k) => [k, within(t.flames?.[k], 0, 9999, PRICES[k])])),
  prices: Object.fromEntries(Object.keys(COSTS).map((k) => [k, within(t.prices?.[k], 0, 9999, COSTS[k])])) });
export const cleanPlay = (p) => JSON.stringify({ bets: p.bets ?? 1 ? 1 : 0, bet: within(p.bet, 1, 999, 5), sab: p.sab ? 1 : 0, hits: within(p.hits, 1, 20, 1), heavy: within(p.heavy, 5, 200, 25), sabs: some(p.sabs, SABOTAGE) });
// What an ordinary day brings in, roughly: a solid goal, and with bonus tokens what streaks, records and perfect weeks add up to.
export const perDay = (t) => (t.pay || t.hard[1]) + (t.bonus ? 1.5 : 0);

// ---- Breaks: a few days off while flames wait. Either the whole challenge stands still, or just one person does and the others go on ----
// max: days in one break. count: how many can start within 30 days. vote: how many have to agree to a break for everyone, see VOTES. who: which kinds are allowed.
// own: who has to agree to a break for just one person. run is the owner or an admin. soon: may it start today? Otherwise tomorrow at the earliest, so nobody can use one to get out of a day that's already going wrong.
// gap: how many days have to be between two breaks, so they can't be strung together.
export const BREAKS = { on: 1, max: 7, count: 2, vote: "most", who: "both", own: "now", soon: 0, gap: 3 }, OWN = { now: "Nobody", run: "Owner or an admin", most: "More than half", all: "Everyone" }, BREAK_FOR = { both: "Both", me: "Just one person", all: "Everyone" };
export const breakRules = (c) => (c.breaks ? { ...BREAKS, ...read(c.breaks, BREAKS) } : BREAKS);
export const cleanBreaks = (b) => JSON.stringify({ on: b?.on ?? 1 ? 1 : 0, max: within(b?.max, 1, 60, BREAKS.max), count: within(b?.count, 1, 30, BREAKS.count), vote: Object.hasOwn(VOTES, b?.vote ?? "") ? b.vote : BREAKS.vote, who: Object.hasOwn(BREAK_FOR, b?.who ?? "") ? b.who : BREAKS.who, own: Object.hasOwn(OWN, b?.own ?? "") ? b.own : BREAKS.own, soon: b?.soon ? 1 : 0, gap: within(b?.gap, 0, 30, BREAKS.gap) });
// Every break so far: { from, to, by }, both days included. One person's own break also has who.
export const allPauses = (c) => (c.pauses ? read(c.pauses, []) : []);
// The same challenge through one person's eyes: their own breaks count too. Everything below that asks about days off uses it.
export const forUser = (c, id) => ({ ...c, me: id });
export const pausesOf = (c) => allPauses(c).filter((p) => !p.who || p.who === c.me);
export const pauseOn = (c, day) => pausesOf(c).find((p) => day >= p.from && day <= p.to);
// The break going on or coming up. who: 0 for everyone's, someone's id for their own, nothing for either.
export const nextPause = (c, day, who) => pausesOf(c).filter((p) => day <= p.to && (who === undefined || (p.who ?? 0) === who)).sort((a, b) => (a.from < b.from ? -1 : 1))[0];
export const breaksLeft = (c, day, who = 0) => Math.max(0, breakRules(c).count - allPauses(c).filter((p) => (p.who ?? 0) === who && p.from > addDays(day, -30)).length);

// The break that's too close to one from `from` to `to`, if there is one. who: 0 looks at breaks for everyone, someone's id at theirs too.
export const breakClash = (c, from, to, who = 0) => { const { gap } = breakRules(c); return allPauses(c).filter((p) => !p.who || p.who === who).sort((a, b) => (a.to < b.to ? 1 : -1)).find((p) => from <= addDays(p.to, gap) && to >= addDays(p.from, -gap)); };

// ---- Surprise challenges: a different exercise every day, the same one for everybody ----
// icon, name, unit, the amount on medium, and what that was before NEW_LIST. Things most people can do at home.
const NEW_LIST = "2027-01-04"; // days before this keep the exercises they had
export const EXERCISES = {
  pushups: ["pushup", "Push-ups", "reps", 30, 40], squats: ["legs", "Squats", "reps", 40, 60], plank: ["plank", "Plank", "sec", 60, 90], lunges: ["legs", "Lunges", "reps", 30, 40],
  situps: ["yoga", "Sit-ups", "reps", 30, 50], crunches: ["yoga", "Crunches", "reps", 40], jacks: ["jump", "Jumping jacks", "reps", 60, 100], wallsit: ["timer", "Wall sit", "sec", 45, 90],
  bridges: ["yoga", "Glute bridges", "reps", 30, 40], calves: ["legs", "Calf raises", "reps", 40], walk: ["steps", "Walk", "min", 20], stretch: ["yoga", "Stretching", "min", 10],
  // Not offered any more, but challenges that picked them keep them.
  burpees: ["bolt", "Burpees", "reps", 20], climbers: ["mountain", "Mountain climbers", "reps", 60], dips: ["bar", "Chair dips", "reps", 30], knees: ["run", "High knees", "sec", 120],
};
const FIRST_LIST = ["pushups", "squats", "plank", "lunges", "situps", "burpees", "jacks", "climbers", "wallsit", "dips", "knees", "bridges"];
export const OFFERED = Object.keys(EXERCISES).slice(0, 12);
// What's saved when people tick exercises. Nothing means all of them, also when an older app sends its whole list.
export const poolOf = (ticked) => { const list = Object.keys(EXERCISES).filter((k) => ticked.includes(k)), all = (l) => l.length === list.length && l.every((k) => list.includes(k)); return all(OFFERED) || all(FIRST_LIST) ? "" : list.join(","); };
export const LEVELS = { 1: ["Easy", 0.5], 2: ["Medium", 1], 3: ["Hard", 1.6] };
function roll(seed) { let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; }
// The nth thing from a list that's shuffled again each time it has been through. key says what to call each one.
function deal(id, list, n, key = String) {
  const round = Math.floor(n / list.length);
  return [...list].sort((a, b) => roll(`${id}:${round}:${key(a)}`) - roll(`${id}:${round}:${key(b)}`))[n % list.length];
}
// The same exercise for everyone. Nothing repeats before the whole list has been through. People can add their own exercises, which keep the amount they typed.
export const NONE = "-"; // the pool when only people's own exercises are used
// real: the day it is for, when day only counts how many came before.
export function surprise(c_, day, real = day) {
  const c = asOn(c_, day), own = c.customs ? read(c.customs, []) : [];
  const picked = (c.pool || "").split(",").filter((k) => Object.hasOwn(EXERCISES, k)), list = [...(picked.length || (c.pool === NONE && own.length) ? picked : real < NEW_LIST ? FIRST_LIST : OFFERED), ...own];
  const got = deal(c.id, list, Math.max(0, daysBetween(c.day, day)), (x) => (typeof x === "string" ? x : `+${x.join("|")}`));
  if (typeof got !== "string") return { icon: iconFor(got[0]), name: got[0], unit: got[2], goal: got[1] };
  const [icon, name, unit, now, before = now] = EXERCISES[got], goal = real < NEW_LIST ? before : now;
  return { icon, name, unit, goal: Math.round((goal * LEVELS[c.random][1]) / 5) * 5, level: c.random };
}
// ---- The bonus exercise: a small extra on top of a normal challenge, every day or on random days ----
const LOOKS_LIKE = [[/push/i, "pushup"], [/plank/i, "plank"], [/squat|lunge|leg/i, "legs"], [/pull|chin|dip|hang/i, "bar"], [/stretch|yoga|sit.?up|crunch|breath/i, "yoga"], [/run|sprint|knee/i, "run"], [/walk|step|stair/i, "steps"], [/bike|cycl|ride/i, "bike"], [/swim/i, "swim"], [/rope/i, "rope"], [/jump|jack/i, "jump"], [/climb/i, "mountain"], [/box|punch/i, "glove"], [/curl|press|row|lift/i, "dumbbell"], [/water|sleep|read/i, "target"]];
export const iconFor = (name) => LOOKS_LIKE.find(([x]) => x.test(name))?.[1] ?? "star";
// People can put in their own list: [name, amount, unit]. One of them comes up each time, in that order or shuffled. An empty list means a surprise.
export const bonusList = (c) => (c.bonus ? read(c.bonus, []) : []);
export const cleanBonus = (list) => {
  const out = (Array.isArray(list) ? list : []).slice(0, 14).map((x) => [String(x?.[0] ?? "").trim().replace(/\s+/g, " ").slice(0, 30), Math.round(Number(x?.[1]) * 100) / 100, cleanUnit(x?.[2])]).filter(([name, n, unit]) => name && n > 0 && n <= 100000 && unit);
  return out.length ? JSON.stringify(out) : "";
};
export const BONUS_IDEAS = [["Stretching", 5, "min"], ["Plank", 45, "sec"], ["Squats", 20, "reps"], ["Push-ups", 10, "reps"], ["Walk", 15, "min"], ["Water", 8, "glasses"], ["Stairs", 5, "floors"], ["Reading", 10, "pages"]];
// when: daily or random. times: how many days out of seven, if it's random. mix: shuffle people's own list.
export const BONUS = { when: "daily", times: 3, mix: 0 };
export const bonusRules = (c) => (c.bonus_when ? { ...BONUS, ...read(c.bonus_when, BONUS) } : BONUS);
export const cleanBonusWhen = (b) => JSON.stringify({ when: b?.when === "random" ? "random" : "daily", times: within(b?.times, 1, 6, BONUS.times), mix: b?.mix ? 1 : 0 });
export function bonusOn(c, day) {
  if (!c.extra) return null;
  const rules = bonusRules(c), own = bonusList(c); let n = Math.max(0, daysBetween(c.day, day)); // how many bonuses came before this one
  if (rules.when === "random") {
    // Every seven days, some of the workout days are drawn. Everyone gets the same ones.
    const week = Math.floor(n / 7), work = [0, 1, 2, 3, 4, 5, 6].filter((i) => !planned(c, addDays(c.day, week * 7 + i))), on = work.sort((a, b) => roll(`${c.id}:when:${week}:${a}`) - roll(`${c.id}:when:${week}:${b}`)).slice(0, rules.times).sort(), at = on.indexOf(n % 7);
    if (at < 0) return null;
    n = week * rules.times + at;
  }
  if (own.length) { const [name, goal, unit] = rules.mix ? deal(`${c.id}*`, own, n, (x) => x.join("|")) : own[n % own.length]; return { icon: iconFor(name), name, unit, goal }; }
  // A surprise is never the exercise the challenge is already about.
  const same = (k) => c.title.toLowerCase().replace(/[^a-z]/g, "").includes(EXERCISES[k][1].toLowerCase().replace(/[^a-z]/g, "").slice(0, 5));
  return surprise({ id: `${c.id}+`, day: c.day, random: c.extra, pool: (day < NEW_LIST ? FIRST_LIST : OFFERED).filter((k) => !same(k)).join(",") }, addDays(c.day, n), day);
}
export const unitOn = (c, day) => (c.random ? surprise(c, day).unit : c.unit);

// ---- Schedule ----
export const isActive = (c, day) => (!c.ended || day < c.ended) && (c.daily ? day >= c.day && (!c.ends || day <= c.ends) : day === c.day);
// Older rules are kept in c.past, so changing a challenge never touches a day that has already begun.
export function asOn(c, day) {
  const old = c.past && day < c.goal_from && read(c.past, []).find((s) => day < s.until && s.target !== undefined);
  return old ? { ...c, target: old.target, step: old.step, cap: old.cap, random: old.random, pool: old.pool, customs: old.customs ?? "", step_every: old.step_every ?? 1, week_mix: old.week_mix ?? "", rest_every: old.every, rest_days: old.days, goal_from: old.from, past: "" } : c;
}
// The first day a change to the goal counts.
export const changesFrom = (c, today) => (c.day > today ? c.day : addDays(today, 1));
function restRule(c, day) {
  if (c.past && day < c.goal_from) { const old = read(c.past, []).find((s) => day < s.until); if (old) return old; }
  return { every: c.rest_every, days: c.rest_days, from: c.goal_from || c.day };
}
export const isRest = (c, day) => !!c.daily && (!!pauseOn(c, day) || planned(c, day));
// A rest day by the schedule, leaving breaks aside.
function planned(c, day) {
  const r = restRule(c, day);
  if (r.off) return true; // the challenge was paused
  if (r.every > 0) return daysBetween(r.from, day) % (r.every + 1) === r.every;
  return !!r.days && r.days.includes(String(weekday(day)));
}
// Light and hard weekdays: seven percentages, Sunday first, like "50,100,100,150,100,100,100". Nothing when every day is the same.
export const mixOf = (c) => { const list = String(c.week_mix ?? "").split(",").map(Number); return list.length === 7 && list.every((n) => n >= 10 && n <= 300) ? list : Array(7).fill(100); };
export const cleanMix = (v) => { const list = (Array.isArray(v) ? v : String(v ?? "").split(",")).map((n) => Math.round(Number(n))); return list.length === 7 && list.every((n) => n >= 10 && n <= 300) && list.some((n) => n !== 100) ? list.join(",") : ""; };
// The goal on a day. plain leaves out light and hard weekdays, which is the number people set.
export function goalOn(c_, day, plain = false) {
  if (c_.shared) return c_.share ?? shareOf(c_);
  const c = asOn(c_, day);
  if (c.random) return surprise(c, day).goal;
  const goal = grown(c, day);
  return plain || !c.daily || !c.week_mix ? goal : adjust(goal, mixOf(c)[weekday(day)] - 100);
}
// ---- Shared goals: everyone fills one big number together until the last day ----
const headsIn = (c) => String(c.members ?? "").split(",").filter(Boolean).length + 1;
// What one person has to do in a day, if everyone does the same. It counts as a finished quest.
export const shareOf = (c) => { const n = c.target / (headsIn(c) * (daysBetween(c.day, c.ends) + 1)); return isWhole(c.unit, c.target) ? Math.max(1, Math.ceil(n - 1e-9)) : Math.max(0.01, Math.round(n * 100) / 100); };
// A tenth of an equal share is enough to get the reward. Longer goals pay more.
export const leastShare = (c) => c.target / headsIn(c) / 10;
export const sharedXp = (c) => 30 + Math.min(90, 3 * (daysBetween(c.day, c.ends) + 1));
// Progressive goals go up after every workout day, or after every few of them. Never on a rest day or during a break.
function grown(c, day) {
  if (!c.daily || !(c.step > 0)) return c.target;
  const from = c.goal_from || c.day, total = Math.max(0, daysBetween(from, day));
  let work = total;
  if (c.rest_every > 0) work = total - Math.floor(total / (c.rest_every + 1));
  else if (c.rest_days) {
    work = Math.floor(total / 7) * (7 - c.rest_days.length);
    for (let i = total - (total % 7); i < total; i++) if (!planned(c, addDays(from, i))) work++;
  }
  for (const p of allPauses(c)) if (!p.who) for (let d = p.from < from ? from : p.from; d <= p.to && d < day; d = addDays(d, 1)) if (!planned(c, d)) work--; // a break for everyone doesn't make the goal go up. One person's own break does, because the others go on
  const goal = Math.round((c.target + c.step * Math.floor(work / Math.max(1, c.step_every || 1))) * 1e4) / 1e4;
  return c.cap > 0 ? Math.min(goal, Math.max(c.cap, c.target)) : goal;
}
// A goal changed by some percent. Whole goals stay whole.
export const adjust = (goal, pct) => (!pct ? goal : Number.isInteger(goal) ? Math.max(1, Math.ceil((goal * (100 + pct)) / 100 - 1e-9)) : Math.max(0.01, Math.round(goal * (100 + pct)) / 100));

// ---- Stackable goals: a missed day can still be done later, for a little extra ----
// Missed days that can still be made up, and how many workout days late they are.
export function payable(c, today) {
  const late = new Map();
  if (!(c.stack_days > 0)) return late;
  for (let i = 0, n = 0, d = today; i <= 21; i++, d = addDays(d, -1)) {
    if (d < c.day || n > c.stack_days) break;
    if (isRest(c, d)) continue;
    if (i) late.set(d, Math.max(1, n));
    n++;
  }
  return late;
}
// amounts: what was logged on each day. from: the first day that counts for this person. Oldest first.
export function owed(c, today, done, saved, amounts, from) {
  return [...payable(c, today)].filter(([d]) => d >= from && !done.has(d) && !saved.has(d)).map(([day, late]) => {
    const e = amounts.get(day), whole = Math.max(0, (e?.goal || goalOn(c, day)) - (e?.amount ?? 0)), n = whole * (1 + (c.stack_rate * late) / 100);
    return { day, late, left: c.stack_days - late, amount: Number.isInteger(whole) ? Math.ceil(n - 1e-9) : Math.round(n * 1e4) / 1e4 };
  }).reverse();
}
// The workout day that can't be saved any more since today, if there is one.
export function expired(c, today) {
  const yesterday = addDays(today, -1), now = payable(c, today);
  return [yesterday, ...payable(c, yesterday).keys()].find((d) => d >= c.day && !now.has(d) && !isRest(c, d)) ?? null;
}

// ---- Streaks ----
// Counts finished days backwards. carried(day) is true for rest and skipped days: they don't add, and don't break.
export function run(done, today, carried = () => false, from = "") {
  let n = 0, start = today;
  for (let i = 0, d = today; i < 1000 && d >= from; i++, d = addDays(d, -1)) {
    if (done.has(d)) { n++; start = d; } else if (d !== today && !carried(d)) break;
  }
  return { n, start };
}
export function challengeRun(c, done, saved, today) {
  const open = payable(c, today);
  return run(done, today, (d) => saved.has(d) || open.has(d) || isRest(c, d), c.day);
}
export function bestRun(c, done, saved, today) {
  let best = 0, n = 0;
  const from = [...done].reduce((a, b) => (b < a ? b : a), today), open = payable(c, today);
  for (let d = from, i = 0; d <= today && i < 1500; d = addDays(d, 1), i++) {
    if (done.has(d)) best = Math.max(best, ++n);
    else if (d !== today && !saved.has(d) && !open.has(d) && !isRest(c, d)) n = 0;
  }
  return best;
}

// ---- How hard a goal is: 1 light, 2 solid, 3 hard ----
const BENCH = { reps: 40, sets: 5, rounds: 5, laps: 10, steps: 8000, floors: 10, sec: 90, min: 20, hours: 0.33, m: 3000, km: 3, yards: 3300, miles: 1.9, kcal: 250, glasses: 8, liters: 2, pages: 20 };
const KNOWN = [[/pull.?up|chin.?up|muscle.?up/i, "reps", 12], [/burpee/i, "reps", 20], [/squat/i, "reps", 60], [/jack/i, "reps", 100], [/sit.?up|crunch/i, "reps", 50], [/dip/i, "reps", 30],
  [/walk/i, "km", 5], [/bike|cycl|ride/i, "km", 12], [/swim/i, "km", 1], [/rope/i, "min", 10], [/walk/i, "min", 45], [/hang/i, "sec", 45]];
export function effort(title, unit_, goal_) {
  const [goal, unit] = inUnits(goal_, unit_, "metric"); // 3 miles are as hard as 4.83 km
  const normal = KNOWN.find(([name, u]) => u === unit && name.test(title))?.[2] ?? (Object.hasOwn(BENCH, unit) ? BENCH[unit] : 0);
  if (!normal) return 2; // nobody knows how hard 5 "pirouettes" are
  const x = Math.round((goal / normal) * 1e4) / 1e4;
  return x < 0.4 ? 1 : x < 1.5 ? 2 : 3;
}
// The same for a challenge on a day. A ready-made surprise counts at least as much as the difficulty that was picked for it.
export const effortOn = (c, day) => { const x = c.random ? surprise(c, day) : null; return x ? Math.max(effort(x.name, x.unit, x.goal), x.level ?? 1) : effort(c.title, unitOn(c, day), c.shared ? c.goal : goalOn(c, day)); };
export const EFFORT = { 1: "Light", 2: "Solid", 3: "Hard" };

// ---- XP: logging in, one quest a day (the hardest one counts) and achievements ----
export const XP = { login: 10, bonus: 15, quest: { 1: 30, 2: 50, 3: 70 } };
// The multiplier grows a little every day of a streak and stops at 2x on day 30.
export const BOOST_DAYS = 30;
export const boost = (streak) => Math.round((1 + Math.min(streak, BOOST_DAYS) / BOOST_DAYS) * 100) / 100;
export const TIERS = [[1, "Rookie"], [5, "Bronze"], [10, "Silver"], [15, "Gold"], [20, "Platinum"], [25, "Diamond"], [30, "Titan"]]; // from this level on
// Quick up to level 13, where everything is unlocked. After that it's only for show, and each level takes a bit longer than the last.
// Someone who trains most days is Titan after about 6 months, someone who takes it easy after a bit more than a year.
const startOf = (level) => (level <= 13 ? 12 * level * (level - 1) : 1872 + 400 * (level - 13) + 40 * (level - 13) * (level - 14));
export function level(xp) {
  let n = 1;
  while (xp >= startOf(n + 1)) n++;
  const i = TIERS.findLastIndex(([min]) => n >= min), from = startOf(n), to = startOf(n + 1);
  return { n, i, tier: TIERS[i][1], next: TIERS[i + 1], left: to - xp, pct: ((xp - from) / (to - from)) * 100 };
}
// Profile looks: a style and a color, stored like "peaks-blue". Colors are free for everyone, styles need a level.
export const PALETTE = { green: "Green", lime: "Lime", teal: "Teal", blue: "Blue", indigo: "Indigo", violet: "Violet", pink: "Pink", red: "Red", orange: "Orange", gold: "Gold", silver: "Silver", graphite: "Graphite" };
export const BANNERS = { plain: ["Plain", 1], lanes: ["Lanes", 2], waves: ["Waves", 3], peaks: ["Peaks", 4], plates: ["Plates", 5], pulse: ["Pulse", 6], court: ["Court", 7], dots: ["Halftone", 8], topo: ["Contours", 9], sun: ["Sunrise", 10], facets: ["Facets", 11], city: ["Skyline", 12], night: ["Night sky", 13] };
export const FRAMES = { none: ["None", 1], ring: ["Ring", 1], thin: ["Double", 2], dash: ["Stitched", 3], dots: ["Dots", 4], split: ["Split", 5], ticks: ["Dial", 6], arcs: ["Orbit", 7], gear: ["Gear", 8], rays: ["Rays", 9], laurel: ["Laurel", 10], comet: ["Comet", 11] };
// How the app looks on your own phone. Color themes are free, dial styles need a level.
export const THEMES = { green: "Green", blue: "Blue", violet: "Violet", pink: "Pink", red: "Red", orange: "Orange", volt: "Volt", mono: "Plain" };
export const DIALS = { classic: ["Classic", 1], thin: ["Slim", 1], blocks: ["Segments", 4], beads: ["Beads", 5], glow: ["Glow", 6], ramp: ["Ramp", 7], fade: ["Gradient", 8], pulse: ["Pulse", 10], neon: ["Neon", 12] };
export function lookOf(list, value, normal) {
  const [style, color] = String(value || "").split("-");
  return Object.hasOwn(list, style) && Object.hasOwn(PALETTE, color ?? "") ? { style, color } : { style: normal, color: "green" };
}
export const bannerOf = (p) => lookOf(BANNERS, p.banner, "plain");
export const frameOf = (p) => lookOf(FRAMES, p.frame, "none");

// ---- Characters. Written as one line of text, in this order. Gear is earned, everything else is free ----
export const WEAR = { green: "#22a565", lime: "#9cc42a", teal: "#1aa3a3", blue: "#2f7de0", violet: "#7f4fe0", pink: "#dc4a92", red: "#d93a3a", orange: "#ea7324", gold: "#e0aa2f", white: "#eef1f3", graphite: "#3a4147", brown: "#7a5234", cream: "#efe2c6", lilac: "#b79be0" };
// Hats for certain months. They're only shown in their own month, and whoever earns one keeps it.
export const MONTH_DAYS = 10;
const MONTHLY = Object.fromEntries([["party", "Party hat", 1, "January"], ["hearts", "Heart headband", 2, "February"], ["tophat", "Top hat", 3, "March"], ["bunny", "Bunny ears", 4, "April"], ["flowers", "Flower crown", 5, "May"], ["sunhat", "Sun hat", 6, "June"], ["santa", "Santa hat", 12, "December"]]
  .map(([k, name, n, month]) => [k, [name, `Finish a quest on ${MONTH_DAYS} days in ${month}`, (s) => (s.months?.[n] ?? 0) >= MONTH_DAYS, n]]));
const free = (o) => Object.fromEntries(Object.entries(o).map(([k, t]) => [k, [t]]));
export const PARTS = {
  skin: free({ 1: "Porcelain", 2: "Light", 3: "Tan", 4: "Bronze", 5: "Brown", 6: "Dark" }),
  hair: free({ short: "Short", side: "Side part", slick: "Slicked back", quiff: "Quiff", curly: "Curly", mullet: "Mullet", dreads: "Dreads", bob: "Bob", long: "Long", bangs: "Long with bangs", wavy: "Long waves", bigcurl: "Big curls", pony: "Ponytail", sidebraid: "Side braid", braids: "Braids", bun: "Bun", thin: "Thinning", none: "Bald", buzz: "Buzz", spiky: "Spiky", flattop: "Flat top", afro: "Afro" }),
  hairc: free({ black: "Black", brown: "Brown", chestnut: "Chestnut", blond: "Blond", red: "Red", gray: "Gray", white: "White", platinum: "Platinum", orange: "Orange", blue: "Blue", pink: "Pink" }),
  beard: free({ none: "Nothing", stubble: "Stubble", stache: "Mustache", goatee: "Goatee", beard: "Beard", long: "Long beard", handle: "Handlebar", walrus: "Walrus", soul: "Soul patch" }),
  mood: free({ smile: "Smile", grin: "Grin", calm: "Calm", laugh: "Laughing", wink: "Wink", smirk: "Smirk", tongue: "Tongue out", shy: "Shy", locked: "Locked in", yell: "Fired up", angry: "Angry", doubt: "Not convinced", bored: "Unimpressed", nervous: "Nervous", tired: "Wiped out", cry: "Crying", dizzy: "Leg day", game: "Game face" }),
  top: free({ tee: "T-shirt", logo: "RepQuest tee", tank: "Tank top", hoodie: "Hoodie", zip: "Track jacket", jersey: "Jersey", stripe: "Striped", polo: "Polo", basket: "Basketball", sport: "Sports top", suit: "Suit", hawaii: "Hawaiian", vest: "Puffer vest", rain: "Rain jacket" }), wear: free(WEAR), bg: free(PALETTE),
  // name, what to do for it, test
  head: { none: ["Nothing"], cap: ["Cap"], bow: ["Hair bow"], band: ["Headband", "Reach a 3-day streak", (s) => s.best >= 3], back: ["Cap, backwards", "Reach a 7-day streak", (s) => s.best >= 7], beanie: ["Beanie", "Reach a 14-day streak", (s) => s.best >= 14], phones: ["Headphones", "Reach a 30-day streak", (s) => s.best >= 30],
    visor: ["Visor", "Finish first 5 times", (s) => s.firsts >= 5], helmet: ["Bike helmet", "Finish quests in 3 challenges", (s) => s.kinds >= 3], swim: ["Swim cap", "Finish 20 quests", (s) => s.finishes >= 20], cowboy: ["Cowboy hat", "Finish 20 quests", (s) => s.finishes >= 20], propeller: ["Propeller hat", "Finish 5 surprise quests", (s) => s.surprises >= 5], bandana: ["Bandana", "Win a bet", (s) => s.bets >= 1], crown: ["Crown", "Win 10 weeks", (s) => s.wins >= 10],
    ...MONTHLY },
  gearc: free(WEAR),
  face: { none: ["Nothing"], glasses: ["Glasses"], round: ["Round glasses"], strip: ["Nose strip"], monocle: ["Monocle", "Have 3 friends", (s) => s.friends >= 3], patch: ["Eye patch", "Rescue a streak", (s) => s.rescues >= 1], hearts: ["Heart glasses", "Have 3 friends", (s) => s.friends >= 3], shades: ["Shades", "Have 4 perfect weeks", (s) => s.perfect >= 4], sport: ["Race glasses", "Log 42 km in total", (s) => s.km >= 42],
    plaster: ["Plaster", "Rescue a streak", (s) => s.rescues >= 1], paint: ["Eye black", "Sabotage a friend", (s) => s.sent >= 1], mask: ["Neck gaiter", "Make up a missed day", (s) => s.paid >= 1], goggles: ["Swim goggles", "Finish 50 quests", (s) => s.finishes >= 50], snorkel: ["Snorkel", "Finish 100 quests", (s) => s.finishes >= 100],
    cateye: ["Cat-eye glasses"], earrings: ["Pearl earrings"], scar: ["Scar"], star: ["Star glasses", "Finish 10 surprise quests", (s) => s.surprises >= 10],
    pixel: ["Pixel shades", "Do 300% of a goal", (s) => s.over >= 3], goggleup: ["Goggles up", "Log 10 hours", (s) => s.minutes >= 600] },
  neck: { none: ["Nothing"], tags: ["Dog tags"], kerchief: ["Neckerchief"], towel: ["Towel", "Beat a personal record", (s) => s.records >= 1], medal: ["Medal", "Win a week", (s) => s.wins >= 1], chain: ["Chain", "Reach a 100-day streak", (s) => s.best >= 100], whistle: ["Whistle", "Make a challenge 5 people join", (s) => s.crew >= 5], gloves: ["Boxing gloves", "Win 5 bets", (s) => s.bets >= 5], scarf: ["Scarf", "Finish before 8 am, 5 times", (s) => s.mornings >= 5],
    pearls: ["Pearls", "Finish a quest after 10 pm", (s) => s.late], lei: ["Flower lei", "Have a perfect week", (s) => s.perfect >= 1], cape: ["Cape", "Finish 100 quests", (s) => s.finishes >= 100] },
  eyes: free({ plain: "Plain", lash: "Lashes", sleepy: "Sleepy", lines: "Laugh lines", liner: "Winged liner", thick: "Thick brows", freckles: "Freckles", mole: "Beauty mark" }),
  pattern: free({ plain: "Circle", half: "Split", burst: "Sunburst", lanes: "Track lanes", plates: "Weight plate", grid: "Grid", dots: "Dots", stars: "Stars", confetti: "Confetti" }),
  // The eyes' details, the background, the shape and the color of the eyes were added later. New things always go last, so characters saved before them still work.
  shape: free({ plain: "Simple", big: "Big", round: "Round", half: "Half closed", starry: "Starry" }), iris: free({ plain: "Dark", brown: "Brown", hazel: "Hazel", green: "Green", blue: "Blue", gray: "Gray", odd: "Two colors" }),
};
// Not offered any more, but whoever already wears one can keep it.
export const RETIRED = ["hair:side", "hair:afro", "hair:buzz", "hair:spiky", "hair:flattop", "eyes:sleepy", "mood:calm", "mood:game", "mood:cry", "head:swim", "face:hearts", "face:plaster", "face:snorkel", "face:goggles"];
const ORDER = Object.keys(PARTS), GEAR = ["head", "face", "neck"];
// Five men and five women.
export const readyMade = [
  "2,short,brown,none,smile,tee,green,green,none,red,none,none,plain,plain,plain,plain",
  "1,pony,blond,none,grin,sport,blue,gold,none,blue,none,none,lash,plain,plain,blue",
  "4,curly,black,none,smile,hoodie,orange,teal,none,red,none,none,plain,plain,big,plain",
  "3,slick,black,beard,calm,tank,graphite,orange,none,red,none,none,plain,plain,half,brown",
  "6,bigcurl,black,none,grin,tee,gold,violet,none,teal,none,none,lash,plain,starry,plain",
  "2,long,red,none,wink,zip,violet,pink,none,gold,none,none,lash,plain,plain,green",
  "5,bun,black,none,smile,jersey,teal,lime,none,pink,none,none,liner,plain,big,hazel",
  "2,thin,gray,beard,smile,polo,blue,silver,none,white,glasses,none,lines,plain,plain,gray",
  "3,bob,brown,none,smile,stripe,red,indigo,none,blue,round,none,lash,plain,big,brown",
  "5,short,black,stubble,grin,jersey,red,blue,none,white,none,none,plain,plain,plain,hazel",
];
export const charOf = (text) => { const v = String(text).split(","); return Object.fromEntries(ORDER.map((k, i) => [k, v[i] ?? "plain"])); };
export const charText = (m) => ORDER.map((k) => m[k]).join(",");
export const goodChar = (text) => { const v = String(text ?? "").split(","); return v.length >= 12 && v.length <= ORDER.length && v.every((x, i) => Object.hasOwn(PARTS[ORDER[i]], x)); };
// Everyone starts with three different people. An empty slot is still the one they started with.
export const slotsOf = (p) => { const saved = String(p.chars ?? "").split("|"); return [0, 1, 2].map((i) => (goodChar(saved[i]) ? charText(charOf(saved[i])) : charText(charOf(readyMade[(p.id + i * 3) % readyMade.length])))); };
export const gearOf = (s) => GEAR.flatMap((k) => Object.entries(PARTS[k]).filter(([, x]) => !x[2] || x[2](s)).map(([v]) => `${k}:${v}`));
export const lockedGear = (text, have) => { const m = charOf(text); return GEAR.filter((k) => !have.includes(`${k}:${m[k]}`)).map((k) => PARTS[k][m[k]]); };

// ---- Two teams. Saved as {a: [ids], b: [ids]}. Whoever isn't in either yet goes to the smaller one ----
export function sidesOf(c, ids) {
  const t = JSON.parse(c.teams || "{}"), a = ids.filter((id) => t.a?.includes(id)), b = ids.filter((id) => t.b?.includes(id) && !a.includes(id));
  for (const id of ids) if (!a.includes(id) && !b.includes(id)) (a.length <= b.length ? a : b).push(id);
  // When a whole team has left, someone from the other one moves over.
  const [less, more] = a.length ? [b, a] : [a, b];
  if (!less.length && more.length > 1) less.push(more.pop());
  return { a, b };
}
// Everyone's numbers added up. With uneven teams it's how much each person did on average, so the bigger one has no head start.
export function teamScores(a, b) {
  const even = a.length === b.length, score = (l) => Math.round((l.reduce((n, x) => n + x, 0) / (even ? 1 : Math.max(1, l.length))) * 100) / 100;
  return { even, a: score(a), b: score(b) };
}

// ---- Who can do what in a challenge. The person who made it can always do everything ----
// me: only the owner, admins: the owner and the admins, all: everyone in it.
export const PERMS = { invite: ["Invite people", "Send invitations and share the link"], accept: ["Let people in", "Answer requests from the link"], edit: ["Change the goal and rules", "Goal, rest days, tokens, bets"], look: ["Change the name and look", "Name, icon, color and what's at stake"], kick: ["Remove people", "Never the person who made it"], end: ["End it", "Everyone's flame is kept"] };
export const SETUPS = { mine: ["I'm in charge", { invite: "me", accept: "me", edit: "me", look: "me", kick: "me", end: "me" }], team: ["With admins", { invite: "all", accept: "admins", edit: "admins", look: "admins", kick: "admins", end: "me" }], open: ["Everyone", { invite: "all", accept: "all", edit: "all", look: "all", kick: "admins", end: "me" }] };
export const VOTES = { now: "Just do it", most: "Most say yes", all: "All say yes" };
// What friends of the people in it can do when they see it on a profile.
export const FIND = { no: "Hidden", ask: "Ask to join", open: "Join right away" };
const WHO = ["me", "admins", "all"];
export const permsOf = (c) => ({ vote: "now", find: "ask", ...SETUPS.team[1], ...(c.perms ? read(c.perms, {}) : {}) });
export const cleanPerms = (p) => JSON.stringify({ ...Object.fromEntries(Object.keys(PERMS).map((k) => [k, WHO.includes(p?.[k]) ? p[k] : SETUPS.team[1][k]])), vote: Object.hasOwn(VOTES, p?.vote) ? p.vote : "now", find: Object.hasOwn(FIND, p?.find ?? "") ? p.find : "ask" });
// The global event belongs to nobody (owner 0), so nobody can change it. Everyone can join, and nobody can log more than the day's number.
export const isEvent = (c) => c.owner === 0;
export const mostOn = (c, day) => (isEvent(c) ? goalOn(c, day) : 1e6);
// A medal for every month without a missed day, and something nobody can buy for the whole year. The days before someone joined don't count against them,
// as long as at least 20 days of the month are left, and they joined in January for the year.
export const MEDAL = { month: 100, year: 1000 }, YEAR_FLAME = "aurora";
const everyDay = (done, from, to) => { for (let d = from; d <= to; d = addDays(d, 1)) if (!done.has(d)) return false; return true; };
export function perfectMonths(c, done, first, today) {
  const out = [];
  for (let m = (first > c.day ? first : c.day).slice(0, 7); m <= today.slice(0, 7); m = addDays(`${m}-28`, 5).slice(0, 7)) {
    const last = addDays(`${addDays(`${m}-28`, 5).slice(0, 7)}-01`, -1), from = first > `${m}-01` ? first : `${m}-01`;
    if (last <= today && daysBetween(from, last) >= 19 && everyDay(done, from, last)) out.push(m);
  }
  return out;
}
export const perfectYear = (c, done, first, today) => today >= c.ends && first <= addDays(c.day, 30) && everyDay(done, first > c.day ? first : c.day, c.ends);
export const maySkip = (c) => !!breakRules(c).on;
export function eventOf(year) {
  return { owner: 0, title: "One More a Day", icon: "pushup", color: "orange", target: 1, unit: "reps", step: 1, day: `${year}-01-01`, ends: `${year}-12-31`, daily: 1, members: ",",
    perms: cleanPerms({ ...Object.fromEntries(Object.keys(PERMS).map((k) => [k, "me"])), find: "no" }), play: cleanPlay({ bets: 0, sab: 0 }), breaks: cleanBreaks({ on: 0 }),
    // Tokens only buy flames here. Nobody can skip a day, make it lighter or rescue a streak, so a long streak means the same for everyone.
    // It lasts a whole year and pays better as the number grows, so flames cost more: the first one after about a week, the dragon after about a month.
    tokens: cleanTokens({ on: 1, bonus: 1, items: [], flames: { pixel: 10, ice: 20, bolt: 35, ghost: 35, skull: 60, dragon: 100 } }) };
}
export const roleOf = (c, id) => (c.owner === id ? "owner" : c.admins.includes(`,${id},`) ? "admin" : "member");
export const can = (c, id, what) => { const role = roleOf(c, id), who = permsOf(c)[what]; return role === "owner" || who === "all" || (who === "admins" && role === "admin"); };

// ---- Achievements: id, icon, name, what to do, XP, test ----
export const ACHIEVEMENTS = [
  ["first", "flag", "First blood", "Finish your first quest", 25, (s) => s.finishes >= 1],
  ["ten", "medal", "Warmed up", "Finish 10 quests", 50, (s) => s.finishes >= 10],
  ["fifty", "target", "Regular", "Finish 50 quests", 100, (s) => s.finishes >= 50],
  ["cent", "columns", "Institution", "Finish 250 quests", 250, (s) => s.finishes >= 250],
  ["thousand", "mountain", "Carved in stone", "Finish 1,000 quests", 600, (s) => s.finishes >= 1000],
  ["flame3", "flame", "Spark", "Reach a 3-day streak", 25, (s) => s.best >= 3],
  ["flame7", "flame", "On fire", "Reach a 7-day streak", 75, (s) => s.best >= 7],
  ["flame30", "flame", "Volcanic", "Reach a 30-day streak", 200, (s) => s.best >= 30],
  ["flame100", "bolt", "Unstoppable", "Reach a 100-day streak", 500, (s) => s.best >= 100],
  ["flame365", "sun", "Full orbit", "Reach a 365-day streak", 1500, (s) => s.best >= 365],
  ["reps1k", "dumbbell", "Thousand club", "Log 1,000 reps", 75, (s) => s.reps >= 1000],
  ["reps10k", "barbell", "Gorilla mode", "Log 10,000 reps", 250, (s) => s.reps >= 10000],
  ["reps50k", "kettlebell", "Prehistoric", "Log 50,000 reps", 800, (s) => s.reps >= 50000],
  ["km42", "run", "Marathon", "Log 42 km in total", 100, (s) => s.km >= 42],
  ["km500", "map", "Off the map", "Log 500 km in total", 400, (s) => s.km >= 500],
  ["steps100k", "shoe", "Worn soles", "Log 100,000 steps", 100, (s) => s.steps >= 100000],
  ["hours10", "timer", "Time served", "Log 10 hours", 150, (s) => s.minutes >= 600],
  ["over", "rocket", "Overkill", "Do 150% of a goal", 25, (s) => s.over >= 1.5],
  ["triple", "pulse", "Why though", "Do 300% of a goal", 75, (s) => s.over >= 3],
  ["early", "sunrise", "Early bird", "Finish a quest before 7 am", 50, (s) => s.early],
  ["late", "moon", "Night owl", "Finish a quest after 10 pm", 50, (s) => s.late],
  ["perfect", "calendar", "Perfect week", "Finish every workout day in a week", 75, (s) => s.perfect >= 1],
  ["perfect10", "calendar", "Like clockwork", "Have 10 perfect weeks", 300, (s) => s.perfect >= 10],
  ["speed", "bolt", "First in", "Finish before your friends 10 times", 100, (s) => s.firsts >= 10],
  ["win1", "trophy", "Week winner", "Win a head-to-head week", 75, (s) => s.wins >= 1],
  ["win5", "crown", "Dynasty", "Win 5 weeks", 250, (s) => s.wins >= 5],
  ["shame", "sad", "Good sport", "Finish last in a head-to-head week", 25, (s) => s.losses >= 1],
  ["bet", "swords", "Easy money", "Win a bet", 50, (s) => s.bets >= 1],
  ["bet10", "swords", "Never bet against me", "Win 10 bets", 200, (s) => s.bets >= 10],
  ["own", "palette", "One of a kind", "Make your own character", 50, (s) => s.own],
  ["sabotage", "bomb", "Saboteur", "Sabotage a friend, where that's allowed", 25, (s) => s.sent >= 1],
  ["blocked", "umbrella", "Not today", "Block a sabotage", 50, (s) => s.blocked >= 1],
  ["rescue", "lifebuoy", "Back from the dead", "Rescue a streak", 25, (s) => s.rescues >= 1],
  ["paid", "layers", "Debt free", "Make up a missed day, where that's allowed", 25, (s) => s.paid >= 1],
  ["surprise", "dice", "Bring it on", "Finish 10 surprise quests", 100, (s) => s.surprises >= 10],
  ["shared", "layers", "Better together", "Reach a shared goal with your friends", 75, (s) => s.shared >= 1],
  ["evday", "globe", "Count me in", "Finish a day of the global event", 25, (s) => s.evdays >= 1],
  ["ev7", "globe", "One more, one more", "Finish 7 days of the global event", 50, (s) => s.evdays >= 7],
  ["ev30", "sunrise", "Getting heavier", "Finish 30 days of the global event", 150, (s) => s.evdays >= 30],
  ["ev100", "dumbbell", "Triple digits", "Do 100 push-ups in one day of the global event", 250, (s) => s.evtop >= 100],
  ["ev200", "barbell", "No end in sight", "Do 200 push-ups in one day of the global event", 400, (s) => s.evtop >= 200],
  ["evmonth", "calendar", "Flawless", "Finish a whole month of the global event", 150, (s) => s.evmonths >= 1],
  ["evmonth6", "medal", "Half a year of this", "Finish 6 whole months of the global event", 500, (s) => s.evmonths >= 6],
  ["ev10k", "mountain", "Ten thousand", "Do 10,000 push-ups in the global event", 300, (s) => s.evsum >= 10000],
  ["ev365", "crown", "Three sixty-five", "Do all 365 push-ups on the last day of the global event", 1000, (s) => s.evtop >= 365],
  ["friend", "users", "Spotter", "Add your first friend", 25, (s) => s.friends >= 1],
  ["invite", "mail", "Recruiter", "Get a friend to join with your invite", 100, (s) => s.invited >= 1],
  ["invite5", "megaphone", "Hype machine", "Get 5 friends to join with your invite", 400, (s) => s.invited >= 5],
];
