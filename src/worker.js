import { b64, unb64, makeKeys, sendPush } from "./push.js";
import {
  UNITS, ICONS, COLORS, EARN, SHOP, FLAMES, addDays, monday, isActive, isRest, goalOn, dareGoal,
  run, challengeRun, bestRun,
} from "../public/rules.js";

const STREAK_WARNING_AT = "20:00"; // local time on each person's phone
const SCHEMA = "6"; // raise this when TABLES or COLUMNS change

const TABLES = [
  `CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS users (
     id INTEGER PRIMARY KEY, token TEXT UNIQUE NOT NULL, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
     tz TEXT NOT NULL, remind_at TEXT NOT NULL DEFAULT '17:00',
     n_friend INTEGER NOT NULL DEFAULT 1, n_remind INTEGER NOT NULL DEFAULT 1, n_streak INTEGER NOT NULL DEFAULT 1,
     last_remind TEXT NOT NULL DEFAULT '', last_streak TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS friends (a INTEGER NOT NULL, b INTEGER NOT NULL, PRIMARY KEY (a, b))`,
  `CREATE TABLE IF NOT EXISTS challenges (
     id INTEGER PRIMARY KEY, owner INTEGER NOT NULL, title TEXT NOT NULL, target REAL NOT NULL, unit TEXT NOT NULL,
     day TEXT NOT NULL, daily INTEGER NOT NULL DEFAULT 0, removed INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS challenges_owner ON challenges (owner)`,
  `CREATE TABLE IF NOT EXISTS progress (
     user INTEGER NOT NULL, challenge INTEGER NOT NULL, day TEXT NOT NULL, amount REAL NOT NULL,
     done INTEGER NOT NULL, notified INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user, day, challenge))`,
  `CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, user INTEGER NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS progress_challenge ON progress (challenge, day)`,
  `CREATE INDEX IF NOT EXISTS progress_day ON progress (day)`,
  `CREATE TABLE IF NOT EXISTS photos (user INTEGER PRIMARY KEY, data TEXT NOT NULL)`,
  // kind: skip, rescue, double, shield, dare (user dares who) or flame (color in data)
  `CREATE TABLE IF NOT EXISTS perks (
     id INTEGER PRIMARY KEY, ref TEXT UNIQUE NOT NULL, user INTEGER NOT NULL, challenge INTEGER NOT NULL, kind TEXT NOT NULL,
     day TEXT NOT NULL DEFAULT '', who INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'on',
     UNIQUE (user, challenge, kind, day, who, data))`,
  // Every token earned (+) or spent (-). The unique key stops anything paying out twice.
  `CREATE TABLE IF NOT EXISTS ledger (
     user INTEGER NOT NULL, challenge INTEGER NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL,
     day TEXT NOT NULL, amount INTEGER NOT NULL, PRIMARY KEY (user, challenge, kind, ref))`,
  `CREATE TABLE IF NOT EXISTS weeks (
     challenge INTEGER NOT NULL, week TEXT NOT NULL, winner INTEGER NOT NULL, loser INTEGER NOT NULL,
     shielded INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (challenge, week))`,
  `CREATE TABLE IF NOT EXISTS messages (
     id INTEGER PRIMARY KEY AUTOINCREMENT, a INTEGER NOT NULL, b INTEGER NOT NULL, at INTEGER NOT NULL,
     kind TEXT NOT NULL, ref TEXT NOT NULL DEFAULT '', text TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS messages_pair ON messages (a, b, id)`,
  // One row per phone that is logged in. Only a fingerprint of its key is kept.
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user INTEGER NOT NULL, at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user)`,
  `CREATE TABLE IF NOT EXISTS joins (challenge INTEGER NOT NULL, user INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY (challenge, user))`,
  `CREATE TABLE IF NOT EXISTS attempts (k TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS attempts_k ON attempts (k, at)`,
];
// Added to tables that already exist. Nothing is ever renamed or dropped, so older data stays as it was.
const COLUMNS = {
  users: { bio: "TEXT NOT NULL DEFAULT ''", avatar: "TEXT NOT NULL DEFAULT ''", last_check: "TEXT NOT NULL DEFAULT ''",
    n_message: "INTEGER NOT NULL DEFAULT 1", n_brag: "INTEGER NOT NULL DEFAULT 1", n_break: "INTEGER NOT NULL DEFAULT 1",
    n_week: "INTEGER NOT NULL DEFAULT 1", n_dare: "INTEGER NOT NULL DEFAULT 1", n_invite: "INTEGER NOT NULL DEFAULT 1",
    pins: "TEXT NOT NULL DEFAULT ''", sorting: "TEXT NOT NULL DEFAULT ''", // challenge ids, like "4,1,7"
    login: "TEXT NOT NULL DEFAULT ''", pass: "TEXT NOT NULL DEFAULT ''", salt: "TEXT NOT NULL DEFAULT ''" },
  friends: { since: "TEXT NOT NULL DEFAULT ''", seen: "INTEGER NOT NULL DEFAULT 0" },
  challenges: { step: "REAL NOT NULL DEFAULT 0", cap: "REAL NOT NULL DEFAULT 0", rest_every: "INTEGER NOT NULL DEFAULT 0",
    rest_days: "TEXT NOT NULL DEFAULT ''", ends: "TEXT NOT NULL DEFAULT ''", h2h: "TEXT NOT NULL DEFAULT ''", // the day head-to-head was switched on
    icon: "TEXT NOT NULL DEFAULT ''", color: "TEXT NOT NULL DEFAULT ''", stake: "TEXT NOT NULL DEFAULT ''",
    // Who is in, and who has been asked, as lists like ",2,5,". Empty members means every friend (challenges from before invitations).
    members: "TEXT NOT NULL DEFAULT ''", asked: "TEXT NOT NULL DEFAULT ''" },
  progress: { goal: "REAL NOT NULL DEFAULT 0", done_at: "INTEGER NOT NULL DEFAULT 0" },
};

let keys; // kept while this copy of the server is running
async function setup(env) {
  if (keys) return;
  const version = await env.DB.prepare(`SELECT v FROM config WHERE k = 'schema'`).first("v").catch(() => null);
  if (version !== SCHEMA) {
    await env.DB.batch(TABLES.map((t) => env.DB.prepare(t)));
    for (const [table, columns] of Object.entries(COLUMNS)) {
      const { results } = await env.DB.prepare(`PRAGMA table_info(${table})`).all();
      const have = new Set(results.map((r) => r.name));
      const add = Object.entries(columns).filter(([name]) => !have.has(name));
      // Two copies of the server can start at once; if the other one added the columns first, that's fine.
      if (add.length) await env.DB.batch(add.map(([name, type]) => env.DB.prepare(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`)))
        .catch((e) => { if (!/duplicate column/i.test(e.message)) throw e; });
    }
    await env.DB.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS users_login ON users (login) WHERE login != ''`).run();
    // Test accounts from before passwords have no login, so nobody can get into them. This clears them out, once.
    const gone = `(SELECT id FROM users WHERE login = '')`;
    await env.DB.batch([
      ...["subs", "sessions", "progress", "photos", "ledger"].map((t) => `DELETE FROM ${t} WHERE user IN ${gone}`),
      `DELETE FROM friends WHERE a IN ${gone} OR b IN ${gone}`, `DELETE FROM messages WHERE a IN ${gone} OR b IN ${gone}`,
      `DELETE FROM perks WHERE user IN ${gone} OR who IN ${gone}`,
      `UPDATE weeks SET winner = CASE WHEN winner IN ${gone} THEN 0 ELSE winner END, loser = CASE WHEN loser IN ${gone} THEN 0 ELSE loser END`,
      `UPDATE challenges SET owner = 0, removed = 1, title = 'Old challenge', stake = '', members = '' WHERE owner IN ${gone}`,
      `DELETE FROM users WHERE login = ''`,
    ].map((q) => env.DB.prepare(q)));
    await env.DB.prepare(`INSERT OR REPLACE INTO config VALUES ('schema', ?)`).bind(SCHEMA).run();
  }
  const read = () => env.DB.prepare(`SELECT v FROM config WHERE k = 'push'`).first("v");
  let saved = await read();
  if (!saved) {
    await env.DB.prepare(`INSERT OR IGNORE INTO config VALUES ('push', ?)`).bind(JSON.stringify(await makeKeys())).run();
    saved = await read();
  }
  keys = JSON.parse(saved);
}

class Oops extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

function randomCode(n) {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no look-alike letters
  let out = "";
  while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && out.length < n) out += abc[b % 31];
  return out;
}
const hash = async (s) => b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

// ---- Dates ----
function localNow(tz, at = new Date()) {
  const s = new Intl.DateTimeFormat("sv-SE", { timeZone: tz, dateStyle: "short", timeStyle: "short" }).format(at);
  return { day: s.slice(0, 10), time: s.slice(11, 16) };
}
const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

// ---- Checking what people send ----
const text = (v, max, what) => {
  const s = String(v ?? "").trim().replace(/\s+/g, " ");
  if (!s) throw new Oops(`Add ${what}.`);
  if (s.length > max) throw new Oops(`That's too long (${max} letters at most).`);
  return s;
};
const zone = (tz) => { try { localNow(tz); return String(tz); } catch { return "UTC"; } };
const clean = (code) => String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

