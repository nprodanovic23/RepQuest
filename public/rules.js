// The rules of the game. The phone and the server both use this file, so they always agree.
export const UNITS = ["reps", "min", "sec", "km", "steps", "rounds"];
export const ICONS = ["💪", "🔥", "🏋️", "🏃", "🚴", "🧘", "🤸", "🥊", "🏊", "🦵", "🧗", "⚡", "🪢", "👟", "🦍", "🎯"];
export const COLORS = ["green", "lime", "teal", "orange", "violet", "pink"];

// Tokens. Every challenge has its own purse.
export const EARN = {
  streak: { 7: 3, 30: 10, 100: 30, 200: 50, 365: 100 },
  win: 4, perfect: 3, record: 2, first: 1, dare: 2,
};
export const SHOP = {
  skip: { cost: 5, icon: "🛌", name: "Skip a day", text: "Take a day off. Your flame stays lit." },
  rescue: { cost: 8, icon: "🧯", name: "Streak rescue", text: "Missed yesterday? Bring the flame back." },
  double: { cost: 3, icon: "⚡", name: "Double points", text: "Everything you do today counts twice on the leaderboard." },
  shield: { cost: 4, icon: "🛡️", name: "Shame shield", text: "Blocks the shame badge once, next time you lose a week." },
  dare: { cost: 2, icon: "😈", name: "Dare a friend", text: "Raise a friend's goal by 10% today. If they accept and do it, they get 2 tokens. If they decline, you get yours back." },
  flame: { cost: 6, icon: "🎨", name: "Flame color", text: "Make your flame your own." },
};
export const FLAMES = { orange: "Classic", green: "Toxic", blue: "Ice", violet: "Mystic", gold: "Legend" };

// ---- Dates (always YYYY-MM-DD) ----
export const addDays = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
const weekday = (day) => new Date(day + "T00:00:00Z").getUTCDay(); // 0 is Sunday
export const monday = (day) => addDays(day, -((weekday(day) + 6) % 7));

// ---- Schedule ----
export const isActive = (c, day) => (c.daily ? day >= c.day && (!c.ends || day <= c.ends) : day === c.day);
export function isRest(c, day) {
  if (!c.daily) return false;
  if (c.rest_every > 0) return daysBetween(c.day, day) % (c.rest_every + 1) === c.rest_every;
  return !!c.rest_days && c.rest_days.includes(String(weekday(day)));
}
// Progressive goals go up once per workout day, never on a rest day.
export function goalOn(c, day) {
  if (!c.daily || !(c.step > 0)) return c.target;
  const total = Math.max(0, daysBetween(c.day, day));
  let work = total;
  if (c.rest_every > 0) work = total - Math.floor(total / (c.rest_every + 1));
  else if (c.rest_days) {
    work = Math.floor(total / 7) * (7 - c.rest_days.length);
    for (let i = total - (total % 7); i < total; i++) if (!isRest(c, addDays(c.day, i))) work++;
  }
  const goal = Math.round((c.target + c.step * work) * 100) / 100;
  return c.cap > 0 ? Math.min(goal, Math.max(c.cap, c.target)) : goal;
}
export const dareGoal = (goal) => (Number.isInteger(goal) ? Math.ceil((goal * 11) / 10) : Math.round(goal * 110) / 100);

// ---- Streaks ----
// Counts finished days backwards. carried(day) is true for rest and skipped days: they don't add, and don't break.
export function run(done, today, carried = () => false, from = "") {
  let n = 0, start = today;
  for (let i = 0, d = today; i < 1000 && d >= from; i++, d = addDays(d, -1)) {
    if (done.has(d)) { n++; start = d; } else if (d !== today && !carried(d)) break;
  }
  return { n, start };
}
export const challengeRun = (c, done, saved, today) => run(done, today, (d) => saved.has(d) || isRest(c, d), c.day);
export function bestRun(c, done, saved, today) {
  let best = 0, n = 0;
  const from = [...done].reduce((a, b) => (b < a ? b : a), today);
  for (let d = from, i = 0; d <= today && i < 1500; d = addDays(d, 1), i++) {
    if (done.has(d)) best = Math.max(best, ++n);
    else if (d !== today && !saved.has(d) && !isRest(c, d)) n = 0;
  }
  return best;
}
export const points = (amount, goal, double) => Math.min(150, Math.round((100 * amount) / goal)) * (double ? 2 : 1);

// ---- Achievements ----
export const ACHIEVEMENTS = [
  ["first", "👊", "First blood", "Finish your first challenge", (s) => s.finishes >= 1],
  ["flame7", "🔥", "On fire", "Reach a 7-day streak", (s) => s.best >= 7],
  ["flame30", "🌋", "Volcanic", "Reach a 30-day streak", (s) => s.best >= 30],
  ["flame100", "☄️", "Unstoppable", "Reach a 100-day streak", (s) => s.best >= 100],
  ["fifty", "🎯", "Regular", "Finish 50 goals", (s) => s.finishes >= 50],
  ["cent", "🏛️", "Institution", "Finish 250 goals", (s) => s.finishes >= 250],
  ["reps1k", "💪", "Thousand club", "Log 1,000 reps", (s) => s.reps >= 1000],
  ["reps10k", "🦍", "Gorilla mode", "Log 10,000 reps", (s) => s.reps >= 10000],
  ["over", "🚀", "Overkill", "Do 150% of a goal", (s) => s.over >= 1.5],
  ["win1", "🏆", "Week winner", "Win a head-to-head week", (s) => s.wins >= 1],
  ["win5", "👑", "Dynasty", "Win 5 weeks", (s) => s.wins >= 5],
  ["dare", "😈", "Dare taken", "Beat a dare", (s) => s.dares >= 1],
  ["rescue", "🧯", "Back from the dead", "Rescue a streak", (s) => s.rescues >= 1],
  ["shame", "🤡", "Good sport", "Wear the shame badge once", (s) => s.losses >= 1],
];

// ---- Ranks, from all-time points ----
export const TIERS = [[0, "Rookie"], [500, "Bronze"], [2000, "Silver"], [5000, "Gold"], [12000, "Platinum"], [25000, "Diamond"], [60000, "Titan"]];
export function tier(total) {
  const i = TIERS.findLastIndex(([min]) => total >= min), next = TIERS[i + 1];
  return { i, name: TIERS[i][1], next: next?.[1], left: next ? next[0] - total : 0, pct: next ? ((total - TIERS[i][0]) / (next[0] - TIERS[i][0])) * 100 : 100 };
}
