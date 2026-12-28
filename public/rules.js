// The rules of the game. The phone and the server both use this file, so they always agree.
// Units to pick from. People can also type their own, as long as cleanUnit accepts it (letters and numbers only, so it's safe to show anywhere).
export const UNITS = { Counting: ["reps", "sets", "rounds", "laps", "times", "steps", "floors", "points"], Time: ["sec", "min", "hours"], Distance: ["m", "km", "yards", "miles"], "Weight and energy": ["kg", "lb", "kcal"], Everyday: ["glasses", "liters", "pages"] };
const EVERY_UNIT = Object.values(UNITS).flat(), PARTIAL = ["sec", "min", "hours", "m", "km", "yards", "miles", "kg", "lb", "liters"]; // PARTIAL can be logged in fractions
export function cleanUnit(u) {
  const s = String(u ?? "").trim().replace(/\s+/g, " "), low = s.toLowerCase();
  return EVERY_UNIT.includes(low) ? low : /^[\p{L}\p{N}][\p{L}\p{N} %/.-]{0,11}$/u.test(s) ? s : "";
}
export const isWhole = (unit, goal) => !PARTIAL.includes(unit) && (EVERY_UNIT.includes(unit) || Number.isInteger(goal));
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
// How the prices were set: a solid daily goal brings in about 20 tokens in the first week, 110 in the first month and 5 a day after that. So a day off
// costs two to six days of work, a rescue about a week of it at the start, and the dragon is six weeks of saving. Every challenge can change all of them.
export const EARN = { streak: { 7: 3, 30: 10, 100: 30, 200: 50, 365: 100 }, win: 5, perfect: 4, record: 2, first: 1, bonus: 2 };
export const SHOP = {
  light: { cost: 5, icon: "feather", name: "Lighter day", text: "Your goal is 25% lower today." },
  skip: { cost: 12, icon: "bed", name: "Skip a day", text: "Take a day off. Your flame stays lit." },
  rescue: { cost: 20, icon: "lifebuoy", name: "Streak rescue", text: "Too late for a missed day? Bring the flame back." },
  guard: { cost: 4, icon: "umbrella", name: "Umbrella", text: "Blocks the next sabotage against you." },
  shield: { cost: 8, icon: "shield", name: "Shame shield", text: "Keeps the dunce cap off once, next time you lose a week." },
};
export const SABOTAGE = {
  heavy: { cost: 6, icon: "plate", name: "Extra weight", text: "Their goal goes up for today." },
  fog: { cost: 4, icon: "fog", name: "Fog", text: "Their numbers are blurred on Today until midnight." },
  duck: { cost: 3, icon: "duck", name: "Rubber duck", text: "Their flame is a rubber duck until midnight." },
};
export const sabotageText = (kind, play) => (kind === "heavy" ? `Their goal is ${play.heavy}% higher today.` : SABOTAGE[kind].text);
// Flames. Colors are always free. The others have a price, which every challenge can change.
export const HUES = { orange: "Classic", green: "Toxic", blue: "Cold", violet: "Mystic", gold: "Legend" };
export const FLAMES = { pixel: ["Pixel", 20, "Like an old video game"], ice: ["Ice", 40, "Frozen solid, still burning"], bolt: ["Lightning", 60, "Brings its own storm cloud"], ghost: ["Ghost", 60, "Friendly, mostly"], skull: ["Skull", 90, "Turns green on day 100"], dragon: ["Dragon", 150, "Breathes fire from day 30, blue from day 100"] };
const PRICES = Object.fromEntries(Object.entries(FLAMES).map(([k, x]) => [k, x[1]])), COSTS = Object.fromEntries(Object.entries({ ...SHOP, ...SABOTAGE }).map(([k, x]) => [k, x.cost]));
export const TOKENS = { on: 1, pay: 0, hard: [1, 2, 3], bonus: 1, gift: EARN.bonus, max: 0, week: 0, items: Object.keys(SHOP), flames: PRICES, prices: COSTS };
// bet is the most tokens each person can put in. heavy is what extra weight adds.
export const PLAY = { bets: 1, bet: 5, sab: 0, hits: 1, heavy: 25, sabs: Object.keys(SABOTAGE), shame: 1, when: ["week"], long: 7 };
// What the dunce cap is for: last place of a head-to-head week, a missed workout day or a lost bet. long is how many days it stays on.
export const SHAMES = { week: "Last place of the week", miss: "Missing a workout day", bet: "Losing a bet" };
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
export const cleanPlay = (p) => JSON.stringify({ bets: p.bets ?? 1 ? 1 : 0, bet: within(p.bet, 1, 999, 5), sab: p.sab ? 1 : 0, hits: within(p.hits, 1, 20, 1), heavy: within(p.heavy, 5, 200, 25), sabs: some(p.sabs, SABOTAGE), shame: p.shame ?? 1 ? 1 : 0, when: Array.isArray(p.when) ? some(p.when, SHAMES) : PLAY.when, long: within(p.long, 1, 7, PLAY.long) });
export const shames = (c, why) => { const p = playRules(c); return !!p.shame && p.when.includes(why); };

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
export const EXERCISES = {
  pushups: ["pushup", "Push-ups", "reps", 40], squats: ["legs", "Squats", "reps", 60], plank: ["plank", "Plank", "sec", 90], lunges: ["legs", "Lunges", "reps", 40],
  situps: ["yoga", "Sit-ups", "reps", 50], burpees: ["bolt", "Burpees", "reps", 20], jacks: ["jump", "Jumping jacks", "reps", 100], climbers: ["mountain", "Mountain climbers", "reps", 60],
  wallsit: ["timer", "Wall sit", "sec", 90], dips: ["bar", "Chair dips", "reps", 30], knees: ["run", "High knees", "sec", 120], bridges: ["yoga", "Glute bridges", "reps", 40],
};
export const LEVELS = { 1: ["Easy", 0.5], 2: ["Medium", 1], 3: ["Hard", 1.6] };
function roll(seed) { let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; }
// The nth thing from a list that's shuffled again each time it has been through. key says what to call each one.
function deal(id, list, n, key = String) {
  const round = Math.floor(n / list.length);
  return [...list].sort((a, b) => roll(`${id}:${round}:${key(a)}`) - roll(`${id}:${round}:${key(b)}`))[n % list.length];
}
// The same exercise for everyone. Nothing repeats before the whole list has been through. People can add their own exercises, which keep the amount they typed.
export const NONE = "-"; // the pool when only people's own exercises are used
export function surprise(c_, day) {
  const c = asOn(c_, day), own = c.customs ? read(c.customs, []) : [];
  const picked = (c.pool || "").split(",").filter((k) => Object.hasOwn(EXERCISES, k)), list = [...(picked.length || (c.pool === NONE && own.length) ? picked : Object.keys(EXERCISES)), ...own];
  const got = deal(c.id, list, Math.max(0, daysBetween(c.day, day)), (x) => (typeof x === "string" ? x : `+${x.join("|")}`));
  if (typeof got !== "string") return { icon: iconFor(got[0]), name: got[0], unit: got[2], goal: got[1] };
  const [icon, name, unit, goal] = EXERCISES[got];
  return { icon, name, unit, goal: Math.round((goal * LEVELS[c.random][1]) / 5) * 5 };
}
// ---- The bonus exercise: a small extra on top of a normal challenge, every day or on random days ----
const LOOKS_LIKE = [[/push/i, "pushup"], [/plank/i, "plank"], [/squat|lunge|leg/i, "legs"], [/pull|chin|dip|hang/i, "bar"], [/stretch|yoga|sit.?up|crunch|breath/i, "yoga"], [/run|sprint|knee/i, "run"], [/walk|step/i, "steps"], [/bike|cycl|ride/i, "bike"], [/swim/i, "swim"], [/rope/i, "rope"], [/jump|jack/i, "jump"], [/stair|climb/i, "mountain"], [/box|punch/i, "glove"], [/curl|press|row|lift/i, "dumbbell"], [/water|sleep|read/i, "target"]];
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
  return surprise({ id: `${c.id}+`, day: c.day, random: c.extra, pool: Object.keys(EXERCISES).filter((k) => !same(k)).join(",") }, addDays(c.day, n));
}
export const unitOn = (c, day) => (c.random ? surprise(c, day).unit : c.unit);