// (Numbers reach the database as 2.0, so they're cast before being compared with text.)
// Challenges person ?1 takes part in: their own, and those of friends whose invitation they accepted.
const MINE = `(owner = ?1 OR (owner IN (SELECT b FROM friends WHERE a = ?1) AND (members = '' OR members LIKE '%,' || CAST(?1 AS INTEGER) || ',%')))`;
const VISIBLE = `removed = 0 AND (day = ?2 OR (daily = 1 AND day <= ?2 AND (ends = '' OR ends >= ?2))) AND ${MINE}`;
const invited = (c, id) => c.owner === id || !c.members || c.members.includes(`,${id},`);
const BALANCE = `(SELECT COALESCE(SUM(amount), 0) FROM ledger WHERE user = ?1 AND challenge = ?2)`;
const SAVED = ["skip", "rescue"];
const num = (v) => Math.round(Number(String(v ?? 0).replace(",", ".")) * 100) / 100;

function pushAllowed(endpoint, env) {
  try {
    const u = new URL(endpoint);
    if (env.TEST_PUSH_ORIGIN && u.origin === env.TEST_PUSH_ORIGIN) return true;
    return u.protocol === "https:" && !u.port &&
      /(^|\.)(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(u.hostname);
  } catch { return false; }
}

async function deliver(env, subs, message) {
  const results = await Promise.all(subs.map(async (s) => {
    try { return [s, await sendPush(s, message, keys, "mailto:repquest@example.com")]; } catch (e) { console.error("push failed", e.message); return [s, 0]; }
  }));
  for (const [, st] of results) if (st >= 300) console.warn("push service answered", st);
  const gone = results.filter(([, st]) => st === 404 || st === 410);
  if (gone.length) await env.DB.batch(gone.map(([s]) => env.DB.prepare(`DELETE FROM subs WHERE endpoint = ?`).bind(s.endpoint)));
  return results.filter(([, st]) => st >= 200 && st < 300).length;
}

// Sends to people who have this kind of notification switched on.
async function notify(env, ids, flag, message) {
  if (!ids.length) return;
  const { results } = await env.DB.prepare(`SELECT s.* FROM subs s JOIN users u ON u.id = s.user
    WHERE u.${flag} = 1 AND u.id IN (SELECT value FROM json_each(?)) LIMIT 30`).bind(JSON.stringify(ids)).all();
  await deliver(env, results, message);
}
// Everyone taking part in a challenge.
async function circle(env, c) {
  const { results } = await env.DB.prepare(`SELECT u.id, u.name, u.tz, '' since FROM users u WHERE u.id = ?1
    UNION ALL SELECT u.id, u.name, u.tz, MAX(f.since, COALESCE(j.day, '')) FROM friends f JOIN users u ON u.id = f.b
      LEFT JOIN joins j ON j.user = u.id AND j.challenge = ?2 WHERE f.a = ?1`).bind(c.owner, c.id).all();
  return results.filter((u) => invited(c, u.id));
}
const isFriend = async (env, a, b) => !!(await env.DB.prepare(`SELECT 1 x FROM friends WHERE a = ? AND b = ?`).bind(a, b).first());
const idList = (s) => s.split(",").filter(Boolean).map(Number);
const daySet = (list) => new Set(list ? list.split(",") : []);

async function findChallenge(env, me, today, id) {
  const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ?3 AND ${VISIBLE}`).bind(me.id, today, Number(id) || 0).first();
  if (!c) throw new Oops("That challenge isn't running any more.", 404);
  return c;
}
// Takes the tokens and adds the perk together, or does neither.
async function buy(env, me, c, today, cost, perk) {
  const ref = crypto.randomUUID();
  const [added] = await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO perks (ref, user, challenge, kind, day, who, data, status)
      SELECT ?3, ?1, ?2, ?4, ?5, ?6, ?7, ?8 WHERE ${BALANCE} >= ?9`)
      .bind(me.id, c.id, ref, perk.kind, perk.day ?? "", perk.who ?? 0, perk.data ?? "", perk.status ?? "on", cost),
    env.DB.prepare(`INSERT INTO ledger (user, challenge, kind, ref, day, amount)
      SELECT ?1, ?2, 'buy', ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM perks WHERE ref = ?3)`).bind(me.id, c.id, ref, today, -cost),
  ]);
  if (!added.meta.changes) {
    const have = await env.DB.prepare(`SELECT ${BALANCE} n`).bind(me.id, c.id).first("n");
    throw new Oops(have < cost ? `You need ${cost} tokens and have ${have}.` : "You already have that one.");
  }
}

// ---- What the app can ask for ----
const actions = {
  async state({ env, me, today }) {
    const people = `(SELECT ?1 UNION SELECT b FROM friends WHERE a = ?1)`;
    const lastWeek = addDays(monday(today), -7);
    const [friends, circles, rows, recent, runs, perks, purses, weeks, asks] = (await env.DB.batch([
      env.DB.prepare(`SELECT u.id, u.name, u.bio, u.avatar, u.tz, f.seen,
        (SELECT COUNT(*) FROM messages m WHERE m.a = u.id AND m.b = ?1 AND m.id > f.seen) unread
        FROM friends f JOIN users u ON u.id = f.b WHERE f.a = ?1 ORDER BY u.name COLLATE NOCASE`).bind(me.id),
      env.DB.prepare(`SELECT a, b FROM friends WHERE a IN ${people} AND b IN ${people}`).bind(me.id),
      env.DB.prepare(`SELECT * FROM challenges WHERE removed = 0 AND (day IN (?2, ?3) OR (daily = 1 AND day <= ?2 AND (ends = '' OR ends >= ?2)))
        AND ${MINE} ORDER BY id`).bind(me.id, today, addDays(today, 1)),
      env.DB.prepare(`SELECT user, challenge, day, amount, done, goal, done_at FROM progress WHERE day >= ?2 AND user IN ${people}`).bind(me.id, addDays(today, -8)),
      env.DB.prepare(`SELECT user, challenge, group_concat(day) days FROM progress WHERE done = 1 AND day >= ?2 AND user IN ${people} GROUP BY user, challenge`).bind(me.id, addDays(today, -400)),
      env.DB.prepare(`SELECT * FROM perks WHERE (user IN ${people} OR who = ?1) AND (kind IN ('flame', 'shield') OR day >= ?2)`).bind(me.id, addDays(today, -400)),
      env.DB.prepare(`SELECT user, challenge, SUM(amount) n FROM ledger WHERE user IN ${people} GROUP BY user, challenge`).bind(me.id),
      env.DB.prepare(`SELECT * FROM weeks WHERE week = ?`).bind(lastWeek),
      env.DB.prepare(`SELECT * FROM challenges WHERE removed = 0 AND asked LIKE '%,' || CAST(?1 AS INTEGER) || ',%' AND owner IN (SELECT b FROM friends WHERE a = ?1)
        AND (day >= ?2 OR (daily = 1 AND (ends = '' OR ends >= ?2))) ORDER BY id`).bind(me.id, today),
    ])).map((r) => r.results);

    // A dare nobody answered is paid back once its day is over everywhere.
    for (const d of perks.filter((p) => p.kind === "dare" && p.status === "pending" && p.user === me.id && p.day < addDays(today, -1)).slice(0, 5))
      await refundDare(env, d, today, "expired");

    const all = [me, ...friends];
    const local = new Map(all.map((u) => [u.id, u.id === me.id ? today : localNow(u.tz).day])); // each person's own date
    const linked = new Set(circles.map((x) => `${x.a}-${x.b}`));
    const doneBy = new Map(runs.map((r) => [`${r.user}-${r.challenge}`, daySet(r.days)]));
    const purse = new Map(purses.map((p) => [`${p.user}-${p.challenge}`, p.n]));
    const today_ = rows.filter((c) => isActive(c, today)), names = new Map(all.map((u) => [u.id, u.name]));
    const inIt = (c, id) => invited(c, id) && (c.owner === id || linked.has(`${c.owner}-${id}`));
    const savedFor = (id, c) => new Set(perks.filter((p) => p.user === id && p.challenge === c.id && SAVED.includes(p.kind)).map((p) => p.day));

    const publish = (c, day) => {
      const result = weeks.find((w) => w.challenge === c.id);
      return {
        id: c.id, owner: c.owner, title: c.title, unit: c.unit, day: c.day, daily: c.daily, target: goalOn(c, day),
        base: c.target, step: c.step, cap: c.cap, rest_every: c.rest_every, rest_days: c.rest_days, ends: c.ends, h2h: !!c.h2h,
        icon: c.icon, color: c.color, stake: c.stake, asked: c.owner === me.id ? c.asked.split(",").filter(Boolean).map(Number).filter((id) => names.has(id)) : [], rest: isRest(c, day),
        lastWeek: result && { winner: result.winner, loser: result.loser, shielded: !!result.shielded },
        people: all.filter((u) => inIt(c, u.id)).map((u) => {
          const now = local.get(u.id), done = doneBy.get(`${u.id}-${c.id}`) ?? new Set(), saved = savedFor(u.id, c);
          const entry = recent.find((r) => r.user === u.id && r.challenge === c.id && r.day === now);
          const own = (kind) => perks.filter((p) => p.user === u.id && p.challenge === c.id && p.kind === kind);
          const dared = perks.some((p) => p.kind === "dare" && p.who === u.id && p.challenge === c.id && p.day === now && p.status === "on");
          const goal = dared ? dareGoal(goalOn(c, now)) : goalOn(c, now), yesterday = addDays(now, -1);
          const out = {
            id: u.id, amount: entry?.amount ?? 0, done: !!entry?.done, goal, dared, rest: isRest(c, now), skip: saved.has(now),
            streak: c.daily ? challengeRun(c, done, saved, now).n : 0, tokens: purse.get(`${u.id}-${c.id}`) ?? 0,
            flame: own("flame").find((p) => p.status === "on")?.data ?? "orange", double: own("double").some((p) => p.day === now),
            week: recent.filter((r) => r.user === u.id && r.challenge === c.id && r.day >= monday(now) && r.day <= now).reduce((n, r) => n + r.amount, 0),
          };
          if (u.id !== me.id) return out;
          out.shield = own("shield").some((p) => p.status === "on");
          out.flames = own("flame").map((p) => p.data);
          out.skipTomorrow = saved.has(addDays(now, 1));
          if (c.daily && yesterday >= c.day && !done.has(yesterday) && !saved.has(yesterday) && !isRest(c, yesterday)) {
            const lost = challengeRun(c, done, new Set([...saved, yesterday]), yesterday).n;
            if (lost) out.rescue = lost;
          }
          return out;
        }),
      };
    };
    const daily = rows.filter((c) => c.daily);
    const describe = (id) => {
      const now = local.get(id), set = new Set();
      for (const r of runs) if (r.user === id) for (const d of daySet(r.days)) set.add(d);
      const saves = new Map(daily.filter((c) => inIt(c, id)).map((c) => [c, savedFor(id, c)]));
      // A day off counts as carried when every daily challenge was resting or skipped.
      const carried = (d) => { const on = [...saves].filter(([c]) => isActive(c, d)); return on.length > 0 && on.every(([c, saved]) => isRest(c, d) || saved.has(d)); };
      const mark = weeks.filter((w) => rows.some((c) => c.id === w.challenge));
      return {
        streak: run(set, now, carried).n, week: [-6, -5, -4, -3, -2, -1, 0].map((n) => set.has(addDays(now, n))),
        shame: mark.filter((w) => w.loser === id && !w.shielded).map((w) => rows.find((c) => c.id === w.challenge).title),
        crown: mark.filter((w) => w.winner === id).map((w) => rows.find((c) => c.id === w.challenge).title),
      };
    };
    return {
      v: 2, today, pushKey: keys.publicKey,
      me: { id: me.id, name: me.name, login: me.login, code: me.code, bio: me.bio, avatar: me.avatar, remindAt: me.remind_at,
        pins: idList(me.pins), order: idList(me.sorting), nFriend: !!me.n_friend, nRemind: !!me.n_remind, nStreak: !!me.n_streak, nMessage: !!me.n_message, nBrag: !!me.n_brag,
        nBreak: !!me.n_break, nWeek: !!me.n_week, nDare: !!me.n_dare, nInvite: !!me.n_invite, ...describe(me.id) },
      friends: friends.map(({ tz, seen, ...f }) => ({ ...f, ...describe(f.id) })),
      challenges: today_.map((c) => publish(c, today)),
      upcoming: rows.filter((c) => c.day > today).map((c) => publish(c, c.day)),
      invites: asks.map((c) => publish(c, c.day > today ? c.day : today)),
      dares: perks.filter((p) => p.kind === "dare" && p.who === me.id && p.status === "pending" && p.day === today && today_.some((c) => c.id === p.challenge) && names.has(p.user))
        .map((p) => ({ id: p.id, from: p.user, challenge: p.challenge })),
      progress: recent.filter((r) => r.day === local.get(r.user)).map(({ user, challenge, amount, done }) => ({ user, challenge, amount, done })),
    };
  },

  async challenge({ env, me, today, body, later }) {
    const title = text(body.title, 40, "a name for the challenge");
    const target = num(body.target);
    if (!(target > 0 && target <= 100000)) throw new Oops("Set a goal between 0 and 100,000.");
    if (!UNITS.includes(body.unit)) throw new Oops("Pick a unit.");
    const daily = body.when === "daily", tomorrow = body.when === "tomorrow" || (daily && body.start === "tomorrow");
    const day = tomorrow ? addDays(today, 1) : today;
    const step = daily ? num(body.step) : 0, cap = step ? num(body.cap) : 0;
    if (!(step >= 0 && step <= 10000)) throw new Oops("The daily increase should be between 0 and 10,000.");
    if (cap && !(cap >= target && cap <= 100000)) throw new Oops("The highest goal can't be lower than the starting goal.");
    const every = daily && body.rest === "every" ? Math.round(num(body.restEvery)) : 0;
    if (daily && body.rest === "every" && !(every >= 1 && every <= 30)) throw new Oops("Rest after 1 to 30 workout days.");
    const days = daily && body.rest === "days" ? [...new Set(String(body.restDays ?? "").replace(/[^0-6]/g, ""))].sort().join("") : "";
    if (days.length > 6) throw new Oops("Leave at least one workout day in the week.");
    const length = daily ? Math.round(num(body.length)) : 0;
    if (!(length >= 0 && length <= 1000)) throw new Oops("A challenge can last up to 1,000 days.");
    const guests = await pickFriends(env, me, body.invite);
    const count = await env.DB.prepare(`SELECT COUNT(*) n FROM challenges WHERE owner = ?1 AND removed = 0 AND ((daily = 1 AND (ends = '' OR ends >= ?2)) OR day >= ?2)`).bind(me.id, today).first("n");
    if (count >= 20) throw new Oops("You already have 20 challenges. Remove one first.");
    await env.DB.prepare(`INSERT INTO challenges (owner, title, target, unit, day, daily, step, cap, rest_every, rest_days, ends, h2h, icon, color, stake, members, asked)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ',,', ?)`)
      .bind(me.id, title, target, body.unit, day, daily ? 1 : 0, step, cap, every, days, length ? addDays(day, length - 1) : "",
        daily && body.h2h ? day : "", ICONS.includes(body.icon) ? body.icon : "", COLORS.includes(body.color) ? body.color : "",
        String(body.stake ?? "").trim().slice(0, 60), guests.length ? `,${guests.join(",")},` : "").run();
    later(askFriends(env, me, guests, title, `${target} ${body.unit}${daily ? " a day" : tomorrow ? " tomorrow" : " today"}`));
  },

  // Asks more friends later on. Someone who said no can be asked again.
  async "challenge/invite"({ env, me, today, body, later }) {
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ? AND owner = ? AND removed = 0`).bind(Number(body.id) || 0, me.id).first();
    if (!c) throw new Oops("Only the person who made a challenge can invite people.", 404);
    const guests = (await pickFriends(env, me, body.invite)).filter((id) => !invited(c, id) && !c.asked.includes(`,${id},`));
    if (!guests.length) throw new Oops("Pick at least one friend.");
    await env.DB.prepare(`UPDATE challenges SET asked = (CASE WHEN asked = '' THEN ',' ELSE asked END) || ? WHERE id = ?`).bind(`${guests.join(",")},`, c.id).run();
    later(askFriends(env, me, guests, c.title, `${goalOn(c, today > c.day ? today : c.day)} ${c.unit}${c.daily ? " a day" : ""}`));
  },

  async "challenge/answer"({ env, me, today, body, later }) {
    const mark = `,${me.id},`, id = Number(body.id) || 0;
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ?1 AND removed = 0 AND asked LIKE '%' || ?2 || '%' AND owner IN (SELECT b FROM friends WHERE a = ?3)`).bind(id, mark, me.id).first();
    if (!c || (c.daily ? c.ends && c.ends < today : c.day < today)) throw new Oops("That invitation is no longer open.", 404);
    await env.DB.batch([
      ...(body.accept ? [
        env.DB.prepare(`UPDATE challenges SET members = members || ?2 WHERE id = ?1 AND members != '' AND members NOT LIKE '%' || ?3 || '%'`).bind(id, `${me.id},`, mark),
        env.DB.prepare(`INSERT OR REPLACE INTO joins VALUES (?, ?, ?)`).bind(id, me.id, today),
      ] : []),
      env.DB.prepare(`UPDATE challenges SET asked = replace(asked, ?2, ',') WHERE id = ?1`).bind(id, mark),
    ]);
    later(notify(env, [c.owner], "n_invite", { title: body.accept ? `${me.name} is in 💪` : `${me.name} said no`, body: body.accept ? `They joined ${c.title}. Game on.` : `They're sitting out ${c.title}.`, tag: `join-${c.id}-${me.id}` }));
  },

  async "challenge/leave"({ env, me, body }) {
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ?2 AND removed = 0 AND owner != ?1 AND ${MINE}`).bind(me.id, Number(body.id) || 0).first();
    if (!c) throw new Oops("You're not in that challenge.", 404);
    // An older challenge that includes every friend gets a real list first.
    if (!c.members) await env.DB.prepare(`UPDATE challenges SET members = ? WHERE id = ? AND members = ''`).bind(`,${(await circle(env, c)).filter((p) => p.id !== c.owner).map((p) => p.id).join(",")},`, c.id).run();
    await env.DB.prepare(`UPDATE challenges SET members = replace(members, ?, ',') WHERE id = ?`).bind(`,${me.id},`, c.id).run();
  },

  // How someone arranged their own Today page. Nobody else sees it.
  async arrange({ env, me, body }) {
    const ids = (list) => (Array.isArray(list) ? [...new Set(list.map(Number))].filter((n) => Number.isInteger(n) && n > 0).slice(0, 200).join(",") : "");
    await env.DB.prepare(`UPDATE users SET pins = ?, sorting = ? WHERE id = ?`).bind(ids(body.pins), ids(body.order), me.id).run();
  },

  // The goal and rest days can't change later, so nobody can bend the rules halfway.
  async "challenge/edit"({ env, me, today, body }) {
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ? AND owner = ? AND removed = 0`).bind(Number(body.id) || 0, me.id).first();
    if (!c) throw new Oops("Only the person who made a challenge can change it.", 404);
    await env.DB.prepare(`UPDATE challenges SET title = ?, icon = ?, color = ?, stake = ?, h2h = ? WHERE id = ?`)
      .bind(text(body.title, 40, "a name for the challenge"), ICONS.includes(body.icon) ? body.icon : "", COLORS.includes(body.color) ? body.color : "",
        String(body.stake ?? "").trim().slice(0, 60), c.daily && body.h2h ? c.h2h || today : "", c.id).run();
  },

  async "challenge/remove"({ env, me, body }) {
    await env.DB.prepare(`UPDATE challenges SET removed = 1 WHERE id = ? AND owner = ?`).bind(Number(body.id) || 0, me.id).run();
  },

  async log({ env, me, today, body, later }) {
    // body.day guards against taps saved just after midnight counting for the wrong day.
    if (body.day !== today) throw new Oops("A new day has started. Pull up today's challenges and try again.", 409);
    const c = await findChallenge(env, me, today, body.id);
    if (isRest(c, today)) throw new Oops("It's a rest day. Your streak is safe.");
    const amount = num(body.amount);
    if (!(amount >= 0 && amount <= 1e6)) throw new Oops("That amount doesn't look right.");
    const dare = await env.DB.prepare(`SELECT id, user FROM perks WHERE kind = 'dare' AND who = ? AND challenge = ? AND day = ? AND status = 'on'`).bind(me.id, c.id, today).first();
    const goal = dare ? dareGoal(goalOn(c, today)) : goalOn(c, today), done = amount >= goal ? 1 : 0;
    await env.DB.prepare(`INSERT INTO progress (user, challenge, day, amount, done, goal, done_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
      ON CONFLICT DO UPDATE SET amount = excluded.amount, goal = excluded.goal,
      done_at = CASE WHEN excluded.done = 0 THEN 0 WHEN done = 1 THEN done_at ELSE excluded.done_at END, done = excluded.done`)
      .bind(me.id, c.id, today, amount, done, goal, done ? Date.now() : 0).run();
    if (!done) {
      // Undoing a finish gives back the tokens it earned, unless they're already spent.
      const today_ = `user = ?1 AND challenge = ?2 AND day = ?3 AND kind IN ('streak', 'perfect', 'record', 'first', 'dare')`;
      await env.DB.prepare(`DELETE FROM ledger WHERE ${today_} AND ${BALANCE} >= (SELECT COALESCE(SUM(amount), 0) FROM ledger WHERE ${today_})`).bind(me.id, c.id, today).run();
      return { earned: [] };
    }
    const people = await circle(env, c);
    const [history, savedRows, others, best] = (await env.DB.batch([
      env.DB.prepare(`SELECT group_concat(day) days FROM progress WHERE user = ? AND challenge = ? AND done = 1 AND day >= ?`).bind(me.id, c.id, addDays(today, -1000)),
      env.DB.prepare(`SELECT day FROM perks WHERE user = ? AND challenge = ? AND kind IN ('skip', 'rescue')`).bind(me.id, c.id),
      env.DB.prepare(`SELECT COUNT(*) n FROM progress WHERE challenge = ? AND day = ? AND done = 1 AND user != ?`).bind(c.id, today, me.id),
      env.DB.prepare(`SELECT COUNT(*) n, MAX(amount) top FROM progress WHERE user = ? AND challenge = ? AND day < ? AND amount > 0`).bind(me.id, c.id, today),
    ])).map((r) => r.results);
    const days = daySet(history[0]?.days), saved = new Set(savedRows.map((r) => r.day)), earn = [];
    const streak = challengeRun(c, days, saved, today);
    if (c.daily) {
      for (const [n, tokens] of Object.entries(EARN.streak)) if (streak.n >= n) earn.push(["streak", `${streak.start}:${n}`, tokens, `${n}-day streak`]);
      const week = Array.from({ length: 7 }, (_, i) => addDays(monday(today), i)), work = week.filter((d) => isActive(c, d) && !isRest(c, d));
      if (c.day <= week[0] && work.length >= 3 && work.every((d) => days.has(d))) earn.push(["perfect", week[0], EARN.perfect, "Perfect week"]);
      if (best[0].n >= 3 && amount > best[0].top && amount > goal) earn.push(["record", week[0], EARN.record, "New personal record"]);
      if (people.length > 1 && !others[0].n) earn.push(["first", today, EARN.first, "First to finish today"]);
      if (dare) earn.push(["dare", String(dare.id), EARN.dare, "Dare beaten"]);
    }
    const paid = earn.length ? await env.DB.batch(earn.map(([kind, ref, tokens]) =>
      env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) VALUES (?, ?, ?, ?, ?, ?)`).bind(me.id, c.id, kind, ref, today, tokens))) : [];
    const earned = earn.filter((_, i) => paid[i].meta.changes).map(([, , tokens, why]) => ({ tokens, why }));
    // Only the first finish of the day tells friends, even after an undo.
    const first = await env.DB.prepare(`UPDATE progress SET notified = 1 WHERE user = ? AND challenge = ? AND day = ? AND notified = 0`).bind(me.id, c.id, today).run();
    if (first.meta.changes) later((async () => {
      const { results } = await env.DB.prepare(`SELECT b FROM friends WHERE a = ?`).bind(me.id).all();
      const known = new Set(results.map((r) => r.b));
      await notify(env, people.filter((p) => known.has(p.id)).map((p) => p.id), "n_friend",
        { title: `${me.name} finished ${c.title}`, body: `${amount} ${c.unit} done. Your turn?`, tag: `done-${me.id}-${c.id}` });
    })());
    return { earned, streak: streak.n };
  },

  async perk({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id), item = Object.hasOwn(SHOP, body.kind) && SHOP[body.kind];
    if (!item || !c.daily) throw new Oops("That's not in the shop.");
    const has = async (day) => {
      const [p, s] = (await env.DB.batch([
        env.DB.prepare(`SELECT done FROM progress WHERE user = ? AND challenge = ? AND day = ?`).bind(me.id, c.id, day),
        env.DB.prepare(`SELECT 1 x FROM perks WHERE user = ? AND challenge = ? AND day = ? AND kind IN ('skip', 'rescue')`).bind(me.id, c.id, day),
      ])).map((r) => r.results[0]);
      return { done: !!p?.done, saved: !!s };
    };
    if (body.kind === "skip") {
      const day = body.day === "tomorrow" ? addDays(today, 1) : today, at = await has(day);
      if (!isActive(c, day)) throw new Oops("The challenge is over by then.");
      if (isRest(c, day)) throw new Oops("That's already a rest day. Keep your tokens.");
      if (at.done) throw new Oops("You already finished that day. Keep your tokens.");
      if (at.saved) throw new Oops("You're already skipping that day.");
      await buy(env, me, c, today, item.cost, { kind: "skip", day });
    } else if (body.kind === "rescue") {
      const day = addDays(today, -1), at = await has(day);
      if (day < c.day || isRest(c, day) || at.done || at.saved) throw new Oops("There's nothing to rescue from yesterday.");
      await buy(env, me, c, today, item.cost, { kind: "rescue", day });
    } else if (body.kind === "double") {
      if (isRest(c, today)) throw new Oops("It's a rest day. Save this for a workout day.");
      await buy(env, me, c, today, item.cost, { kind: "double", day: today });
    } else if (body.kind === "shield") {
      if (!c.h2h) throw new Oops("This challenge has no weekly head-to-head, so there's no shame to block.");
      if (await env.DB.prepare(`SELECT 1 x FROM perks WHERE user = ? AND challenge = ? AND kind = 'shield' AND status = 'on'`).bind(me.id, c.id).first()) throw new Oops("You already have a shield ready.");
      await buy(env, me, c, today, item.cost, { kind: "shield", day: today });
    } else if (body.kind === "flame") {
      if (!Object.hasOwn(FLAMES, body.color)) throw new Oops("Pick a color.");
      const owned = body.color === "orange" || (await env.DB.prepare(`SELECT 1 x FROM perks WHERE user = ? AND challenge = ? AND kind = 'flame' AND data = ?`).bind(me.id, c.id, body.color).first());
      if (!owned) await buy(env, me, c, today, item.cost, { kind: "flame", data: body.color });
      await env.DB.prepare(`UPDATE perks SET status = CASE WHEN data = ? THEN 'on' ELSE 'off' END WHERE user = ? AND challenge = ? AND kind = 'flame'`).bind(body.color, me.id, c.id).run();
    } else if (body.kind === "dare") {
      const who = (await circle(env, c)).find((p) => p.id === Number(body.who) && p.id !== me.id);
      if (!who || !(await isFriend(env, me.id, who.id))) throw new Oops("Pick a friend who is in this challenge.");
      const day = localNow(who.tz).day;
      if (!isActive(c, day) || isRest(c, day)) throw new Oops(`It's a rest day for ${who.name}.`);
      const theirs = await env.DB.prepare(`SELECT (SELECT done FROM progress WHERE user = ?1 AND challenge = ?2 AND day = ?3) done,
        (SELECT COUNT(*) FROM perks WHERE kind = 'dare' AND who = ?1 AND challenge = ?2 AND day = ?3) dares`).bind(who.id, c.id, day).first();
      if (theirs.done) throw new Oops(`${who.name} already finished today.`);
      if (theirs.dares) throw new Oops(`${who.name} already got a dare today.`);
      await buy(env, me, c, today, item.cost, { kind: "dare", day, who: who.id, status: "pending" });
      later(notify(env, [who.id], "n_dare", { title: `${me.name} dares you 😈`, body: `Do ${dareGoal(goalOn(c, day))} ${c.unit} of ${c.title} today. Do you accept?`, tag: `dare-${me.id}-${c.id}` }));
    }
  },

  async "dare/answer"({ env, me, today, body, later }) {
    const d = await env.DB.prepare(`SELECT * FROM perks WHERE id = ? AND kind = 'dare' AND who = ? AND status = 'pending'`).bind(Number(body.id) || 0, me.id).first();
    if (!d || d.day !== today) throw new Oops("That dare has expired.", 404);
    const c = await findChallenge(env, me, today, d.challenge);
    if (body.accept) {
      if (await env.DB.prepare(`SELECT 1 x FROM progress WHERE user = ? AND challenge = ? AND day = ? AND done = 1`).bind(me.id, c.id, today).first())
        throw new Oops("You already finished today, so this dare can't count.");
      await env.DB.prepare(`UPDATE perks SET status = 'on' WHERE id = ? AND status = 'pending'`).bind(d.id).run();
    } else await refundDare(env, d, today, "declined");
    later(notify(env, [d.user], "n_dare", { title: body.accept ? `${me.name} took your dare` : `${me.name} backed out of your dare 🐔`,
      body: body.accept ? `${c.title} just got harder for them.` : "Your tokens are back.", tag: `dare-${me.id}-${c.id}` }));
  },

  // ---- Leaderboards and stats ----
  async board({ env, me, today }) {
    const people = `(SELECT ?1 UNION SELECT b FROM friends WHERE a = ?1)`;
    const goal = `(CASE WHEN p.goal > 0 THEN p.goal ELSE c.target END)`;
    const score = `(MIN(150, ROUND(100.0 * p.amount / ${goal})) * (CASE WHEN x.id IS NULL THEN 1 ELSE 2 END))`;
    const from = `FROM progress p JOIN challenges c ON c.id = p.challenge
      LEFT JOIN perks x ON x.user = p.user AND x.challenge = p.challenge AND x.kind = 'double' AND x.day = p.day
      WHERE p.user IN ${people} AND ${MINE.replaceAll("owner", "c.owner").replaceAll("members", "c.members")}`;
    const [totals, days, tokens, zones, titles] = (await env.DB.batch([
      env.DB.prepare(`SELECT p.user, p.challenge, CAST(SUM(${score}) AS INTEGER) points, SUM(p.done) finishes ${from} GROUP BY p.user, p.challenge`).bind(me.id),
      env.DB.prepare(`SELECT p.user, p.challenge, p.day, p.amount, p.done, CAST(${score} AS INTEGER) points ${from} AND p.day >= ?2`).bind(me.id, addDays(monday(today), -8)),
      env.DB.prepare(`SELECT l.user, l.challenge, SUM(l.amount) n FROM ledger l JOIN challenges c ON c.id = l.challenge WHERE l.user IN ${people}
        AND ${MINE.replaceAll("owner", "c.owner").replaceAll("members", "c.members")} GROUP BY l.user, l.challenge`).bind(me.id),
      env.DB.prepare(`SELECT id, tz FROM users WHERE id IN ${people}`).bind(me.id),
      env.DB.prepare(`SELECT id, title, unit, icon, removed FROM challenges WHERE ${MINE} ORDER BY removed, id DESC LIMIT 60`).bind(me.id),
    ])).map((r) => r.results);
    return { totals, days, tokens, challenges: titles, today: Object.fromEntries(zones.map((u) => [u.id, u.id === me.id ? today : localNow(u.tz).day])) };
  },

  async profile({ env, me, today, body }) {
    const id = Number(body.id) || me.id;
    if (id !== me.id && !(await isFriend(env, me.id, id))) throw new Oops("You're not connected with this person.", 404);
    const [mine, runs, sums, wins, extras, tz] = (await env.DB.batch([
      env.DB.prepare(`SELECT id FROM challenges WHERE ${MINE}`).bind(me.id),
      env.DB.prepare(`SELECT c.*, group_concat(p.day) days, SUM(p.done) finishes, SUM(p.amount) amount FROM progress p JOIN challenges c ON c.id = p.challenge
        WHERE p.user = ? AND p.done = 1 GROUP BY c.id`).bind(id),
      env.DB.prepare(`SELECT COUNT(CASE WHEN p.done = 1 THEN 1 END) finishes, COALESCE(SUM(CASE WHEN c.unit = 'reps' THEN p.amount END), 0) reps,
        MAX(p.amount / (CASE WHEN p.goal > 0 THEN p.goal ELSE c.target END)) over FROM progress p JOIN challenges c ON c.id = p.challenge WHERE p.user = ?`).bind(id),
      env.DB.prepare(`SELECT COUNT(CASE WHEN winner = ?1 THEN 1 END) wins, COUNT(CASE WHEN loser = ?1 AND shielded = 0 THEN 1 END) losses FROM weeks WHERE ?1 IN (winner, loser)`).bind(id),
      env.DB.prepare(`SELECT kind, challenge, day, (SELECT COUNT(*) FROM ledger WHERE user = ?1 AND kind = 'dare') dares FROM perks WHERE user = ?1 AND kind IN ('skip', 'rescue')
        UNION ALL SELECT 'none', 0, '', (SELECT COUNT(*) FROM ledger WHERE user = ?1 AND kind = 'dare')`).bind(id),
      env.DB.prepare(`SELECT tz FROM users WHERE id = ?`).bind(id),
    ])).map((r) => r.results);
    const now = id === me.id ? today : localNow(tz[0].tz).day, shared = new Set(mine.map((c) => c.id)), every = new Set();
    let best = 0;
    const flames = runs.map((c) => {
      const done = daySet(c.days), saved = new Set(extras.filter((p) => p.challenge === c.id && p.kind !== "none").map((p) => p.day));
      for (const d of done) every.add(d);
      const top = c.daily ? bestRun(c, done, saved, now) : 0;
      best = Math.max(best, top);
      return { id: c.id, title: c.title, icon: c.icon, unit: c.unit, daily: c.daily, finishes: c.finishes, amount: c.amount, best: top,
        now: c.daily && !c.removed && isActive(c, now) ? challengeRun(c, done, saved, now).n : 0, open: !c.removed && isActive(c, now) };
    });
    best = Math.max(best, bestRun({ daily: 0 }, every, new Set(), now));
    return { ...sums[0], ...wins[0], best, dares: extras[0].dares, rescues: extras.filter((p) => p.kind === "rescue").length, days: every.size,
      flames: flames.filter((f) => f.daily && shared.has(f.id)).sort((a, b) => b.open - a.open || b.now - a.now || b.best - a.best).slice(0, 12) };
  },

  async "me/save"({ env, me, body }) {
    const name = text(body.name, 24, "your name"), bio = String(body.bio ?? "").trim().replace(/\s+/g, " ").slice(0, 160);
    let avatar = /^a\d{1,2}$/.test(body.avatar) ? body.avatar : me.avatar;
    if (body.photo) {
      if (typeof body.photo !== "string" || body.photo.length > 150000 || !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(body.photo)) throw new Oops("That picture couldn't be used. Try another one.");
      await env.DB.prepare(`INSERT OR REPLACE INTO photos VALUES (?, ?)`).bind(me.id, body.photo).run();
      avatar = `p${Date.now()}`; // a new number tells phones to fetch the new picture
    } else if (avatar[0] !== "p") await env.DB.prepare(`DELETE FROM photos WHERE user = ?`).bind(me.id).run();
    await env.DB.prepare(`UPDATE users SET name = ?, bio = ?, avatar = ? WHERE id = ?`).bind(name, bio, avatar, me.id).run();
  },

  async photo({ env, me, body }) {
    const id = Number(body.id) || 0;
    if (id !== me.id && !(await isFriend(env, me.id, id))) throw new Oops("Not found", 404);
    return { data: (await env.DB.prepare(`SELECT data FROM photos WHERE user = ?`).bind(id).first("data")) ?? "" };
  },

  // ---- Messages ----
  async chat({ env, me, body }) {
    const id = Number(body.id) || 0;
    if (!(await isFriend(env, me.id, id))) throw new Oops("You can only message friends.", 404);
    const { results } = await env.DB.prepare(`SELECT id, a, at, kind, text FROM (SELECT * FROM messages WHERE a = ?1 AND b = ?2 AND id > ?3
      UNION ALL SELECT * FROM messages WHERE a = ?2 AND b = ?1 AND id > ?3) ORDER BY id DESC LIMIT 100`).bind(me.id, id, Number(body.after) || 0).all();
    if (results.length) await env.DB.prepare(`UPDATE friends SET seen = MAX(seen, ?) WHERE a = ? AND b = ?`).bind(results[0].id, me.id, id).run();
    return { messages: results.reverse().map(({ a, ...m }) => ({ ...m, mine: a === me.id })) };
  },

  async message({ env, me, body, later }) {
    const id = Number(body.id) || 0, words = text(body.text, 500, "a message");
    if (!(await isFriend(env, me.id, id))) throw new Oops("You can only message friends.", 404);
    await calm(env, me);
    await env.DB.prepare(`INSERT INTO messages (a, b, at, kind, text) VALUES (?, ?, ?, 'msg', ?)`).bind(me.id, id, Date.now(), words).run();
    later(notify(env, [id], "n_message", { title: me.name, body: words.slice(0, 160), tag: `chat-${me.id}`, url: `/?chat=${me.id}` }));
  },

  async brag({ env, me, today, body, later }) {
    const id = Number(body.id) || 0, words = text(body.text, 200, "some trash talk");
    if (!(await isFriend(env, me.id, id))) throw new Oops("You can only brag to friends.", 404);
    const c = await findChallenge(env, me, today, body.challenge), them = (await circle(env, c)).find((p) => p.id === id);
    if (!them) throw new Oops("They aren't in this challenge.");
    const finished = (user, day) => env.DB.prepare(`SELECT 1 x FROM progress WHERE user = ? AND challenge = ? AND day = ? AND done = 1`).bind(user, c.id, day).first();
    if (!(await finished(me.id, today))) throw new Oops("Finish yours first, then brag.");
    if (await finished(id, localNow(them.tz).day)) throw new Oops(`Too late. ${them.name} finished too.`);
    await calm(env, me);
    const sent = await env.DB.prepare(`INSERT INTO messages (a, b, at, kind, ref, text) SELECT ?1, ?2, ?3, 'brag', ?4, ?5
      WHERE NOT EXISTS (SELECT 1 FROM messages WHERE a = ?1 AND b = ?2 AND ref = ?4)`).bind(me.id, id, Date.now(), `${c.id}:${today}`, words).run();
    if (!sent.meta.changes) throw new Oops("One brag per challenge per day. Save some for tomorrow.");
    later(notify(env, [id], "n_brag", { title: `${me.name} is bragging 😏`, body: words, tag: `chat-${me.id}`, url: `/?chat=${me.id}` }));
  },

  async friend({ env, me, today, body }) {
    const other = await env.DB.prepare(`SELECT id, name FROM users WHERE code = ?`).bind(clean(body.code)).first();
    if (!other) throw new Oops("No one has that code. Check it and try again.", 404);
    if (other.id === me.id) throw new Oops("That's your own code. Send it to a friend instead.");
    await env.DB.prepare(`INSERT OR IGNORE INTO friends (a, b, since) VALUES (?1, ?2, ?3), (?2, ?1, ?3)`).bind(me.id, other.id, today).run();
    return { name: other.name };
  },

  async "friend/remove"({ env, me, body }) {
    await env.DB.prepare(`DELETE FROM friends WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)`).bind(me.id, Number(body.id) || 0).run();
  },

  async settings({ env, me, body }) {
    const at = /^([01]\d|2[0-3]):[0-5]\d$/.test(body.remindAt) ? body.remindAt : me.remind_at;
    const flag = (key, column) => (key in body ? (body[key] ? 1 : 0) : me[column]);
    await env.DB.prepare(`UPDATE users SET name = ?, remind_at = ?, last_remind = ?, n_friend = ?, n_remind = ?, n_streak = ?,
      n_message = ?, n_brag = ?, n_break = ?, n_week = ?, n_dare = ?, n_invite = ? WHERE id = ?`)
      .bind("name" in body ? text(body.name, 24, "your name") : me.name, at, at === me.remind_at ? me.last_remind : "",
        flag("nFriend", "n_friend"), flag("nRemind", "n_remind"), flag("nStreak", "n_streak"), flag("nMessage", "n_message"),
        flag("nBrag", "n_brag"), flag("nBreak", "n_break"), flag("nWeek", "n_week"), flag("nDare", "n_dare"), flag("nInvite", "n_invite"), me.id).run();
  },

  async push({ env, me, body }) {
    let ok = pushAllowed(body.endpoint, env);
    try { ok = ok && unb64(body.p256dh).length === 65 && unb64(body.auth).length === 16; } catch { ok = false; }
    if (!ok) throw new Oops("This browser's notifications aren't supported. Open the app in Chrome.");
    await env.DB.prepare(`INSERT OR REPLACE INTO subs VALUES (?, ?, ?, ?)`).bind(body.endpoint, me.id, body.p256dh, body.auth).run();
  },

  async "push/off"({ env, me, body }) {
    await env.DB.prepare(`DELETE FROM subs WHERE endpoint = ? AND user = ?`).bind(String(body.endpoint), me.id).run();
  },

  async "push/test"({ env, me }) {
    const { results } = await env.DB.prepare(`SELECT * FROM subs WHERE user = ? LIMIT 10`).bind(me.id).all();
    const sent = await deliver(env, results, { title: "Notifications work", body: "You'll hear from your friends here.", tag: "test" });
    if (!sent) throw new Oops("The test couldn't be sent. Turn notifications off and on again.", 502);
  },

  // Changes the password. Every other phone is logged out.
  async account({ env, me, body }) {
    const { salt, pass } = await lock(body.key), token = randomCode(20);
    await env.DB.batch([
      env.DB.prepare(`UPDATE users SET pass = ?, salt = ? WHERE id = ?`).bind(pass, salt, me.id),
      env.DB.prepare(`DELETE FROM sessions WHERE user = ?`).bind(me.id),
      env.DB.prepare(`DELETE FROM subs WHERE user = ?`).bind(me.id),
      env.DB.prepare(`INSERT INTO sessions VALUES (?, ?, ?)`).bind(await hash(token), me.id, Date.now()),
    ]);
    return { token };
  },

  async logout({ env, me, session }) {
    await env.DB.prepare(`DELETE FROM sessions WHERE token = ? AND user = ?`).bind(session, me.id).run();
  },

  async delete({ env, me }) {
    // Challenges are blanked instead of deleted, so friends keep the history they earned in them.
    await env.DB.batch([
      `DELETE FROM subs WHERE user = ?1`, `DELETE FROM sessions WHERE user = ?1`, `DELETE FROM friends WHERE a = ?1 OR b = ?1`, `DELETE FROM progress WHERE user = ?1`,
      `DELETE FROM photos WHERE user = ?1`, `DELETE FROM perks WHERE user = ?1 OR who = ?1`, `DELETE FROM ledger WHERE user = ?1`,
      `DELETE FROM messages WHERE a = ?1 OR b = ?1`, `DELETE FROM joins WHERE user = ?1`,
      `UPDATE challenges SET members = replace(members, ',' || CAST(?1 AS INTEGER) || ',', ','), asked = replace(asked, ',' || CAST(?1 AS INTEGER) || ',', ',') WHERE (members || asked) LIKE '%,' || CAST(?1 AS INTEGER) || ',%'`,
      `UPDATE weeks SET winner = CASE WHEN winner = ?1 THEN 0 ELSE winner END, loser = CASE WHEN loser = ?1 THEN 0 ELSE loser END WHERE ?1 IN (winner, loser)`,
      `UPDATE challenges SET owner = 0, removed = 1, title = 'Old challenge', stake = '', members = ',,', asked = '' WHERE owner = ?1`,
      `DELETE FROM users WHERE id = ?1`,
    ].map((q) => env.DB.prepare(q).bind(me.id)));
  },
};