// ---- Schedule ----
export const isActive = (c, day) => (!c.ended || day < c.ended) && (c.daily ? day >= c.day && (!c.ends || day <= c.ends) : day === c.day);
// Older rules are kept in c.past, so changing a challenge never touches a day that has already begun.
export function asOn(c, day) {
  const old = c.past && day < c.goal_from && read(c.past, []).find((s) => day < s.until && s.target !== undefined);
  return old ? { ...c, target: old.target, step: old.step, cap: old.cap, random: old.random, pool: old.pool, customs: old.customs ?? "", rest_every: old.every, rest_days: old.days, goal_from: old.from, past: "" } : c;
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
// Progressive goals go up once per workout day, never on a rest day or during a break.
export function goalOn(c_, day) {
  const c = asOn(c_, day);
  if (c.random) return surprise(c, day).goal;
  if (!c.daily || !(c.step > 0)) return c.target;
  const from = c.goal_from || c.day, total = Math.max(0, daysBetween(from, day));
  let work = total;
  if (c.rest_every > 0) work = total - Math.floor(total / (c.rest_every + 1));
  else if (c.rest_days) {
    work = Math.floor(total / 7) * (7 - c.rest_days.length);
    for (let i = total - (total % 7); i < total; i++) if (!planned(c, addDays(from, i))) work++;
  }
  for (const p of allPauses(c)) if (!p.who) for (let d = p.from < from ? from : p.from; d <= p.to && d < day; d = addDays(d, 1)) if (!planned(c, d)) work--; // a break for everyone doesn't make the goal go up. One person's own break does, because the others go on
  const goal = Math.round((c.target + c.step * work) * 1e4) / 1e4;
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
export const THEMES = { green: "Green", blue: "Blue", violet: "Violet", pink: "Pink", red: "Red", orange: "Orange", mono: "Plain" };
export const DIALS = { classic: ["Classic", 1], thin: ["Slim", 1], blocks: ["Segments", 4], glow: ["Glow", 6], fade: ["Gradient", 8], pulse: ["Pulse", 10], neon: ["Neon", 12] };
export function lookOf(list, value, normal) {
  const [style, color] = String(value || "").split("-");
  return Object.hasOwn(list, style) && Object.hasOwn(PALETTE, color ?? "") ? { style, color } : { style: normal, color: "green" };
}
export const bannerOf = (p) => lookOf(BANNERS, p.banner, "plain");
export const frameOf = (p) => lookOf(FRAMES, p.frame, "none");

// ---- Characters. Written as one line of text, in this order. Gear is earned, everything else is free ----
export const WEAR = { green: "#22a565", lime: "#9cc42a", teal: "#1aa3a3", blue: "#2f7de0", violet: "#7f4fe0", pink: "#dc4a92", red: "#d93a3a", orange: "#ea7324", gold: "#e0aa2f", white: "#eef1f3", graphite: "#3a4147" };
const free = (o) => Object.fromEntries(Object.entries(o).map(([k, t]) => [k, [t]]));
export const PARTS = {
  skin: free({ 1: "Porcelain", 2: "Light", 3: "Tan", 4: "Bronze", 5: "Brown", 6: "Dark" }),
  hair: free({ short: "Short", side: "Side part", buzz: "Buzz", curly: "Curly", spiky: "Spiky", bob: "Bob", long: "Long", pony: "Ponytail", bun: "Bun", braids: "Braids", afro: "Afro", thin: "Thinning", none: "None" }),
  hairc: free({ black: "Black", brown: "Brown", chestnut: "Chestnut", blond: "Blond", red: "Red", gray: "Gray", blue: "Blue", pink: "Pink" }),
  beard: free({ none: "Nothing", stubble: "Stubble", stache: "Mustache", goatee: "Goatee", beard: "Beard" }),
  mood: free({ smile: "Smile", grin: "Grin", calm: "Calm", wink: "Wink", game: "Game face" }),
  top: free({ tee: "T-shirt", tank: "Tank top", hoodie: "Hoodie", zip: "Track jacket", jersey: "Jersey", stripe: "Striped", polo: "Polo", sport: "Sports top", vest: "Puffer vest", rain: "Rain jacket" }), wear: free(WEAR), bg: free(PALETTE),
  // name, what to do for it, test
  head: { none: ["Nothing"], cap: ["Cap"], band: ["Headband", "Reach a 3-day streak", (s) => s.best >= 3], back: ["Cap, backwards", "Reach a 7-day streak", (s) => s.best >= 7], beanie: ["Beanie", "Reach a 14-day streak", (s) => s.best >= 14], phones: ["Headphones", "Reach a 30-day streak", (s) => s.best >= 30],
    visor: ["Visor", "Finish first 5 times", (s) => s.firsts >= 5], helmet: ["Bike helmet", "Finish quests in 3 challenges", (s) => s.kinds >= 3], swim: ["Swim cap", "Finish 20 quests", (s) => s.finishes >= 20], bandana: ["Bandana", "Win a bet", (s) => s.bets >= 1], crown: ["Crown", "Win 10 weeks", (s) => s.wins >= 10] },
  gearc: free(WEAR),
  face: { none: ["Nothing"], glasses: ["Glasses"], round: ["Round glasses"], hearts: ["Heart glasses", "Have 3 friends", (s) => s.friends >= 3], shades: ["Shades", "Have 4 perfect weeks", (s) => s.perfect >= 4], sport: ["Race glasses", "Log 42 km in total", (s) => s.km >= 42],
    plaster: ["Plaster", "Rescue a streak", (s) => s.rescues >= 1], paint: ["Eye black", "Sabotage a friend", (s) => s.sent >= 1], mask: ["Neck gaiter", "Make up a missed day", (s) => s.paid >= 1], goggles: ["Swim goggles", "Finish 50 quests", (s) => s.finishes >= 50], snorkel: ["Snorkel", "Finish 100 quests", (s) => s.finishes >= 100] },
  neck: { none: ["Nothing"], towel: ["Towel", "Beat a personal record", (s) => s.records >= 1], medal: ["Medal", "Win a week", (s) => s.wins >= 1], chain: ["Chain", "Reach a 100-day streak", (s) => s.best >= 100], whistle: ["Whistle", "Make a challenge 5 people join", (s) => s.crew >= 5], gloves: ["Boxing gloves", "Win 5 bets", (s) => s.bets >= 5], scarf: ["Scarf", "Finish before 8 am, 5 times", (s) => s.mornings >= 5] },
  eyes: free({ plain: "Plain", lash: "Lashes", sleepy: "Sleepy", lines: "Laugh lines" }), // added last, so characters saved before it still work
};
const ORDER = Object.keys(PARTS), GEAR = ["head", "face", "neck"];
// Five men and five women.
export const readyMade = ["2,short,brown,none,smile,tee,green,green,none,red,none,none,plain", "1,pony,blond,none,grin,sport,blue,gold,none,blue,none,none,lash", "4,curly,black,none,smile,hoodie,orange,teal,none,red,none,none,plain", "3,buzz,black,beard,calm,tank,graphite,orange,none,red,none,none,plain",
  "6,afro,black,none,grin,tee,gold,violet,none,teal,none,none,lash", "2,long,red,none,wink,zip,violet,pink,none,gold,none,none,lash", "5,bun,black,none,smile,jersey,teal,lime,none,pink,none,none,lash", "2,thin,gray,beard,smile,polo,blue,silver,none,white,glasses,none,lines",
  "3,bob,brown,none,smile,stripe,red,indigo,none,blue,round,none,lash", "5,short,black,stubble,grin,jersey,red,blue,none,white,none,none,plain"];
export const charOf = (text) => { const v = String(text).split(","); return Object.fromEntries(ORDER.map((k, i) => [k, v[i] ?? "plain"])); };
export const charText = (m) => ORDER.map((k) => m[k]).join(",");
export const goodChar = (text) => { const v = String(text ?? "").split(","); return v.length >= ORDER.length - 1 && v.length <= ORDER.length && v.every((x, i) => Object.hasOwn(PARTS[ORDER[i]], x)); };
// Everyone starts with three different people. An empty slot is still the one they started with.
export const slotsOf = (p) => { const saved = String(p.chars ?? "").split("|"); return [0, 1, 2].map((i) => (goodChar(saved[i]) ? charText(charOf(saved[i])) : readyMade[(p.id + i * 3) % readyMade.length])); };
export const gearOf = (s) => GEAR.flatMap((k) => Object.entries(PARTS[k]).filter(([, x]) => !x[2] || x[2](s)).map(([v]) => `${k}:${v}`));
export const lockedGear = (text, have) => { const m = charOf(text); return GEAR.filter((k) => !have.includes(`${k}:${m[k]}`)).map((k) => PARTS[k][m[k]]); };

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
  ["friend", "users", "Spotter", "Add your first friend", 25, (s) => s.friends >= 1],
  ["invite", "mail", "Recruiter", "Get a friend to join with your invite", 100, (s) => s.invited >= 1],
  ["invite5", "megaphone", "Hype machine", "Get 5 friends to join with your invite", 400, (s) => s.invited >= 5],
];