// ---- Logging in ----
// The phone turns the password into a key with 600,000 rounds of PBKDF2 (see app.js), because the free plan gives
// the server too little computing time to do that. The server then salts and hashes that key, and never sees the password.
function username(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_.]{3,20}$/.test(s)) throw new Oops("Usernames are 3 to 20 letters, numbers, dots or underscores.");
  return s;
}
async function lock(key, salt = randomCode(20)) {
  if (typeof key !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(key)) throw new Oops("Close RepQuest and open it again to get the new version.");
  return { salt, pass: await hash(`${salt}:${key}`) };
}
const taken = (e) => (/UNIQUE/i.test(e.message) ? new Oops("That username is taken. Try another one.") : e);
function same(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function join(env, body) {
  const { salt, pass } = await lock(body.key), login = username(body.login), name = text(body.name, 24, "your name"), token = randomCode(20), code = randomCode(8);
  try {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO users (token, code, name, tz, login, pass, salt) VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .bind(await hash(randomCode(40)), code, name, zone(body.tz), login, pass, salt),
      env.DB.prepare(`INSERT INTO sessions SELECT ?, id, ? FROM users WHERE code = ?`).bind(await hash(token), Date.now(), code),
    ]);
  } catch (e) { throw taken(e); }
  return { token };
}
async function login(env, body, request) {
  const name = username(body.login), since = Date.now() - 15 * 60000;
  const keys = [`u:${name}`, `ip:${await hash(request.headers.get("CF-Connecting-IP") || "")}`];
  const { results: tries } = await env.DB.prepare(`SELECT k, COUNT(*) n FROM attempts WHERE k IN (?, ?) AND at > ? GROUP BY k`).bind(...keys, since).all();
  if (tries.some((t) => t.n >= 15)) throw new Oops("Too many tries. Wait 15 minutes and try again.", 429);
  const user = await env.DB.prepare(`SELECT id, pass, salt FROM users WHERE login = ?`).bind(name).first();
  const { pass } = await lock(body.key, user?.salt ?? "nobody");
  if (!user || !same(pass, user.pass)) {
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM attempts WHERE at < ?`).bind(since),
      ...keys.map((k) => env.DB.prepare(`INSERT INTO attempts VALUES (?, ?)`).bind(k, Date.now())),
    ]);
    throw new Oops("Wrong username or password.", 403);
  }
  const token = randomCode(20);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO sessions VALUES (?, ?, ?)`).bind(await hash(token), user.id, Date.now()),
    env.DB.prepare(`DELETE FROM attempts WHERE k = ?`).bind(keys[0]),
  ]);
  return { token };
}

// Phones keep the login themselves, but browsers sometimes clear that storage. This cookie is the backup.
const COOKIE = "__Host-repquest", RULES = "Path=/; Secure; HttpOnly; SameSite=Strict";
const withCookie = (res, value, seconds) => (res.headers.append("Set-Cookie", `${COOKIE}=${value}; Max-Age=${seconds}; ${RULES}`), res);
const remember = (result, token = result.token) => withCookie(json(result), token, 400 * 86400); // the longest browsers allow
const forget = (res) => withCookie(res, "", 0);
// Only trusted when the request comes from the app itself, never from another website.
function kept(request) {
  if (request.headers.get("Origin") !== new URL(request.url).origin) return "";
  return clean((request.headers.get("Cookie") || "").match(/(?:^|;\s*)__Host-repquest=([^;]*)/)?.[1] ?? "");
}

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith("/api/")) return new Response("Not found", { status: 404 });
    try {
      if (request.method !== "POST") throw new Oops("Not found", 404);
      await setup(env);
      const name = path.slice(5);
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== "object") throw new Oops("Something was missing from that request.");
      if (name === "join") return remember(await join(env, body));
      if (name === "login") return remember(await login(env, body, request));
      const sent = clean((request.headers.get("Authorization") || "").replace("Bearer ", "")), token = sent || kept(request);
      const session = token && (await hash(token));
      const me = token && (await env.DB.prepare(`SELECT * FROM users WHERE id = (SELECT user FROM sessions WHERE token = ?)`).bind(session).first());
      if (!me) throw new Oops("You're not logged in.", 401);
      if (!Object.hasOwn(actions, name)) throw new Oops("Not found", 404);
      const tz = request.headers.get("X-Timezone");
      if (tz && tz !== me.tz && zone(tz) === tz) {
        me.tz = tz;
        await env.DB.prepare(`UPDATE users SET tz = ? WHERE id = ?`).bind(tz, me.id).run();
      }
      const today = localNow(me.tz).day;
      const result = (await actions[name]({ env, me, body, today, session, later: (p) => ctx.waitUntil(p) })) ?? { ok: true };
      if (name === "logout" || name === "delete") return forget(json(result));
      if (name === "account") return remember(result);
      // Opening the app renews the cookie. If the phone lost its own copy of the login, it gets it back.
      if (name === "state") return remember(sent ? result : { ...result, token }, token);
      return json(result);
    } catch (e) {
      if (e instanceof Oops) return e.status === 401 && path !== "/api/login" ? forget(json({ error: e.message }, 401)) : json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Something went wrong on the server. Try again in a minute." }, 500);
    }
  },

  async scheduled(event, env) {
    await setup(env);
    const now = new Date(event.scheduledTime);
    // The free plan allows 50 database calls and 50 pushes per run. What doesn't fit waits for the next run.
    let budget = 38;
    const spend = (n) => budget >= n && ((budget -= n), true);
    await settleWeeks(env, now, spend);
    await checkStreaks(env, now, spend);
    await remind(env, now, spend);
  },
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
async function calm(env, me) {
  const n = await env.DB.prepare(`SELECT COUNT(*) n FROM messages WHERE a = ? AND at > ? AND id > (SELECT COALESCE(MAX(id), 0) - 500 FROM messages)`).bind(me.id, Date.now() - 60000).first("n");
  if (n >= 20) throw new Oops("Slow down a little. Try again in a minute.", 429);
}
// The friends to ask: the chosen ones, or everyone if nothing was chosen.
async function pickFriends(env, me, chosen) {
  const { results } = await env.DB.prepare(`SELECT b FROM friends WHERE a = ?`).bind(me.id).all(), all = results.map((r) => r.b);
  if (!Array.isArray(chosen)) return all;
  const want = new Set(chosen.map(Number));
  return all.filter((id) => want.has(id));
}
const askFriends = (env, me, ids, title, goal) => notify(env, ids, "n_invite", { title: `${me.name} wants you in ${title}`, body: `${goal}. Are you in?`, tag: `ask-${me.id}` });
async function refundDare(env, d, today, status) {
  await env.DB.batch([
    env.DB.prepare(`UPDATE perks SET status = ? WHERE id = ? AND status = 'pending'`).bind(status, d.id),
    env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) VALUES (?, ?, 'refund', ?, ?, ?)`).bind(d.user, d.challenge, String(d.id), today, SHOP.dare.cost),
  ]);
}

// ---- Weekly head-to-head: Monday to Sunday, settled once Sunday is over for everyone in the challenge ----
async function settleWeeks(env, now, spend) {
  const week = addDays(monday(now.toISOString().slice(0, 10)), -7), sunday = addDays(week, 6);
  if (!spend(1)) return;
  const { results: open } = await env.DB.prepare(`SELECT * FROM challenges c WHERE h2h != '' AND h2h <= ?2 AND removed = 0 AND daily = 1 AND day <= ?2 AND (ends = '' OR ends >= ?1)
    AND NOT EXISTS (SELECT 1 FROM weeks w WHERE w.challenge = c.id AND w.week = ?1) ORDER BY id LIMIT 20`).bind(week, sunday).all();
  for (const c of open) {
    if (!spend(5)) return;
    const people = await circle(env, c);
    if (people.some((p) => localNow(p.tz, now).day <= sunday)) continue;
    // Someone who joined partway through the week doesn't compete until the next one.
    // In a challenge's very first week there's a day's grace to answer the invitation.
    const players = people.filter((p) => p.since <= (c.day > week ? addDays(c.day, 1) : week));
    const { results: sums } = await env.DB.prepare(`SELECT user, SUM(amount) n FROM progress WHERE challenge = ? AND day BETWEEN ? AND ? GROUP BY user`).bind(c.id, week, sunday).all();
    const ranked = players.map((p) => ({ ...p, n: Math.round((sums.find((s) => s.user === p.id)?.n ?? 0) * 100) / 100 })).sort((a, b) => b.n - a.n);
    const last = ranked.at(-1), winner = ranked.length > 1 && ranked[0].n > ranked[1].n ? ranked[0] : null;
    const loser = ranked.length > 1 && last.n < ranked.at(-2).n ? last : null;
    const shield = loser && (await env.DB.prepare(`SELECT id FROM perks WHERE user = ? AND challenge = ? AND kind = 'shield' AND status = 'on'`).bind(loser.id, c.id).first());
    const [saved] = await env.DB.batch([
      env.DB.prepare(`INSERT OR IGNORE INTO weeks (challenge, week, winner, loser, shielded) VALUES (?, ?, ?, ?, ?)`).bind(c.id, week, winner?.id ?? 0, loser?.id ?? 0, shield ? 1 : 0),
      ...(winner ? [env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) VALUES (?, ?, 'win', ?, ?, ?)`).bind(winner.id, c.id, week, sunday, EARN.win)] : []),
      ...(shield ? [env.DB.prepare(`UPDATE perks SET status = 'used' WHERE id = ?`).bind(shield.id)] : []),
    ]);
    if (!saved.meta.changes || !ranked.some((p) => p.n > 0)) continue;
    const tag = `week-${c.id}`, score = ranked.slice(0, 3).map((p) => `${p.name} ${p.n}`).join(", ");
    const rest = ranked.filter((p) => p !== winner && p !== loser);
    if (winner) await notify(env, [winner.id], "n_week", { title: `You won the week in ${c.title} 🏆`, body: `${score}. You earned ${EARN.win} tokens.`, tag });
    if (loser) await notify(env, [loser.id], "n_week", shield ? { title: "Your shame shield held 🛡️", body: `You lost ${c.title}, but nobody has to know. ${score}.`, tag }
      : { title: "You're wearing the shame badge 🤡", body: `Last place in ${c.title}. ${score}. Win it back this week.`, tag });
    if (rest.length) await notify(env, rest.map((p) => p.id), "n_week", { title: winner ? `${winner.name} won the week` : `${c.title}: it's a tie`, body: score, tag });
  }
}

// ---- Just after midnight: did anyone's flame go out yesterday? ----
async function checkStreaks(env, now, spend) {
  if (!spend(1)) return;
  const utc = now.toISOString().slice(0, 10);
  const { results: users } = await env.DB.prepare(`SELECT id, name, tz, last_check FROM users WHERE id IN (SELECT user FROM progress WHERE day >= ? AND done = 1)`).bind(addDays(utc, -10)).all();
  for (const u of users) {
    const today = localNow(u.tz, now).day, yesterday = addDays(today, -1);
    if (u.last_check >= today) continue;
    if (!spend(4)) return;
    const { open } = await load(env, u, yesterday);
    await env.DB.prepare(`UPDATE users SET last_check = ? WHERE id = ?`).bind(today, u.id).run();
    const broken = open.filter((c) => c.daily && !c.rest && !c.saved.has(yesterday) && !c.done.has(yesterday))
      .map((c) => ({ c, n: challengeRun(c, c.done, c.saved, addDays(yesterday, -1)).n })).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n);
    if (!broken.length || !spend(3)) continue;
    const { c, n } = broken[0], more = broken.length > 1 ? ` ${plural(broken.length - 1, "other streak")} went out too.` : "";
    const { results: known } = await env.DB.prepare(`SELECT b FROM friends WHERE a = ?`).bind(u.id).all();
    const near = new Set(known.map((k) => k.b));
    // Friends hear about it only if they're in that challenge.
    const friends = c.owner === u.id ? [...near].filter((id) => invited(c, id)) : (await circle(env, c)).filter((p) => near.has(p.id)).map((p) => p.id);
    await notify(env, [u.id], "n_streak", { title: `Your ${n}-day flame went out`, body: `You missed ${c.title} yesterday.${more} A streak rescue can bring it back today.`, tag: `break-${c.id}` });
    await notify(env, friends, "n_break", { title: `${u.name}'s ${n}-day streak just died 💀`, body: `They missed ${c.title}. Send your condolences.`, tag: `break-${u.id}` });
  }
}

// Someone's challenges on a day, with everything needed to work out their streaks. Uses 3 database calls.
async function load(env, u, day) {
  const [rows, runs, saves] = (await env.DB.batch([
    env.DB.prepare(`SELECT * FROM challenges WHERE ${VISIBLE}`).bind(u.id, day),
    env.DB.prepare(`SELECT challenge, group_concat(day) days FROM progress WHERE user = ? AND done = 1 AND day >= ? GROUP BY challenge`).bind(u.id, addDays(day, -400)),
    env.DB.prepare(`SELECT challenge, day FROM perks WHERE user = ? AND kind IN ('skip', 'rescue')`).bind(u.id),
  ])).map((r) => r.results);
  const every = new Set(runs.flatMap((r) => r.days.split(",")));
  return { every, open: rows.map((c) => ({ ...c, rest: isRest(c, day), done: daySet(runs.find((r) => r.challenge === c.id)?.days),
    saved: new Set(saves.filter((s) => s.challenge === c.id).map((s) => s.day)) })) };
}

async function remind(env, now, spend) {
  if (!spend(1)) return;
  const { results: users } = await env.DB.prepare(`SELECT * FROM users WHERE id IN (SELECT user FROM subs) AND (n_remind = 1 OR n_streak = 1)`).all();
  // Due means the time passed less than an hour ago and it hasn't been sent today.
  for (const u of users) {
    const { day, time } = localNow(u.tz, now);
    const passed = (at) => { const m = minutes(time) - minutes(at); return m >= 0 && m < 60; };
    const nudge = !!u.n_remind && u.last_remind !== day && passed(u.remind_at);
    const warn = !!u.n_streak && u.last_streak !== day && passed(STREAK_WARNING_AT);
    if (!nudge && !warn) continue;
    if (!spend(6)) return;
    const { open, every } = await load(env, u, day);
    await env.DB.prepare(`UPDATE users SET last_remind = CASE WHEN ?2 THEN ?4 ELSE last_remind END, last_streak = CASE WHEN ?3 THEN ?4 ELSE last_streak END WHERE id = ?1`)
      .bind(u.id, nudge ? 1 : 0, warn ? 1 : 0, day).run();
    // Nobody gets nagged on a rest day or a skipped day.
    const left = open.filter((c) => !c.rest && !c.saved.has(day) && !c.done.has(day));
    const risk = left.filter((c) => c.daily).map((c) => ({ c, n: challengeRun(c, c.done, c.saved, day).n })).sort((a, b) => b.n - a.n)[0];
    const overall = every.has(day) || open.some((c) => c.rest || c.saved.has(day)) ? 0 : run(every, day).n;
    let message;
    if (warn && risk?.n > 0) message = { title: `Your ${risk.n}-day streak ends tonight`, body: `Finish ${risk.c.title} to keep the flame alive.`, tag: "streak" };
    else if (warn && overall > 0) message = { title: `Your ${overall}-day streak ends tonight`, body: left.length ? `Finish ${left[0].title} to keep it.` : "Add a challenge and finish it to keep it.", tag: "streak" };
    else if (nudge && left.length) message = { title: `${plural(left.length, "challenge")} left today`, body: left.map((c) => c.title).slice(0, 4).join(", "), tag: "remind" };
    else if (nudge && !open.length) message = { title: "No challenge yet today", body: "Set one for you and your friends.", tag: "remind" };
    if (!message) continue;
    const { results: subs } = await env.DB.prepare(`SELECT * FROM subs WHERE user = ? LIMIT 3`).bind(u.id).all();
    await deliver(env, subs, message);
  }
}
