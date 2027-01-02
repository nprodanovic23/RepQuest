import { b64, unb64, makeKeys, sendPush } from "./push.js";
import {
  cleanUnit, COLORS, ICONS, iconName, EARN, SHOP, SABOTAGE, FLAMES, SECRET, EXERCISES, poolOf, ACHIEVEMENTS, XP, BANNERS, FRAMES, HUES, lookOf, flamePrice, permsOf, cleanPerms, can, slotsOf, goodChar, gearOf, lockedGear, changesFrom, addDays, daysBetween, monday, isActive, inUnits, breakClash, isRest, goalOn, cleanMix, unitFor, unitOn, surprise,
  adjust, payable, owed, expired, effortOn, boost, level, tokenRules, playRules, cleanTokens, cleanPlay, priceOf, payFor, cleanBonus, bonusOn, bonusRules, cleanBonusWhen, NONE, breakRules, sidesOf, teamScores, charOf, charText, cleanBreaks, allPauses, forUser, nextPause, breaksLeft, pauseOn, isEvent, mostOn, maySkip, eventOf, leastShare, sharedXp, perfectMonths, perfectYear, MEDAL, YEAR_FLAME, run, challengeRun, bestRun,
} from "../public/rules.js";
import { rude } from "./words.js";

const SCHEMA = "17"; // raise this when TABLES or COLUMNS change
const BEFORE15 = `(SELECT CAST(v AS INTEGER) FROM config WHERE k = 'schema') < 15`;
const CHEAPER = [['"pixel":20', '"pixel":5'], ['"ice":40', '"ice":8'], ['"bolt":60', '"bolt":12'], ['"ghost":60', '"ghost":12'], ['"skull":90', '"skull":18'], ['"dragon":150', '"dragon":25']].flatMap(([was, now]) => [",", "}"].map((end) => [was + end, now + end]))
  .concat([['"light":5,"skip":12,"rescue":20,"guard":4,"shield":8,"heavy":6,"fog":4,"duck":3', '"light":5,"skip":12,"rescue":15,"guard":3,"heavy":5,"fog":3,"duck":2']]);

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
  // kind: light, skip, rescue, guard, flame (color in data), paid (a missed day made up later, with the day it was paid in data),
  // bonus (the extra exercise done that day), or something done to someone else (who): heavy (percent in data), fog, duck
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
  // Experience points. The key stops the same thing counting twice: one login and one quest per day, each achievement once.
  `CREATE TABLE IF NOT EXISTS xp (user INTEGER NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, day TEXT NOT NULL, amount INTEGER NOT NULL, PRIMARY KEY (user, kind, ref))`,
  `CREATE TABLE IF NOT EXISTS requests (a INTEGER NOT NULL, b INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (a, b))`,
  `CREATE INDEX IF NOT EXISTS requests_b ON requests (b)`,
  // Suggested changes to a challenge. yes lists who agreed, like ",2,5,".
  `CREATE TABLE IF NOT EXISTS edits (id INTEGER PRIMARY KEY AUTOINCREMENT, challenge INTEGER NOT NULL, by INTEGER NOT NULL, data TEXT NOT NULL,
     reset INTEGER NOT NULL DEFAULT 0, yes TEXT NOT NULL, at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open')`,
  `CREATE INDEX IF NOT EXISTS edits_challenge ON edits (challenge, status)`,
  // Notification settings for one challenge. remind is '' (with the rest), 'off' or its own time.
  `CREATE TABLE IF NOT EXISTS prefs (user INTEGER NOT NULL, challenge INTEGER NOT NULL, friend INTEGER NOT NULL DEFAULT 1, play INTEGER NOT NULL DEFAULT 1,
     week INTEGER NOT NULL DEFAULT 1, streak INTEGER NOT NULL DEFAULT 1, remind TEXT NOT NULL DEFAULT '', last_remind TEXT NOT NULL DEFAULT '', PRIMARY KEY (user, challenge))`,
  `CREATE INDEX IF NOT EXISTS joins_user ON joins (user)`,
  // A bet on who does the most that day. Whoever joins (a row in bet_in with yes = 1) puts in the stake. status: open, then done (won lists the winners) or void.
  `CREATE TABLE IF NOT EXISTS bets (id INTEGER PRIMARY KEY AUTOINCREMENT, challenge INTEGER NOT NULL, user INTEGER NOT NULL, day TEXT NOT NULL, stake INTEGER NOT NULL,
     until INTEGER NOT NULL, asked TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', won TEXT NOT NULL DEFAULT '')`,
  `CREATE INDEX IF NOT EXISTS bets_challenge ON bets (challenge, day)`,
  `CREATE INDEX IF NOT EXISTS bets_open ON bets (day) WHERE status = 'open'`,
  `CREATE TABLE IF NOT EXISTS bet_in (bet INTEGER NOT NULL, user INTEGER NOT NULL, yes INTEGER NOT NULL, PRIMARY KEY (bet, user))`,
  // People who opened a challenge's link and are waiting to be let in.
  `CREATE TABLE IF NOT EXISTS waits (challenge INTEGER NOT NULL, user INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (challenge, user))`,
  // a doesn't want anything to do with b. Only a knows.
  `CREATE TABLE IF NOT EXISTS blocks (a INTEGER NOT NULL, b INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (a, b))`,
  `CREATE INDEX IF NOT EXISTS blocks_b ON blocks (b)`,
  // Every no, so nobody is asked the same thing again and again. k: f:who asked:who said no (friends), i:challenge:who (invitations), j:challenge:who (asking to join). n counts them.
  `CREATE TABLE IF NOT EXISTS noes (k TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL)`,
  // What friends have been up to. who: only for this person, 0 for everyone who may see it. ref keeps the same thing from showing up twice.
  `CREATE TABLE IF NOT EXISTS news (id INTEGER PRIMARY KEY AUTOINCREMENT, user INTEGER NOT NULL, challenge INTEGER NOT NULL DEFAULT 0, who INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL, ref TEXT NOT NULL,
     data TEXT NOT NULL DEFAULT '{}', at INTEGER NOT NULL, UNIQUE (user, kind, ref))`,
  `CREATE INDEX IF NOT EXISTS news_who ON news (who) WHERE who != 0`,
  `CREATE TABLE IF NOT EXISTS claps (news INTEGER NOT NULL, user INTEGER NOT NULL, x TEXT NOT NULL, PRIMARY KEY (news, user))`,
  // The chat of a challenge. box holds one locked copy for each of the sender's friends in it, by id, so nobody else can read it and the server can't either.
  `CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY AUTOINCREMENT, challenge INTEGER NOT NULL, user INTEGER NOT NULL, at INTEGER NOT NULL, box TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS room_challenge ON room (challenge, id)`,
];
// Added to tables that already exist. Nothing is ever renamed or dropped, so older data stays as it was.
const COLUMNS = {
  users: { bio: "TEXT NOT NULL DEFAULT ''", avatar: "TEXT NOT NULL DEFAULT ''", last_check: "TEXT NOT NULL DEFAULT ''",
    n_message: "INTEGER NOT NULL DEFAULT 1", n_brag: "INTEGER NOT NULL DEFAULT 1", n_break: "INTEGER NOT NULL DEFAULT 1",
    n_week: "INTEGER NOT NULL DEFAULT 1", n_dare: "INTEGER NOT NULL DEFAULT 1", n_invite: "INTEGER NOT NULL DEFAULT 1",
    pins: "TEXT NOT NULL DEFAULT ''", sorting: "TEXT NOT NULL DEFAULT ''", // challenge ids, like "4,1,7"
    login: "TEXT NOT NULL DEFAULT ''", pass: "TEXT NOT NULL DEFAULT ''", salt: "TEXT NOT NULL DEFAULT ''",
    nick: "TEXT NOT NULL DEFAULT ''", nick_key: "TEXT NOT NULL DEFAULT ''", // shown everywhere, and only one person can have it
    pub: "TEXT NOT NULL DEFAULT ''", vault: "TEXT NOT NULL DEFAULT ''", // chat keys. The private one is locked with the password before it gets here
    banner: "TEXT NOT NULL DEFAULT ''", frame: "TEXT NOT NULL DEFAULT ''", invited_by: "INTEGER NOT NULL DEFAULT 0",
    streak: "INTEGER NOT NULL DEFAULT 0", last_login: "TEXT NOT NULL DEFAULT ''", streak_at: "TEXT NOT NULL DEFAULT '23:00'", snooze: "INTEGER NOT NULL DEFAULT 0",
    chars: "TEXT NOT NULL DEFAULT ''", slot: "INTEGER NOT NULL DEFAULT 0", // three characters, and which one is shown. See slotsOf in rules.js
    units: "TEXT NOT NULL DEFAULT 'metric'", clock: "INTEGER NOT NULL DEFAULT 24", toured: "INTEGER NOT NULL DEFAULT 1",
    findable: "INTEGER NOT NULL DEFAULT 1", news: "INTEGER NOT NULL DEFAULT 0", lv: "INTEGER NOT NULL DEFAULT 0", // can people ask by nickname, the last activity they've seen, and the level friends know about
    cal: "TEXT NOT NULL DEFAULT ''" }, // the calendar: everything, off, or the challenges left out of it, like ",4,5,". toured: 0 until a new person has seen or skipped the tour
  friends: { since: "TEXT NOT NULL DEFAULT ''", seen: "INTEGER NOT NULL DEFAULT 0", mute: "INTEGER NOT NULL DEFAULT 0" },
  prefs: { room: "INTEGER NOT NULL DEFAULT 0", chat: "INTEGER NOT NULL DEFAULT 1" }, // the last message of the challenge's chat this person has read, and whether new ones send a notification
  weeks: { team: "TEXT NOT NULL DEFAULT ''" }, // everyone on the team that won, like ",2,5,"
  challenges: { teams: "TEXT NOT NULL DEFAULT ''", // two teams, see sidesOf in rules.js. Empty is off
    shared: "INTEGER NOT NULL DEFAULT 0", won: "TEXT NOT NULL DEFAULT ''", // a shared goal: everyone fills one big number together until the last day. won: the day they got there
    step: "REAL NOT NULL DEFAULT 0", cap: "REAL NOT NULL DEFAULT 0", step_every: "INTEGER NOT NULL DEFAULT 1", week_mix: "TEXT NOT NULL DEFAULT ''", rest_every: "INTEGER NOT NULL DEFAULT 0",
    rest_days: "TEXT NOT NULL DEFAULT ''", ends: "TEXT NOT NULL DEFAULT ''", h2h: "TEXT NOT NULL DEFAULT ''", // the day head-to-head was switched on
    icon: "TEXT NOT NULL DEFAULT ''", color: "TEXT NOT NULL DEFAULT ''", stake: "TEXT NOT NULL DEFAULT ''",
    // Who is in, and who has been asked, as lists like ",2,5,".
    members: "TEXT NOT NULL DEFAULT ''", asked: "TEXT NOT NULL DEFAULT ''", admins: "TEXT NOT NULL DEFAULT ''", blocked: "TEXT NOT NULL DEFAULT ''",
    perms: "TEXT NOT NULL DEFAULT ''", // who can do what, see permsOf in rules.js
    link: "TEXT NOT NULL DEFAULT ''", link_mode: "TEXT NOT NULL DEFAULT ''", // '' is off, ask needs a yes, open lets everyone in
    link_ends: "INTEGER NOT NULL DEFAULT 0", link_max: "INTEGER NOT NULL DEFAULT 0", // 0: no end, no limit
    tokens: "TEXT NOT NULL DEFAULT ''", play: "TEXT NOT NULL DEFAULT ''", // settings, see cleanTokens and cleanPlay in rules.js. Empty means the normal ones
    stack_days: "INTEGER NOT NULL DEFAULT 0", stack_rate: "REAL NOT NULL DEFAULT 0", stack_from: "TEXT NOT NULL DEFAULT ''",
    random: "INTEGER NOT NULL DEFAULT 0", pool: "TEXT NOT NULL DEFAULT ''", // a surprise exercise every day: how hard, and which ones
    customs: "TEXT NOT NULL DEFAULT ''", bonus_when: "TEXT NOT NULL DEFAULT ''", // people's own surprise exercises, and how often the bonus comes. See cleanBonus and bonusRules in rules.js
    extra: "INTEGER NOT NULL DEFAULT 0", bonus: "TEXT NOT NULL DEFAULT ''", // a bonus exercise every day on top of the normal goal: how hard, or people's own list
    breaks: "TEXT NOT NULL DEFAULT ''", pauses: "TEXT NOT NULL DEFAULT ''", // the rules for breaks, and the breaks so far. See breakRules and allPauses in rules.js
    ended: "TEXT NOT NULL DEFAULT ''", goal_from: "TEXT NOT NULL DEFAULT ''", past: "TEXT NOT NULL DEFAULT ''" }, // the day the current rules began, and the rules before that
  edits: { nope: "TEXT NOT NULL DEFAULT ''", kind: "TEXT NOT NULL DEFAULT ''" }, // who said no. kind is break when someone asks for one for everybody, and own when it's just for them
  progress: { goal: "REAL NOT NULL DEFAULT 0", done_at: "INTEGER NOT NULL DEFAULT 0", unit: "TEXT NOT NULL DEFAULT ''", kept: "INTEGER NOT NULL DEFAULT 0", late: "INTEGER NOT NULL DEFAULT 0" }, // late: logged without internet and sent on a later day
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
    await env.DB.batch([`CREATE UNIQUE INDEX IF NOT EXISTS users_login ON users (login) WHERE login != ''`, `CREATE UNIQUE INDEX IF NOT EXISTS challenges_link ON challenges (link) WHERE link != ''`,
      `CREATE INDEX IF NOT EXISTS challenges_asked ON challenges (id) WHERE asked != ''`].map((q) => env.DB.prepare(q)));
    await env.DB.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS users_nick ON users (nick_key) WHERE nick_key != ''`).run();
    await env.DB.batch([
      // Version 15: cheaper flames and power-ups, for every challenge that still had the old prices. Nobody wears a dunce cap any more, so unused shields are paid back.
      env.DB.prepare(`UPDATE challenges SET tokens = ${CHEAPER.reduce((sql, [was, now]) => `replace(${sql}, '${was}', '${now}')`, "tokens")} WHERE tokens != '' AND ${BEFORE15}`),
      env.DB.prepare(`DELETE FROM ledger WHERE kind = 'buy' AND ref IN (SELECT ref FROM perks WHERE kind = 'shield' AND status = 'on') AND ${BEFORE15}`),
      env.DB.prepare(`DELETE FROM perks WHERE kind = 'shield' AND status = 'on' AND ${BEFORE15}`),
      env.DB.prepare(`INSERT OR REPLACE INTO config VALUES ('schema', ?)`).bind(SCHEMA),
    ]);
  }
  const read = () => env.DB.prepare(`SELECT v FROM config WHERE k = 'push'`).first("v");
  let saved = await read();
  if (!saved) {
    await env.DB.prepare(`INSERT OR IGNORE INTO config VALUES ('push', ?)`).bind(JSON.stringify(await makeKeys())).run();
    saved = await read();
  }
  await hostEvent(env);
  keys = JSON.parse(saved);
}
// Makes this year's global event if it isn't there yet, and in December the next one, so it's ready when the new year starts somewhere.
async function hostEvent(env, now = new Date()) {
  const year = now.getUTCFullYear();
  await env.DB.batch((now.getUTCMonth() === 11 ? [year, year + 1] : [year]).map((y) => { const e = eventOf(y), k = Object.keys(e); return env.DB.prepare(`INSERT INTO challenges (${k.join(", ")}) SELECT ${k.map(() => "?").join(", ")} WHERE NOT EXISTS (SELECT 1 FROM challenges WHERE owner = 0 AND removed = 0 AND day = ?)`).bind(...Object.values(e), e.day); }));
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
// Secret codes. The code itself isn't here, only its fingerprint, so reading this file doesn't give it away. people is how many accounts can use it.
// A new one: node -e "console.log(require('crypto').createHash('sha256').update('MYNEWCODE').digest('base64url'))" with the code in capitals, without dashes or spaces.
const CODES = { "IQdPuunLCM6OFjrOeCIgJSHRUG3w2G2t9jIMuvGaiuU": { flame: "eclipse", people: 1 } };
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
// Challenges person ?1 takes part in: their own, and those they joined. (Everyone in members also has a row in joins, which is quick to search.)
// The global event (owner 0) has no list of members, because any number of people can be in it. Only joins knows who is.
const MINE = `(owner = ?1 OR (id IN (SELECT challenge FROM joins WHERE user = ?1) AND (owner = 0 OR members LIKE '%,' || CAST(?1 AS INTEGER) || ',%')))`;
const PEOPLE = `(SELECT ?1 UNION SELECT b FROM friends WHERE a = ?1)`, EVENTS = `(SELECT id FROM challenges WHERE owner = 0 AND removed = 0)`;
// Rows from my challenges: everybody's in a normal one, but only mine and my friends' in the global event.
const SHARED = `(challenge IN (SELECT id FROM challenges WHERE owner != 0 AND ${MINE}) OR (challenge IN ${EVENTS} AND user IN ${PEOPLE}))`;
const VISIBLE = `removed = 0 AND ended = '' AND (day = ?2 OR (daily = 1 AND day <= ?2 AND (ends = '' OR ends >= ?2))) AND ${MINE}`;
const invited = (c, id) => c.owner === id || c.members.includes(`,${id},`);
const MOST = 50; // people in one challenge
const HEADS = `(LENGTH(members) - LENGTH(REPLACE(members, ',', '')))`; // members has one comma more than people, which makes room for the owner
const INSIDE = (who) => `c.members LIKE '%,' || CAST(${who} AS INTEGER) || ',%'`;
const HAS = (list) => `${list} LIKE '%,' || CAST(?1 AS INTEGER) || ',%'`;
const NAME = `CASE WHEN u.nick != '' THEN u.nick ELSE u.name END`;
const BALANCE = `(SELECT COALESCE(SUM(amount), 0) FROM ledger WHERE user = ?1 AND challenge = ?2)`;
const SAVED = ["skip", "rescue"], CARDS = `'skip', 'rescue', 'paid'`;
const num = (v, d = 100) => Math.round(Number(String(v ?? 0).replace(",", ".")) * d) / d;
const fine = (v) => num(v, 1e4); // amounts keep four decimals, so 10 lb is still 10 lb after a trip through kg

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

// Sends to people who have this kind of notification switched on, for the whole app and for this challenge.
// A body with amounts in it is a function that gets metric or imperial, so everyone reads it in their own units.
const PREF = { n_message: "chat", n_friend: "friend", n_dare: "play", n_brag: "play", n_week: "week", n_break: "streak", n_streak: "streak" };
// from: who caused it. Nobody hears from someone they muted or blocked, and one person can only make a phone buzz so many times an hour. Everything still waits in the app.
const BUZZES = { n_message: 40, n_invite: 8, n_dare: 10, n_brag: 8, n_friend: 20 };
async function notify(env, ids, flag, { from = 0, ...message }, challenge = 0) {
  if (!ids.length) return;
  const by = Number(from) || 0, key = `push:${flag}:${by}:`, calmly = by ? `AND NOT EXISTS (SELECT 1 FROM friends f WHERE f.a = u.id AND f.b = ${by} AND f.mute = 1) AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.a = u.id AND b.b = ${by})
    AND (SELECT COUNT(*) FROM attempts WHERE k = '${key}' || u.id AND at > ${Date.now() - 36e5}) < ${BUZZES[flag] ?? 20}` : "";
  const quiet = challenge && PREF[flag] ? `AND NOT EXISTS (SELECT 1 FROM prefs p WHERE p.user = u.id AND p.challenge = ${Number(challenge)} AND p.${PREF[flag]} = 0)` : "";
  const { results } = await env.DB.prepare(`SELECT s.*, u.units FROM subs s JOIN users u ON u.id = s.user
    WHERE u.${flag} = 1 ${quiet} ${calmly} AND u.id IN (SELECT value FROM json_each(?)) LIMIT 30`).bind(JSON.stringify(ids)).all();
  if (by && results.length) await env.DB.prepare(`INSERT INTO attempts SELECT '${key}' || CAST(value AS INTEGER), ${Date.now()} FROM json_each(?)`).bind(JSON.stringify([...new Set(results.map((r) => r.user))])).run();
  if (typeof message.body !== "function") return deliver(env, results, message);
  for (const system of ["metric", "imperial"]) await deliver(env, results.filter((s) => s.units === system), { ...message, body: message.body(system) });
}
const said = (n, unit, system) => { const [x, u] = inUnits(Math.round(n * 100) / 100, unit, system); return `${x} ${unitFor(x, u)}`; };
// How often someone may do something. Returns false once it's been enough for now.
const within = async (env, key, most, hours) => { const now = Date.now(); return !!(await env.DB.prepare(`INSERT INTO attempts SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM attempts WHERE k = ?1 AND at > ?3) < ?4`).bind(key, now, now - hours * 36e5, most).run()).meta.changes; };
async function limit(env, key, most, hours, words) { if (!(await within(env, key, most, hours))) throw new Oops(words, 429); }
// A no is remembered. The first one counts for a while, the next ones for much longer.
const sayNo = (env, k) => env.DB.prepare(`INSERT INTO noes VALUES (?1, 1, ?2) ON CONFLICT DO UPDATE SET n = n + 1, at = excluded.at`).bind(k, Date.now()).run();
const forgetNo = (env, k) => env.DB.prepare(`DELETE FROM noes WHERE k = ?`).bind(k).run();
const resting = (no, first, then) => { const days = no ? Math.ceil((no.at + (no.n > 1 ? then : first) * 864e5 - Date.now()) / 864e5) : 0; return Math.max(0, days); };
const noFor = (env, k) => env.DB.prepare(`SELECT n, at FROM noes WHERE k = ?`).bind(k).first();
const hasBlocked = async (env, a, b) => !!(await env.DB.prepare(`SELECT 1 x FROM blocks WHERE a = ? AND b = ?`).bind(a, b).first());
// Something for the activity list.
const report = (env, user, kind, ref, { challenge = 0, who = 0, ...data } = {}) => env.DB.prepare(`INSERT INTO news (user, challenge, who, kind, ref, data, at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (user, kind, ref) DO UPDATE SET data = excluded.data`).bind(user, challenge, who, kind, ref, JSON.stringify(data), Date.now());
// Words other people will see.
const decent = (words, what) => { if (rude(words)) throw new Oops(`Please pick nicer words for ${what}.`); return words; };
// Everyone taking part in a challenge.
async function circle(env, c) {
  const { results } = await env.DB.prepare(`SELECT u.id, ${NAME} name, u.tz, COALESCE(j.day, '') since FROM users u LEFT JOIN joins j ON j.user = u.id AND j.challenge = ?2
    WHERE u.id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify([c.owner, ...idList(c.members)]), c.id).all();
  return results;
}
// Puts someone in, unless it's full. Whatever was waiting for an answer is cleared.
async function addMember(env, c, id, today, most = MOST) {
  const mark = `,${id},`;
  if (invited(c, id)) return true;
  const [added] = await env.DB.batch([
    env.DB.prepare(`UPDATE challenges SET members = members || ?2 WHERE id = ?1 AND removed = 0 AND members NOT LIKE '%' || ?3 || '%' AND ${HEADS} < ?4`).bind(c.id, `${id},`, mark, Math.min(most || MOST, MOST)),
    env.DB.prepare(`INSERT OR REPLACE INTO joins SELECT id, ?2, ?3 FROM challenges WHERE id = ?1 AND members LIKE '%' || ?4 || '%'`).bind(c.id, id, today, mark),
    env.DB.prepare(`DELETE FROM waits WHERE challenge = ?1 AND user = ?2 AND EXISTS (SELECT 1 FROM joins WHERE challenge = ?1 AND user = ?2)`).bind(c.id, id),
    env.DB.prepare(`UPDATE challenges SET asked = CASE WHEN replace(asked, ?2, ',') = ',' THEN '' ELSE replace(asked, ?2, ',') END WHERE id = ?1 AND asked LIKE '%' || ?2 || '%' AND members LIKE '%' || ?2 || '%'`).bind(c.id, mark),
  ]);
  if (added.meta.changes && c.teams) await saveSides(env, c.id);
  return !!added.meta.changes;
}
// Writes down which team everyone is on, so nobody changes sides when more people join.
async function saveSides(env, id) {
  const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ?`).bind(id).first();
  if (c?.teams) await env.DB.prepare(`UPDATE challenges SET teams = ? WHERE id = ? AND teams != ''`).bind(JSON.stringify(sidesOf(c, [c.owner, ...idList(c.members)])), id).run();
}
// Takes someone out. An open suggestion may now have all the answers it needs.
async function takeOut(env, c, id, today, block = false) {
  const mark = `,${id},`;
  await env.DB.batch([
    env.DB.prepare(`UPDATE challenges SET members = replace(members, ?2, ','), admins = replace(admins, ?2, ','), blocked = CASE WHEN ?3 AND blocked NOT LIKE '%' || ?2 || '%' THEN (CASE WHEN blocked = '' THEN ',' ELSE blocked END) || ?4 ELSE blocked END WHERE id = ?1`).bind(c.id, mark, block ? 1 : 0, `${id},`),
    env.DB.prepare(`DELETE FROM joins WHERE challenge = ? AND user = ?`).bind(c.id, id),
  ]);
  const { results: open } = await env.DB.prepare(`SELECT * FROM edits WHERE ${OPEN} AND challenge = ?`).bind(c.id).all();
  await settleOpen(env, open, () => id, today);
}
// Once someone is out, what they asked for is off, and the other votes are counted again without them. gone: who left the challenge of a request.
async function settleOpen(env, open, gone, today) {
  for (const e of open) {
    if (e.by === gone(e)) await env.DB.prepare(`UPDATE edits SET status = 'gone' WHERE id = ?`).bind(e.id).run();
    else await (e.kind ? settleBreak : settleEdit)(env, e, today);
  }
}
const allowed = async (env, c, what) => (await circle(env, c)).filter((p) => can(c, p.id, what));
const isFriend = async (env, a, b) => !!(await env.DB.prepare(`SELECT 1 x FROM friends WHERE a = ? AND b = ?`).bind(a, b).first());
const idList = (s) => s.split(",").filter(Boolean).map(Number);
const daySet = (list) => new Set(list ? list.split(",") : []);

// With soon, also finds one that hasn't started yet.
async function findChallenge(env, me, today, id, soon = false) {
  const c = await env.DB.prepare(soon ? `SELECT * FROM challenges WHERE id = ?3 AND removed = 0 AND ended = '' AND (day >= ?2 OR (daily = 1 AND (ends = '' OR ends >= ?2))) AND ${MINE}`
    : `SELECT * FROM challenges WHERE id = ?3 AND ${VISIBLE}`).bind(me.id, today, Number(id) || 0).first();
  if (!c) throw new Oops("That challenge isn't running any more.", 404);
  if (isEvent(c)) { // to me, the event is my friends and me
    const { results } = await env.DB.prepare(`SELECT user FROM joins WHERE challenge = ?2 AND user IN ${PEOPLE}`).bind(me.id, c.id).all();
    c.members = `,${results.map((r) => r.user).join(",")},`;
  }
  return forUser(c, me.id);
}
// Takes the tokens and adds the perk together, or does neither.
async function buy(env, me, c, today, cost, perk) {
  const ref = crypto.randomUUID();
  const [added] = await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO perks (ref, user, challenge, kind, day, who, data, status)
      SELECT ?3, ?1, ?2, ?4, ?5, ?6, ?7, ?8 WHERE ${BALANCE} >= ?9`)
      .bind(me.id, c.id, ref, perk.kind, perk.day ?? "", perk.who ?? 0, perk.data ?? "", perk.status ?? "on", cost),
    env.DB.prepare(`INSERT INTO ledger (user, challenge, kind, ref, day, amount)
      SELECT ?1, ?2, 'buy', ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM perks WHERE ref = ?3)`).bind(me.id, c.id, ref, today, -cost || 0),
  ]);
  if (!added.meta.changes) {
    const have = await env.DB.prepare(`SELECT ${BALANCE} n`).bind(me.id, c.id).first("n");
    throw new Oops(have < cost ? `You need ${cost} tokens and have ${have}.` : "You already have that one.");
  }
}

// How someone's goal differs from the normal one that day: extra weight raises it, a lighter day lowers it.
function change(perks, id, challenge, day) {
  let pct = 0;
  for (const p of perks) if (p.challenge === challenge && p.day === day && p.status === "on") {
    if (p.who === id && p.kind === "heavy") pct += Number(p.data) || 10;
    else if (p.user === id && p.kind === "light") pct -= 25;
  }
  return pct;
}
const buys = `(SELECT COUNT(*) FROM ledger l JOIN perks p ON p.ref = l.ref WHERE l.user = ?1 AND l.challenge = ?2 AND l.kind = 'buy' AND l.day >= ?3 AND p.kind IN ('${Object.keys(SHOP).join("', '")}'))`;

// ---- XP and achievements ----
async function stats(env, id, tz) {
  const [h, m] = localNow(tz).time.split(":").map(Number), shift = ((h * 60 + m - Math.floor(Date.now() / 60000)) % 1440 + 1440) % 1440; // minutes ahead of UTC
  const event = `c.owner = 0 AND c.removed = 0 AND p.done = 1`, unit = `(CASE WHEN p.unit != '' THEN p.unit ELSE c.unit END)`, sum = (u, name) => `COALESCE(SUM(CASE WHEN ${unit} = '${u}' THEN p.amount END), 0) ${name}`;
  const [a, b, c, d, e, months] = (await env.DB.batch([
    env.DB.prepare(`SELECT COUNT(CASE WHEN p.done = 1 THEN 1 END) finishes, ${sum("reps", "reps")}, ${sum("km", "km")}, ${sum("steps", "steps")}, ${sum("min", "min")}, ${sum("sec", "sec")}, ${sum("hours", "hours")}, ${sum("m", "m")}, ${sum("miles", "miles")}, ${sum("yards", "yards")},
      COALESCE(MAX(CASE WHEN c.shared = 0 THEN p.amount / (CASE WHEN p.goal > 0 THEN p.goal ELSE c.target END) END), 0) over, COUNT(CASE WHEN p.done = 1 AND c.random > 0 THEN 1 END) surprises,
      COUNT(CASE WHEN ${event} THEN 1 END) evdays, COALESCE(MAX(CASE WHEN ${event} THEN p.goal END), 0) evtop, COALESCE(SUM(CASE WHEN ${event} THEN p.amount END), 0) evsum,
      COUNT(DISTINCT CASE WHEN p.done = 1 THEN p.challenge END) kinds, COUNT(CASE WHEN p.done = 1 AND p.done_at > 0 AND (p.done_at / 60000 + ${shift}) % 1440 BETWEEN 240 AND 479 THEN 1 END) mornings
      FROM progress p JOIN challenges c ON c.id = p.challenge WHERE p.user = ?`).bind(id),
    env.DB.prepare(`SELECT COUNT(CASE WHEN winner = ?1 OR team LIKE '%,' || CAST(?1 AS INTEGER) || ',%' THEN 1 END) wins, COUNT(CASE WHEN loser = ?1 AND shielded = 0 THEN 1 END) losses FROM weeks WHERE ?1 IN (winner, loser) OR team LIKE '%,' || CAST(?1 AS INTEGER) || ',%'`).bind(id),
    env.DB.prepare(`SELECT COUNT(CASE WHEN user = ?1 AND kind = 'rescue' THEN 1 END) rescues, COUNT(CASE WHEN user = ?1 AND kind = 'bonus' THEN 1 END) extras, COUNT(CASE WHEN user = ?1 AND kind = 'paid' THEN 1 END) paid,
      COUNT(CASE WHEN user = ?1 AND kind IN ('heavy', 'fog', 'duck', 'horn') THEN 1 END) sent, COUNT(CASE WHEN who = ?1 AND status = 'blocked' THEN 1 END) blocked FROM perks WHERE user = ?1 OR who = ?1`).bind(id),
    env.DB.prepare(`SELECT COUNT(CASE WHEN kind = 'perfect' THEN 1 END) perfect, COUNT(CASE WHEN kind = 'first' THEN 1 END) firsts, COUNT(CASE WHEN kind = 'record' THEN 1 END) records, COUNT(CASE WHEN kind = 'pot' THEN 1 END) bets FROM ledger WHERE user = ?`).bind(id),
    env.DB.prepare(`SELECT (SELECT COUNT(*) FROM friends WHERE a = ?1) friends, (SELECT COUNT(*) FROM users u JOIN friends f ON f.a = ?1 AND f.b = u.id WHERE u.invited_by = ?1) invited,
      (SELECT chars FROM users WHERE id = ?1) chars, (SELECT COUNT(*) FROM xp WHERE user = ?1 AND kind = 'shared') shared, (SELECT COUNT(*) FROM xp WHERE user = ?1 AND kind = 'medal' AND LENGTH(ref) = 7) evmonths, COALESCE((SELECT MAX(n) FROM (SELECT COUNT(*) n FROM joins j JOIN challenges c ON c.id = j.challenge WHERE c.owner = ?1 AND j.user != ?1 GROUP BY c.id)), 0) crew`).bind(id),
    // The best each calendar month has ever been, like {"10": 14}.
    env.DB.prepare(`SELECT json_group_object(m, n) list FROM (SELECT CAST(substr(ym, 6) AS INTEGER) m, MAX(n) n FROM (SELECT substr(day, 1, 7) ym, COUNT(DISTINCT day) n FROM progress WHERE user = ? AND done = 1 GROUP BY ym) GROUP BY m)`).bind(id),
  ])).map((r) => r.results[0]);
  return { ...a, km: a.km + a.m / 1000 + a.miles * 1.609 + a.yards / 1094, minutes: a.min + a.sec / 60 + a.hours * 60, ...b, ...c, ...d, ...e, surprises: a.surprises + c.extras, months: JSON.parse(months.list ?? "{}"), own: !!e.chars.replaceAll("|", "") };
}
// Hands out what has just been reached. Something reached today by a slip of the finger is taken back when it's corrected.
async function award(env, me, today, extra) {
  const [s, { results: have }] = await Promise.all([stats(env, me.id, me.tz), env.DB.prepare(`SELECT ref, day FROM xp WHERE user = ? AND kind = 'ach'`).bind(me.id).all()]);
  Object.assign(s, extra);
  const got = new Map(have.map((h) => [h.ref, h.day])), fresh = [], work = [];
  for (const [id, icon, name, , amount, test] of ACHIEVEMENTS) {
    if (test(s)) {
      if (got.has(id)) continue;
      fresh.push({ id, icon, name, xp: amount });
    } else if (got.get(id) === today && /^(reps|km|steps|hours|over|triple|first|ten|fifty|cent|thousand|ev)/.test(id)) work.push(env.DB.prepare(`DELETE FROM xp WHERE user = ? AND kind = 'ach' AND ref = ?`).bind(me.id, id));
  }
  if (fresh.length) work.push(env.DB.prepare(`INSERT OR IGNORE INTO xp SELECT ?1, 'ach', json_extract(value, '$.id'), ?2, json_extract(value, '$.xp') FROM json_each(?3)`).bind(me.id, today, JSON.stringify(fresh.map(({ id, xp }) => ({ id, xp }))))); // all in one, because a request can only ask the database 50 times
  if (work.length) await env.DB.batch(work);
  return fresh;
}

// ---- Reading the settings of a new or changed challenge ----
// old: the challenge as it is. Words that were already there stay, whatever they are.
function look(body, old = {}) {
  const how = { title: text(body.title, 40, "a name for the challenge"), icon: ICONS.includes(body.icon) ? body.icon : "", color: COLORS.includes(body.color) ? body.color : "", stake: String(body.stake ?? "").trim().slice(0, 60) };
  if (how.title !== old.title) decent(how.title, "the name of the challenge");
  if (how.stake !== old.stake) decent(how.stake, "what's at stake");
  return how;
}
// A shared goal: one number for everyone together, and a last day. It has no tokens, bets or days off.
function readShared(body) {
  const length = Math.round(num(body.length)), target = fine(body.target);
  if (!(length >= 2 && length <= 366)) throw new Oops("A shared goal needs a last day, 2 to 366 days from the start.");
  if (!(target > 0 && target <= 1e7)) throw new Oops("Set a goal between 0 and 10,000,000.");
  const { rules } = readRules({ target: 1, unit: body.unit, length, tokens: { on: 0 }, play: { bets: 0, sab: 0 }, breaks: { on: 0 } });
  return { length, rules: { ...rules, target } };
}
function readRules(body, running = false, old = {}) {
  const length = Math.round(num(body.length)), daily = running || length !== 1;
  if (!(length >= 0 && length <= 1000)) throw new Oops("A challenge can last 1 to 1,000 days.");
  const random = body.random ? ([1, 2, 3].includes(Number(body.level)) ? Number(body.level) : 2) : 0;
  const pool = random && Array.isArray(body.pool) ? Object.keys(EXERCISES).filter((k) => body.pool.includes(k)) : [];
  const before = new Set([...(old.customs ? JSON.parse(old.customs) : []), ...(old.bonus ? JSON.parse(old.bonus) : [])].map(([name]) => name));
  const listed = (list) => { const out = cleanBonus(list); for (const [name, , unit] of JSON.parse(out || "[]")) if (!before.has(name)) { decent(name, "your exercises"); decent(unit, "the unit"); } if (Array.isArray(list) && JSON.parse(out || "[]").length < Math.min(list.length, 14)) throw new Oops("Every exercise of your own needs a name, an amount and a unit."); return out; };
  const customs = random ? listed(body.customs) : "";
  if (random && Array.isArray(body.pool) && !pool.length && !customs) throw new Oops("Pick at least one exercise.");
  const target = random ? 1 : fine(body.target);
  if (!(target > 0 && target <= 100000)) throw new Oops("Set a goal between 0 and 100,000.");
  const unit = random ? "reps" : cleanUnit(body.unit);
  if (!unit) throw new Oops("Units can have up to 12 letters and numbers.");
  if (unit !== old.unit) decent(unit, "the unit");
  const step = daily && !random ? fine(body.step) : 0, cap = step ? fine(body.cap) : 0;
  if (!(step >= 0 && step <= 10000)) throw new Oops("The daily increase should be between 0 and 10,000.");
  if (cap && !(cap >= target && cap <= 100000)) throw new Oops("The highest goal can't be lower than the starting goal.");
  const pace = step ? Math.round(num(body.stepEvery ?? 1)) : 1, mix = daily && !random ? cleanMix(body.mix) : ""; // the goal goes up after this many workout days, and light and hard weekdays
  if (!(pace >= 1 && pace <= 30)) throw new Oops("The goal can go up every 1 to 30 workout days.");
  const every = daily && body.rest === "every" ? Math.round(num(body.restEvery)) : 0;
  if (daily && body.rest === "every" && !(every >= 1 && every <= 30)) throw new Oops("Rest after 1 to 30 workout days.");
  const days = daily && body.rest === "days" ? [...new Set(String(body.restDays ?? "").replace(/[^0-6]/g, ""))].sort().join("") : "";
  if (days.length > 6) throw new Oops("Leave at least one workout day in the week.");
  const stack = daily && !random && body.stack ? Math.round(num(body.stackDays)) : 0, rate = stack ? num(body.stackRate) : 0;
  if (daily && !random && body.stack && !(stack >= 1 && stack <= 7)) throw new Oops("A missed day can wait 1 to 7 workout days.");
  if (!(rate >= 0 && rate <= 100)) throw new Oops("The interest should be between 0 and 100% a day.");
  const extra = daily && !random && body.extra ? ([1, 2, 3].includes(Number(body.extra)) ? Number(body.extra) : 2) : 0;
  const bonus = extra ? listed(body.bonus) : "", when = extra ? cleanBonusWhen(body.bonusWhen) : "";
  const tokens = cleanTokens(daily ? body.tokens ?? {} : {}), play = JSON.parse(cleanPlay(daily ? body.play ?? {} : {}));
  if (!JSON.parse(tokens).on) play.sab = 0; // sabotage is paid for with tokens
  if (!daily) play.bets = 0;
  return { length, rules: { target, unit, step, cap, step_every: pace, week_mix: mix, rest_every: every, rest_days: days, stack_days: stack, stack_rate: rate, extra, bonus, bonus_when: when, breaks: cleanBreaks(daily ? body.breaks : {}), random, pool: customs && Array.isArray(body.pool) && !pool.length ? NONE : poolOf(pool), customs, tokens, play: JSON.stringify(play) } };
}
const lastDay = (from, length) => (length ? addDays(from, length - 1) : "");
const goalText = (c, day, system) => (c.random ? "A surprise exercise every day" : `${said(goalOn(c, day), c.unit, system)}${c.daily ? " a day" : ""}`);
// Someone who joined partway through the week doesn't compete until the next one.
// In a challenge's very first week there's a day's grace to answer the invitation.
const lateFor = (c, joined, week) => joined > (c.day > week ? addDays(c.day, 1) : week);
// The day someone's own part in a challenge began.
const startFor = (c, joined) => [c.day, c.stack_from, joined ?? ""].sort().at(-1);

// Puts a change into effect. The goal and rest days change tomorrow, so nobody loses today's flame. The rest is instant.
async function applyEdit(env, c, data, today) {
  const { target, ...next } = data;
  if (c.shared && target !== undefined) next.target = target;
  else if (target !== undefined) {
    // Tomorrow for the person who is furthest ahead, so the day really hasn't started for anyone.
    const latest = (await circle(env, c)).map((p) => localNow(p.tz).day).concat(today).sort().at(-1), from = changesFrom(c, latest);
    next.target = target;
    if (from > c.day && c.goal_from < from) {
      next.goal_from = from;
      next.past = JSON.stringify([...(c.past ? JSON.parse(c.past) : []), { until: from, every: c.rest_every, days: c.rest_days, from: c.goal_from || c.day, target: c.target, step: c.step, cap: c.cap, random: c.random, pool: c.pool, ...(c.customs && { customs: c.customs }), ...(c.step_every > 1 && { step_every: c.step_every }), ...(c.week_mix && { week_mix: c.week_mix }) }].slice(-20));
    }
  }
  if (next.stack_days && !c.stack_days) next.stack_from = today;
  if ("h2h" in next) next.h2h = next.h2h ? c.h2h || today : "";
  if ("teams" in next) next.teams = next.teams ? c.teams || JSON.stringify(sidesOf(c, [c.owner, ...idList(c.members)])) : "";
  const keys = Object.keys(next);
  if (keys.length) await env.DB.prepare(`UPDATE challenges SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).bind(...Object.values(next), c.id).run();
}
const OPEN = `status = 'open' AND at > (CAST(strftime('%s', 'now') AS INTEGER) - 604800) * 1000`, OPEN_EDIT = `kind = '' AND ${OPEN}`, OPEN_BREAK = `kind IN ('break', 'own') AND ${OPEN}`; // all of them wait a week for answers
const HOW = ["title", "icon", "color", "stake"]; // the name and look
const mayEdit = (c, id, data) => { const keys = Object.keys(data); return (keys.every((k) => HOW.includes(k)) || can(c, id, "edit")) && (!keys.some((k) => HOW.includes(k)) || can(c, id, "look")); };
// Applies a suggestion once enough people have said yes, and someone who may change things is one of them. Drops it when that can't happen any more.
async function settleEdit(env, e, today) {
  const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ? AND removed = 0`).bind(e.challenge).first();
  if (!c) return "gone";
  const data = JSON.parse(e.data), people = (await circle(env, c)).map((p) => p.id), yes = people.filter((id) => e.yes.includes(`,${id},`)), no = people.filter((id) => e.nope.includes(`,${id},`)), vote = permsOf(c).vote;
  const enough = { now: yes.length > 0, most: yes.length * 2 > people.length, all: yes.length === people.length }[vote] && yes.some((id) => mayEdit(c, id, data));
  const over = { now: no.some((id) => mayEdit(c, id, data)), most: no.length * 2 >= people.length, all: no.length > 0 }[vote];
  if (!enough && !over) return "open";
  const won = await env.DB.prepare(`UPDATE edits SET status = ? WHERE id = ? AND status = 'open'`).bind(enough ? "done" : "no", e.id).run();
  if (won.meta.changes && enough) await applyEdit(env, c, data, today);
  return enough ? "done" : "no";
}
// The same for a break. Once enough people agree, it starts on the day that was asked for, or today if that's already gone. The rules may have changed since it was asked, so they're checked again.
const runs = (c, id) => c.owner === id || c.admins.includes(`,${id},`);
async function settleBreak(env, e, today) {
  const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ? AND removed = 0`).bind(e.challenge).first();
  if (!c) return "gone";
  const own = e.kind === "own", people = (await circle(env, c)).map((p) => p.id), said = (list) => people.filter((id) => list.includes(`,${id},`)), yes = said(e.yes), no = said(e.nope), rules = breakRules(c), vote = own ? rules.own : rules.vote;
  const { from, days } = JSON.parse(e.data), start = from < today ? today : from, to = addDays(start, days - 1), who = own ? e.by : 0, fits = (x) => rules.on && !breakClash(x, start, to, who) && breaksLeft(x, start, who) > 0;
  const enough = { now: true, run: yes.some((id) => runs(c, id)), most: yes.length * 2 > people.length, all: yes.length === people.length }[vote], over = !fits(c) || { now: false, run: no.some((id) => runs(c, id)), most: no.length * 2 >= people.length, all: no.length > 0 }[vote];
  if (!enough && !over) return "open";
  let done = enough && fits(c);
  const won = await env.DB.prepare(`UPDATE edits SET status = ? WHERE id = ? AND status = 'open'`).bind(done ? "done" : "no", e.id).run();
  if (won.meta.changes && done) await changePauses(env, c.id, (now, list) => { done = fits(now); return done ? [...list, { from: start, to, by: e.by, ...(own && { who }) }] : list; });
  return done ? "done" : "no";
}
async function answer(env, e, me, yes) {
  const add = yes ? "yes" : "nope", drop = yes ? "nope" : "yes";
  await env.DB.prepare(`UPDATE edits SET ${add} = (CASE WHEN ${add} = '' THEN ',' ELSE replace(${add}, ',' || ?2, ',') END) || ?2, ${drop} = replace(${drop}, ',' || ?2, ',') WHERE id = ?1`).bind(e.id, `${me.id},`).run();
  return env.DB.prepare(`SELECT * FROM edits WHERE id = ?`).bind(e.id).first();
}
// Changes the list of breaks. Two people can do this at the same moment, so it only saves if the list is still the one that was read, and otherwise tries again.
// work gets the challenge and its breaks, and returns the new list or throws.
async function changePauses(env, id, work) {
  for (let i = 0; i < 5; i++) {
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ?`).bind(id).first(), old = addDays(new Date().toISOString().slice(0, 10), -1000), list = work(c, allPauses(c)).filter((p) => p.to >= old);
    if ((await env.DB.prepare(`UPDATE challenges SET pauses = ?1 WHERE id = ?2 AND pauses = ?3`).bind(list.length ? JSON.stringify(list) : "", id, c.pauses).run()).meta.changes) return;
  }
  throw new Oops("Someone else changed the breaks just now. Try again.", 409);
}
// How a challenge looks to a phone: its settings and what the exercise is on that day.
function outline(c, day) {
  const x = c.random ? surprise(c, day) : null;
  return {
    id: c.id, owner: c.owner, title: c.title, unit: x?.unit ?? c.unit, exercise: x?.name, day: c.day, daily: c.daily, base: c.target, step: c.step, cap: c.cap, step_every: c.step_every, week_mix: c.week_mix,
    rest_every: c.rest_every, rest_days: c.rest_days, ends: c.ends, ended: c.ended, goal_from: c.goal_from, past: c.past, h2h: !!c.h2h, teams: c.h2h ? c.teams : "", icon: x?.icon ?? c.icon, face: c.icon, color: c.color, stake: c.stake,
    tokens: c.tokens, play: c.play, stack_days: c.stack_days, stack_rate: c.stack_rate, random: c.random, pool: c.pool, extra: c.extra, bonus: c.bonus, bonus_when: c.bonus_when, customs: c.customs, breaks: c.breaks, pauses: c.pauses, admins: c.admins, perms: c.perms,
    ...(c.shared && { shared: 1, won: c.won, share: goalOn(c, day) }), // base is the whole goal, share is what one person has to do in a day to get there
  };
}

// ---- What the app can ask for ----
const actions = {
  async state({ env, me, today, later }) {
    const people = PEOPLE, ours = `(SELECT id FROM challenges WHERE owner != 0 AND ${MINE})`;
    const lastWeek = addDays(monday(today), -7);
    const [friends, rows, recent, runs, perks, purses, weeks, asks, joined, scores, old, edits, asking, prefs, used, bets, waits, [event], rooms, sums, blocks, [{ n: fresh_ }]] = (await env.DB.batch([
      env.DB.prepare(`SELECT u.id, ${NAME} name, u.name AS "full", u.bio, u.avatar, u.chars, u.slot, u.banner, u.frame, u.tz, u.units, u.pub, f.seen, f.mute,
        (SELECT COUNT(*) FROM messages m WHERE m.a = u.id AND m.b = ?1 AND m.id > f.seen AND m.kind NOT IN ('gone', 'react')) unread
        FROM friends f JOIN users u ON u.id = f.b WHERE f.a = ?1 ORDER BY name COLLATE NOCASE`).bind(me.id),
      env.DB.prepare(`SELECT * FROM challenges WHERE removed = 0 AND ended = '' AND (day IN (?2, ?3) OR (daily = 1 AND day <= ?2 AND (ends = '' OR ends >= ?2)))
        AND ${MINE} ORDER BY id`).bind(me.id, today, addDays(today, 1)),
      env.DB.prepare(`SELECT user, challenge, day, amount, done, goal FROM progress WHERE day >= ?2 AND (user IN ${people} OR challenge IN ${ours})`).bind(me.id, addDays(today, -23)),
      env.DB.prepare(`SELECT user, challenge, group_concat(day) days FROM progress WHERE done = 1 AND day >= ?2 AND (user IN ${people} OR challenge IN ${ours}) GROUP BY user, challenge`).bind(me.id, addDays(today, -400)),
      env.DB.prepare(`SELECT * FROM perks WHERE (user IN ${people} OR challenge IN ${ours}) AND (kind IN ('flame', 'guard', 'secret') OR day >= ?2)`).bind(me.id, addDays(today, -400)),
      env.DB.prepare(`SELECT user, challenge, SUM(amount) n FROM ledger WHERE ${SHARED} GROUP BY user, challenge`).bind(me.id),
      env.DB.prepare(`SELECT * FROM weeks WHERE week = ?`).bind(lastWeek),
      env.DB.prepare(`SELECT * FROM challenges WHERE removed = 0 AND ended = '' AND asked != '' AND ${HAS("asked")}
        AND (day >= ?2 OR (daily = 1 AND (ends = '' OR ends >= ?2))) ORDER BY id`).bind(me.id, today),
      env.DB.prepare(`SELECT * FROM joins WHERE ${SHARED}`).bind(me.id),
      env.DB.prepare(`SELECT user, SUM(amount) n FROM xp WHERE user IN ${people} GROUP BY user`).bind(me.id),
      env.DB.prepare(`SELECT * FROM challenges WHERE removed = 0 AND (ended != '' OR (daily = 1 AND ends != '' AND ends < ?2) OR (daily = 0 AND day < ?2)) AND ${MINE} ORDER BY id DESC LIMIT 20`).bind(me.id, today),
      env.DB.prepare(`SELECT * FROM edits WHERE ${OPEN} AND challenge IN ${ours}`).bind(me.id),
      env.DB.prepare(`SELECT r.a, r.b, u.id, ${NAME} name, u.avatar, u.chars, u.slot, u.frame FROM requests r JOIN users u ON u.id = (CASE WHEN r.a = ?1 THEN r.b ELSE r.a END) WHERE r.a = ?1 OR r.b = ?1 ORDER BY r.at DESC LIMIT 40`).bind(me.id),
      env.DB.prepare(`SELECT * FROM prefs WHERE user = ?`).bind(me.id),
      env.DB.prepare(`SELECT l.challenge, COUNT(*) n FROM ledger l JOIN perks p ON p.ref = l.ref WHERE l.user = ?1 AND l.kind = 'buy' AND l.day >= ?2 AND p.kind IN ('${Object.keys(SHOP).join("', '")}') GROUP BY l.challenge`).bind(me.id, monday(today)),
      env.DB.prepare(`SELECT b.*, (SELECT group_concat(user || ':' || yes) FROM bet_in WHERE bet = b.id) answers FROM bets b WHERE b.challenge IN ${ours} AND b.day >= ?2 ORDER BY b.id`).bind(me.id, addDays(today, -8)),
      env.DB.prepare(`SELECT w.challenge, u.id, ${NAME} name, u.avatar, u.chars, u.slot, u.frame FROM waits w JOIN users u ON u.id = w.user WHERE w.challenge IN ${ours} ORDER BY w.at LIMIT 100`).bind(me.id),
      env.DB.prepare(`SELECT c.*, (SELECT COUNT(*) FROM joins WHERE challenge = c.id) heads, (SELECT COUNT(*) FROM progress WHERE challenge = c.id AND day = ?1 AND done = 1) finished FROM challenges c WHERE owner = 0 AND removed = 0 AND day <= ?1 AND ends >= ?1 LIMIT 1`).bind(today),
      env.DB.prepare(`SELECT r.challenge, COUNT(*) n FROM room r LEFT JOIN prefs p ON p.user = ?1 AND p.challenge = r.challenge WHERE r.challenge IN ${ours} AND r.id > COALESCE(p.room, 0) AND r.user != ?1 AND r.user IN ${people} AND r.box LIKE '%"' || CAST(?1 AS INTEGER) || '":%' GROUP BY r.challenge`).bind(me.id),
      env.DB.prepare(`SELECT challenge, user, SUM(amount) n FROM progress WHERE challenge IN (SELECT id FROM challenges WHERE shared = 1 AND removed = 0 AND (${MINE} OR (asked != '' AND ${HAS("asked")}))) GROUP BY challenge, user`).bind(me.id),
      env.DB.prepare(`SELECT u.id, ${NAME} name, u.chars, u.slot, u.frame FROM blocks b JOIN users u ON u.id = b.b WHERE b.a = ? ORDER BY b.at DESC LIMIT 200`).bind(me.id),
      env.DB.prepare(`SELECT COUNT(*) n FROM news n WHERE n.id > ?2 AND (n.user != ?1 OR n.who = ?1) AND ${NEWS}`).bind(me.id, me.news),
    ])).map((r) => r.results);
    for (const c of rows) if (isEvent(c)) c.members = `,${joined.filter((j) => j.challenge === c.id).map((j) => j.user).join(",")},`;

    // Links let people in who aren't friends. They only show up inside the challenges we share.
    const near = new Set([me.id, ...friends.map((f) => f.id)]), far = [...new Set([...rows, ...asks].flatMap((c) => [c.owner, ...idList(c.members)]))].filter((id) => id && !near.has(id));
    const strangers = far.length ? (await env.DB.prepare(`SELECT u.id, ${NAME} name, u.avatar, u.chars, u.slot, u.banner, u.frame, u.tz FROM users u WHERE u.id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(far)).all()).results : [];
    const all = [me, ...friends, ...strangers];
    const local = new Map(all.map((u) => [u.id, u.id === me.id ? today : localNow(u.tz).day])); // each person's own date
    for (const b of bets) { const list = (b.answers ?? "").split(",").filter(Boolean).map((x) => x.split(":").map(Number)); b.in = list.filter(([, yes]) => yes).map(([id]) => id); b.out = list.filter(([, yes]) => !yes).map(([id]) => id); }
    // Bets are settled once the day is over for everyone in them.
    for (const b of bets.filter((b) => b.status === "open" && b.in.every((id) => local.has(id)) && isOver(b, b.in.map((id) => local.get(id)))).slice(0, 3)) {
      const done = await settleBet(env, b);
      Object.assign(b, { status: done.status, won: done.won });
      later(tellBet(env, b, done, new Map(all.map((u) => [u.id, u.name]))));
      for (const [id, n] of done.pay) { const p = purses.find((x) => x.user === id && x.challenge === b.challenge); if (p) p.n += n; else purses.push({ user: id, challenge: b.challenge, n }); }
    }
    const doneBy = new Map(runs.map((r) => [`${r.user}-${r.challenge}`, daySet(r.days)])), purse = new Map(purses.map((p) => [`${p.user}-${p.challenge}`, p.n]));
    // A day that was made up later counts as done.
    for (const p of perks) if (p.kind === "paid") { const k = `${p.user}-${p.challenge}`; if (!doneBy.has(k)) doneBy.set(k, new Set()); doneBy.get(k).add(p.day); }
    const today_ = rows.filter((c) => isActive(c, today)), names = new Map(all.map((u) => [u.id, u.name])), xp = new Map(scores.map((s) => [s.user, s.n]));
    const joinDay = new Map(joined.map((j) => [`${j.user}-${j.challenge}`, j.day]));
    const saves = new Map();
    for (const p of perks) if (SAVED.includes(p.kind)) { const k = `${p.user}-${p.challenge}`; if (!saves.has(k)) saves.set(k, new Set()); saves.get(k).add(p.day); }
    const savedFor = (id, c) => saves.get(`${id}-${c.id}`) ?? new Set();

    const sumOf = (c, id) => Math.round(sums.filter((r) => r.challenge === c.id && (!id || r.user === id)).reduce((n, r) => n + r.n, 0) * 1e4) / 1e4;
    const known = (r) => ({ id: r.id, name: r.name, avatar: r.avatar, char: slotsOf(r)[r.slot], frame: r.frame });
    const publish = (c, day) => {
      const shared = c;
      const inside = invited(c, me.id), may = (what) => inside && can(c, me.id, what), result = weeks.find((w) => w.challenge === c.id), edit = edits.find((e) => e.challenge === c.id && !e.kind), wish = edits.find((e) => e.challenge === c.id && e.kind === "break"), pref = prefs.find((p) => p.challenge === c.id);
      return {
        ...outline(c, day), target: goalOn(c, day), asked: may("invite") ? idList(c.asked).filter((id) => names.has(id)) : [], me: me.id, rest: isRest(forUser(c, me.id), day), ...(!inside && { pauses: "" }),
        lastWeek: result && { winner: result.winner, loser: result.loser, team: idList(result.team) },
        edit: edit && { id: edit.id, by: edit.by, data: JSON.parse(edit.data), yes: idList(edit.yes), no: idList(edit.nope) },
        offs: inside ? edits.filter((e) => e.challenge === c.id && e.kind === "own").map((e) => ({ id: e.id, by: e.by, ...JSON.parse(e.data), yes: idList(e.yes), no: idList(e.nope) })) : [], // people asking for a break of their own
        wish: wish && { id: wish.id, by: wish.by, ...JSON.parse(wish.data), yes: idList(wish.yes), no: idList(wish.nope) }, // someone wants a break
        link: c.link_mode && c.link && may("invite") && !(c.link_ends && c.link_ends < Date.now()) ? { code: c.link, mode: c.link_mode, ends: c.link_ends, max: c.link_max } : null,
        waits: may("accept") ? waits.filter((w) => w.challenge === c.id).map(known) : [],
        bets: bets.filter((b) => b.challenge === c.id && (b.day === today || (b.status !== "open" && b.day === addDays(today, -1)))).map((b) => ({ id: b.id, by: b.user, day: b.day, stake: b.stake, until: b.until, status: b.status, asked: idList(b.asked), in: b.in, out: b.out, won: idList(b.won) })),
        pref: pref && { friend: !!pref.friend, play: !!pref.play, week: !!pref.week, streak: !!pref.streak, chat: !!pref.chat, remind: pref.remind },
        room: inside ? rooms.find((r) => r.challenge === c.id)?.n ?? 0 : 0, ...(c.shared && { total: sumOf(c) }),
        used: used.find((u) => u.challenge === c.id)?.n ?? 0,
        people: all.filter((u) => invited(shared, u.id)).map((u) => {
          const c = forUser(shared, u.id), away = nextPause(c, local.get(u.id), u.id); // this person's own break, if they have one
          const now = local.get(u.id), done = doneBy.get(`${u.id}-${c.id}`) ?? new Set(), saved = savedFor(u.id, c);
          const mine = recent.filter((r) => r.user === u.id && r.challenge === c.id), entry = mine.find((r) => r.day === now);
          const own = (kind) => perks.filter((p) => p.user === u.id && p.challenge === c.id && p.kind === kind);
          const hits = perks.filter((p) => p.who === u.id && p.challenge === c.id && p.day === now && p.status === "on"), hit = (kind) => hits.some((p) => p.kind === kind);
          const out = {
            id: u.id, amount: entry?.amount ?? 0, done: !!entry?.done, goal: adjust(goalOn(c, now), change(perks, u.id, c.id, now)), rest: isRest(c, now), skip: saved.has(now), away: away && away.from <= now ? away.to : "",
            ...(c.shared && { sum: sumOf(c, u.id) }), streak: c.daily && !c.shared ? challengeRun(c, done, saved, now).n : 0, tokens: purse.get(`${u.id}-${c.id}`) ?? 0, light: own("light").some((p) => p.day === now),
            flame: hit("duck") ? "duck" : own("flame").find((p) => p.status === "on")?.data ?? "orange",
            week: mine.filter((r) => r.day >= monday(now) && r.day <= now).reduce((n, r) => n + (c.random ? (100 * r.amount) / (r.goal || 1) : r.amount), 0),
          };
          if (c.random) out.week = Math.round(out.week);
          if (c.teams && lateFor(c, joinDay.get(`${u.id}-${c.id}`) ?? "", monday(now))) out.late = true;
          if (u.id !== me.id) return out;
          out.hits = hits.filter((p) => Object.hasOwn(SABOTAGE, p.kind)).map((p) => ({ kind: p.kind, by: p.user }));
          out.guard = own("guard").some((p) => p.status === "on");
          out.flames = own("flame").map((p) => p.data);
          out.bonus = own("bonus").some((p) => p.day === now);
          out.skipTomorrow = saved.has(addDays(now, 1));
          if (c.daily && !c.shared) {
            const from = startFor(c, joinDay.get(`${u.id}-${c.id}`));
            out.owed = owed(c, now, done, saved, new Map(mine.map((r) => [r.day, r])), from);
            const gone = expired(c, now);
            if (gone && !done.has(gone) && !saved.has(gone)) {
              const lost = challengeRun(c, done, new Set([...saved, gone]), addDays(now, -1)).n;
              if (lost) out.rescue = { streak: lost, day: gone };
            }
          }
          return out;
        }),
      };
    };
    const daily = rows.filter((c) => c.daily);
    const describe = (id) => {
      const now = local.get(id), set = new Set();
      for (const [k, list] of doneBy) if (k.startsWith(`${id}-`)) for (const d of list) set.add(d);
      const mine = daily.filter((c) => !c.shared && invited(c, id)).map((c) => forUser(c, id)).map((c) => [c, savedFor(id, c), payable(c, now)]);
      // A day off counts as carried when every daily challenge was resting, skipped or can still be made up.
      const carried = (d) => { const on = mine.filter(([c]) => isActive(c, d) && d >= (joinDay.get(`${id}-${c.id}`) ?? "")); return on.length > 0 && on.every(([c, saved, open]) => isRest(c, d) || saved.has(d) || open.has(d)); };
      const mark = weeks.filter((w) => rows.some((c) => c.id === w.challenge));
      return {
        streak: run(set, now, carried).n, week: [-6, -5, -4, -3, -2, -1, 0].map((n) => set.has(addDays(now, n))), xp: xp.get(id) ?? 0,
        shame: [], // phones that still have the old app open expect this
        crown: mark.filter((w) => w.winner === id || w.team.includes(`,${id},`)).map((w) => rows.find((c) => c.id === w.challenge).title),
      };
    };
    const self = describe(me.id);
    let hello; // the first visit of the day
    if (me.last_login !== today) {
      const amount = Math.round(XP.login * boost(self.streak));
      const paid = await env.DB.prepare(`INSERT OR IGNORE INTO xp VALUES (?, 'login', ?, ?, ?)`).bind(me.id, today, today, amount).run();
      await env.DB.prepare(`UPDATE users SET last_login = ? WHERE id = ?`).bind(today, me.id).run();
      const fresh = await award(env, me, today, { best: self.streak });
      if (paid.meta.changes) hello = { xp: amount, boost: boost(self.streak), achievements: fresh };
      self.xp += (paid.meta.changes ? amount : 0) + fresh.reduce((n, a) => n + a.xp, 0);
    }
    const lv = level(self.xp).n;
    if (self.streak !== me.streak || lv !== me.lv) await env.DB.batch([env.DB.prepare(`UPDATE users SET streak = ?, lv = ? WHERE id = ?`).bind(self.streak, lv, me.id), ...(me.lv && lv > me.lv ? [report(env, me.id, "level", String(lv), { n: lv })] : [])]);
    return {
      v: 4, today, news: fresh_, blocked: blocks.map(known), pushKey: keys.publicKey, hello,
      me: { id: me.id, name: me.name, full: me.full, login: me.login, code: me.code, bio: me.bio, avatar: me.avatar, char: slotsOf(me)[me.slot], slots: slotsOf(me), slot: me.slot, banner: me.banner, frame: me.frame, pub: me.pub, remindAt: me.remind_at, streakAt: me.streak_at, units: me.units, clock: me.clock, toured: !!me.toured, findable: !!me.findable, cal: me.cal, secret: perks.filter((p) => p.user === me.id && p.kind === "secret").map((p) => p.data),
        pins: idList(me.pins), order: idList(me.sorting), nFriend: !!me.n_friend, nRemind: !!me.n_remind, nStreak: !!me.n_streak, nMessage: !!me.n_message, nBrag: !!me.n_brag,
        nBreak: !!me.n_break, nWeek: !!me.n_week, nDare: !!me.n_dare, nInvite: !!me.n_invite, ...self },
      friends: friends.map(({ tz, seen, chars, slot, mute, ...f }) => ({ ...f, mute: !!mute, char: slotsOf({ id: f.id, chars })[slot], ...describe(f.id) })),
      others: strangers.map((r) => ({ ...known(r), banner: r.banner })),
      requests: asking.filter((r) => r.b === me.id).map(known), sent: asking.filter((r) => r.a === me.id).map(known),
      challenges: today_.map((c) => publish(c, today)),
      event: event && { ...outline(event, today), target: goalOn(event, today), count: event.heads, done: event.finished, joined: rows.some((c) => c.id === event.id), friends: joined.filter((j) => j.challenge === event.id && j.user !== me.id).map((j) => j.user) },
      upcoming: rows.filter((c) => c.day > today).map((c) => publish(c, c.day)),
      invites: asks.map((c) => publish(c, c.day > today ? c.day : today)),
      old: old.map((c) => ({ ...outline(c, c.ended || (c.daily ? c.ends : c.day)), members: idList(c.members), ...(c.shared && { total: sumOf(c) }) })),
    };
  },

  async challenge({ env, me, today, body, later }) {
    const how = look(body), { length, rules } = body.shared ? readShared(body) : readRules(body), daily = length !== 1, day = body.start === "tomorrow" ? addDays(today, 1) : today;
    const { guests, skipped } = await askable(env, me, await pickFriends(env, me, body.invite));
    const count = await env.DB.prepare(`SELECT COUNT(*) n FROM challenges WHERE owner = ?1 AND removed = 0 AND ended = '' AND ((daily = 1 AND (ends = '' OR ends >= ?2)) OR day >= ?2)`).bind(me.id, today).first("n");
    if (count >= 20) throw new Oops("You already have 20 challenges. End one first.");
    await limit(env, `new:${me.id}`, 40, 24, "That's a lot of new challenges for one day. Try again tomorrow.");
    const row = { owner: me.id, ...(body.shared && { shared: 1 }), ...how, ...rules, day, daily: daily ? 1 : 0, ends: daily ? lastDay(day, length) : "", h2h: daily && body.h2h && !body.shared ? day : "", teams: daily && body.h2h && body.teams && !body.shared ? JSON.stringify({ a: [me.id], b: [] }) : "", members: ",", perms: cleanPerms(body.perms), asked: guests.length ? `,${guests.join(",")},` : "" };
    const work = [env.DB.prepare(`INSERT INTO challenges (${Object.keys(row).join(", ")}) VALUES (${Object.keys(row).map(() => "?").join(", ")})`).bind(...Object.values(row))];
    // Starting an old challenge over replaces it.
    if (body.from) work.push(env.DB.prepare(`UPDATE challenges SET removed = 1 WHERE id = ? AND owner = ? AND (ended != '' OR (ends != '' AND ends < ?3) OR (daily = 0 AND day < ?3))`).bind(Number(body.from) || 0, me.id, today));
    await env.DB.batch(work);
    later(askFriends(env, me, guests, how.title, (system) => body.shared ? `${said(row.target, row.unit, system)} together` : `${goalText({ ...row, id: 0 }, day, system)}${daily ? "" : day > today ? " tomorrow" : " today"}`));
    return { skipped };
  },

  // Asks more friends later on. Someone who said no gets a week of peace, and after a second no they're left alone.
  async "challenge/invite"({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id, true);
    if (!can(c, me.id, "invite")) throw new Oops("You can't invite people to this one.");
    const kick = can(c, me.id, "kick"), { guests, skipped } = await askable(env, me, (await pickFriends(env, me, body.invite)).filter((id) => !invited(c, id) && !c.asked.includes(`,${id},`) && (kick || !c.blocked.includes(`,${id},`))), c);
    if (!guests.length) throw new Oops(skipped.length ? `${skipped.join(" and ")} said no or got a lot of invitations lately. Give them some time.` : "Pick at least one friend.");
    await env.DB.batch([
      env.DB.prepare(`UPDATE challenges SET asked = (CASE WHEN asked = '' THEN ',' ELSE asked END) || ? WHERE id = ?`).bind(`${guests.join(",")},`, c.id),
      // Inviting someone who was blocked unblocks them.
      ...guests.filter((id) => c.blocked.includes(`,${id},`)).map((id) => env.DB.prepare(`UPDATE challenges SET blocked = replace(blocked, ?, ',') WHERE id = ?`).bind(`,${id},`, c.id)),
    ]);
    later(askFriends(env, me, guests, c.title, (system) => (c.shared ? `${said(c.target, c.unit, system)} together` : goalText(c, today > c.day ? today : c.day, system))));
    return { skipped };
  },

  async "challenge/answer"({ env, me, today, body, later }) {
    const mark = `,${me.id},`, id = Number(body.id) || 0;
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ?1 AND removed = 0 AND ended = '' AND asked LIKE '%' || ?2 || '%'`).bind(id, mark).first();
    if (!c || (c.daily ? c.ends && c.ends < today : c.day < today)) throw new Oops("That invitation is no longer open.", 404);
    if (body.accept) { if (!(await addMember(env, c, me.id, today))) throw new Oops("This challenge is full."); await forgetNo(env, `i:${c.id}:${me.id}`); await report(env, me.id, "in", String(c.id), { challenge: c.id, title: c.title }).run(); }
    else { await sayNo(env, `i:${c.id}:${me.id}`); await env.DB.prepare(`UPDATE challenges SET asked = CASE WHEN replace(asked, ?2, ',') = ',' THEN '' ELSE replace(asked, ?2, ',') END WHERE id = ?1`).bind(id, mark).run(); }
    later(notify(env, [c.owner], "n_invite", { from: me.id, title: body.accept ? `${me.name} is in 💪` : `${me.name} said no`, body: body.accept ? `They joined ${c.title}. Game on.` : `They're sitting out ${c.title}.`, tag: `join-${c.id}-${me.id}` }));
  },

  async "challenge/leave"({ env, me, today, body }) {
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ?2 AND removed = 0 AND owner != ?1 AND ${MINE}`).bind(me.id, Number(body.id) || 0).first();
    if (!c) throw new Oops("You're not in that challenge.", 404);
    await takeOut(env, c, me.id, today);
  },

  // ---- The global event: one tap and you're in ----
  async "event/join"({ env, me, today }) {
    const c = await env.DB.prepare(`SELECT id FROM challenges WHERE owner = 0 AND removed = 0 AND day <= ?1 AND ends >= ?1 LIMIT 1`).bind(today).first();
    if (!c) throw new Oops("There's no event right now.", 404);
    const added = (await env.DB.prepare(`INSERT OR IGNORE INTO joins VALUES (?, ?, ?)`).bind(c.id, me.id, today).run()).meta.changes, pins = idList(me.pins);
    if (added && !pins.includes(c.id)) await env.DB.prepare(`UPDATE users SET pins = ? WHERE id = ?`).bind([c.id, ...pins].join(","), me.id).run(); // on top until they unpin it
    return { id: c.id };
  },
  // The first 50, my friends and me. Strangers only show their nickname and character.
  async "event/ranks"({ env, me, today, body }) {
    const c = await findChallenge(env, me, today, body.id), from = body.span === "month" ? `${today.slice(0, 8)}01` : c.day;
    if (!isEvent(c)) throw new Oops("Not found", 404);
    const { results } = await env.DB.prepare(`WITH t AS (SELECT j.user, COALESCE(SUM(p.amount), 0) n, COALESCE(SUM(p.done), 0) d FROM joins j LEFT JOIN progress p ON p.user = j.user AND p.challenge = j.challenge AND p.day >= ?3 WHERE j.challenge = ?2 GROUP BY j.user),
      r AS (SELECT *, RANK() OVER (ORDER BY n DESC) place, ROW_NUMBER() OVER (ORDER BY n DESC, user = ?1 DESC, user) seq, COUNT(*) OVER () heads, SUM(n) OVER () total FROM t)
      SELECT r.*, r.user IN ${PEOPLE} near, u.id, ${NAME} name, u.avatar, u.chars, u.slot, u.frame FROM r JOIN users u ON u.id = r.user WHERE seq <= 50 OR r.user IN ${PEOPLE} ORDER BY seq LIMIT 300`).bind(me.id, c.id, from).all();
    return { count: results[0]?.heads ?? 0, total: results[0]?.total ?? 0, people: results.map((r) => ({ id: r.id, name: r.name, avatar: r.near ? r.avatar : "", char: slotsOf(r)[r.slot], frame: r.frame, friend: !!r.near && r.id !== me.id, place: r.place, amount: r.n, days: r.d })) };
  },

  // ---- The link to a challenge. Friends or not, whoever has it can open it ----
  async "link/set"({ env, me, today, body }) {
    const c = await findChallenge(env, me, today, body.id, true);
    if (!can(c, me.id, "invite") || !can(c, me.id, "accept")) throw new Oops("You can't change the link of this one.");
    const mode = ["ask", "open"].includes(body.mode) ? body.mode : "", length = [1, 7].includes(Number(body.days)) ? Number(body.days) : 0, max = Math.round(num(body.max));
    if (!(max >= 0 && max <= MOST) || max === 1) throw new Oops(`The limit can be 2 to ${MOST} people.`);
    const code = mode && (!c.link || body.fresh) ? randomCode(12) : c.link;
    await env.DB.prepare(`UPDATE challenges SET link = ?, link_mode = ?, link_ends = ?, link_max = ? WHERE id = ?`).bind(code, mode, mode && length ? Date.now() + length * 864e5 : 0, max, c.id).run();
    if (body.accept && c.owner === me.id) await env.DB.prepare(`UPDATE challenges SET perms = ? WHERE id = ?`).bind(cleanPerms({ ...permsOf(c), accept: body.accept }), c.id).run();
  },
  // What someone sees before they join, from a link or from a friend's profile.
  async "link/open"({ env, me, today, body }) { const { c, where } = await openLink(env, me, today, body.code); return preview(env, c, where, c.link_mode, today); },
  async "link/join"({ env, me, today, body, later }) { const { c, where } = await openLink(env, me, today, body.code); return comeIn(env, me, c, where, c.link_mode, today, later, "with your link"); },
  async "challenge/peek"({ env, me, today, body }) {
    const { c, where, mode } = await openSeen(env, me, today, body), got = await preview(env, c, where, mode, today), near = new Set((await env.DB.prepare(`SELECT b FROM friends WHERE a = ?`).bind(me.id).all()).results.map((r) => r.b));
    return { ...got, people: got.people.map((p) => (near.has(p.id) || p.id === me.id ? p : { ...p, avatar: "" })) }; // photos are for friends
  },
  async "challenge/join"({ env, me, today, body, later }) { const { c, where, mode } = await openSeen(env, me, today, body); return comeIn(env, me, c, where, mode, today, later, "from a profile"); },
  // Lets someone in, or not. Everyone who may do this sees the same list, and the first answer counts.
  async "wait/answer"({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id, true), id = Number(body.user) || 0;
    if (!can(c, me.id, "accept")) throw new Oops("You can't let people into this one.");
    const waits = await env.DB.prepare(`SELECT 1 x FROM waits WHERE challenge = ? AND user = ?`).bind(c.id, id).first();
    if (!waits) throw new Oops("Someone already answered this one.", 404);
    if (!body.accept) { await sayNo(env, `j:${c.id}:${id}`); await env.DB.prepare(`DELETE FROM waits WHERE challenge = ? AND user = ?`).bind(c.id, id).run(); return; }
    if (!(await addMember(env, c, id, today, c.link_max))) throw new Oops("This challenge is full.");
    later(notify(env, [id], "n_invite", { from: me.id, title: `You're in ${c.title} 💪`, body: `${me.name} let you in. Your first day is ${c.day > today ? "tomorrow" : "today"}.`, tag: `join-${c.id}-${id}` }));
    if (c.owner !== me.id) later(env.DB.prepare(`SELECT ${NAME} name FROM users u WHERE u.id = ?`).bind(id).first("name").then((name) => notify(env, [c.owner], "n_invite", { from: me.id, title: `${name} is in 💪`, body: `${me.name} let them into ${c.title}.`, tag: `join-${c.id}-${id}` })));
  },

  // ---- Running a challenge together ----
  async "challenge/perms"({ env, me, today, body }) {
    const c = await findChallenge(env, me, today, body.id, true);
    if (c.owner !== me.id) throw new Oops("Only the person who made it can change this.");
    await env.DB.prepare(`UPDATE challenges SET perms = ? WHERE id = ?`).bind(cleanPerms(body.perms), c.id).run();
  },
  async member({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id, true), id = Number(body.user) || 0, mark = `,${id},`, mine = c.owner === me.id, admin = c.admins.includes(mark), tag = `role-${c.id}`;
    if (id === c.owner || id === me.id || !invited(c, id)) throw new Oops("That person isn't someone you can change.");
    if (body.do === "remove" || body.do === "block") {
      if (!can(c, me.id, "kick") || (admin && !mine)) throw new Oops("You can't remove this person.");
      await takeOut(env, c, id, today, body.do === "block");
      later(notify(env, [id], "n_invite", { from: me.id, title: `You're out of ${c.title}`, body: "You were taken out of this challenge. Your history is still yours.", tag }));
      return;
    }
    if (!mine) throw new Oops("Only the person who made it can change this.");
    if (body.do === "admin" || body.do === "member") {
      const on = body.do === "admin";
      if (on !== admin) await env.DB.prepare(on ? `UPDATE challenges SET admins = (CASE WHEN admins = '' THEN ',' ELSE admins END) || ?2 WHERE id = ?1 AND admins NOT LIKE '%' || ?3 || '%'` : `UPDATE challenges SET admins = replace(admins, ?3, ',') WHERE id = ?1 AND ?2 != ''`).bind(c.id, `${id},`, mark).run();
      if (on && !admin) later(notify(env, [id], "n_invite", { from: me.id, title: `You're an admin of ${c.title}`, body: `${me.name} wants your help running it.`, tag }));
    } else if (body.do === "owner") {
      await env.DB.batch([
        env.DB.prepare(`UPDATE challenges SET owner = ?2, members = replace(members, ?3, ',') || ?4, admins = (CASE WHEN admins = '' THEN ',' ELSE replace(admins, ?3, ',') END) || ?4 WHERE id = ?1 AND owner = ?5`).bind(c.id, id, mark, `${me.id},`, me.id),
        env.DB.prepare(`INSERT OR IGNORE INTO joins VALUES (?, ?, ?)`).bind(c.id, me.id, c.day),
      ]);
      later(notify(env, [id], "n_invite", { from: me.id, title: `${c.title} is yours now`, body: `${me.name} handed it over to you.`, tag }));
    } else throw new Oops("Not found", 404);
  },

  // Who is on which team. Only people who may change the rules can move someone.
  async "challenge/teams"({ env, me, today, body }) {
    const c = await findChallenge(env, me, today, body.id, true);
    if (!c.teams || !c.h2h) throw new Oops("This challenge has no teams.");
    if (!can(c, me.id, "edit")) throw new Oops("You can't change the teams in this one.");
    const ids = [c.owner, ...idList(c.members)], want = Array.isArray(body.b) ? body.b.map(Number) : [], b = ids.filter((id) => want.includes(id)), a = ids.filter((id) => !b.includes(id));
    if (!a.length || (!b.length && ids.length > 1)) throw new Oops("Each team needs at least one person.");
    await env.DB.prepare(`UPDATE challenges SET teams = ? WHERE id = ?`).bind(JSON.stringify({ a, b }), c.id).run();
  },

  // How someone arranged their own Today page. Nobody else sees it.
  async arrange({ env, me, body }) {
    const ids = (list) => (Array.isArray(list) ? [...new Set(list.map(Number))].filter((n) => Number.isInteger(n) && n > 0).slice(0, 200).join(",") : "");
    await env.DB.prepare(`UPDATE users SET pins = ?, sorting = ? WHERE id = ?`).bind(ids(body.pins), ids(body.order), me.id).run();
  },

  // Changes to a running challenge. Who may do that, and whether the others vote on it, is up to the challenge. Everyone else can suggest.
  async "challenge/edit"({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id, true), how = look(body, c), data = {};
    if (isEvent(c)) throw new Oops("The global event is the same for everyone, so nobody can change it.");
    for (const [k, v] of Object.entries(how)) { const normal = { icon: ICONS[0], color: COLORS[0] }[k] ?? ""; if ((v || normal) !== ((k === "icon" ? iconName(c[k]) : c[k]) || normal)) data[k] = v; }
    if (c.shared) {
      const from = today > c.day ? today : c.day, { length, rules } = readShared({ ...body, unit: c.unit, length: Math.max(2, daysBetween(c.day, from) + Math.round(num(body.length))) });
      if (rules.target !== c.target) { if (c.won) throw new Oops("You've already reached this goal, so the number stays."); data.target = rules.target; }
      if (lastDay(c.day, length) !== c.ends) data.ends = lastDay(c.day, length);
    } else if (c.daily) {
      const { length, rules } = readRules({ stepEvery: c.step_every, mix: c.week_mix, ...body, unit: c.unit, random: c.random ? 1 : 0, level: body.level ?? c.random }, true, c);
      const from = today > c.day ? today : c.day, now = { ...c, target: goalOn(c, changesFrom(c, today), true), tokens: cleanTokens(tokenRules(c)), play: cleanPlay(playRules(c)), breaks: cleanBreaks(breakRules(c)), bonus_when: c.extra ? cleanBonusWhen(bonusRules(c)) : "" }, moved = ["target", "step", "cap", "step_every", "week_mix", "rest_every", "rest_days", "random", "pool", "customs"];
      if (c.random) now.target = rules.target;
      for (const [k, v] of Object.entries(rules)) if (v !== now[k]) data[k] = v;
      if (moved.some((k) => k in data)) for (const k of moved) data[k] = rules[k]; // these belong together
      if (!!body.h2h !== !!c.h2h) data.h2h = body.h2h ? 1 : 0;
      const split = !!body.h2h && (body.teams === undefined ? !!c.teams : !!body.teams); // an app from before the teams doesn't mention them
      if (split !== !!c.teams) data.teams = split ? 1 : 0;
      if (lastDay(from, length) !== c.ends) data.ends = lastDay(from, length);
    } else if (!can(c, me.id, "look")) throw new Oops("You can't change this one.");
    if (!Object.keys(data).length) throw new Oops("Nothing has changed yet.");
    const people = await circle(env, c), others = people.filter((p) => p.id !== me.id), mine = mayEdit(c, me.id, data), tag = `edit-${c.id}`;
    if (!others.length || (mine && (permsOf(c).vote === "now" || Object.keys(data).every((k) => HOW.includes(k))))) {
      await applyEdit(env, c, data, today);
      if (others.length) later(notify(env, others.map((p) => p.id), "n_invite", { from: me.id, title: `${me.name} changed ${c.title}`, body: c.shared && "target" in data ? "There's a new shared goal." : "target" in data ? "A new goal starts tomorrow." : "Take a look at what's new.", tag }));
      return { applied: true };
    }
    const open = await env.DB.prepare(`SELECT * FROM edits WHERE ${OPEN_EDIT} AND challenge = ?`).bind(c.id).first();
    if (open && open.by !== me.id) throw new Oops("Someone already suggested a change. Answer that one first.");
    await limit(env, `edit:${c.id}:${me.id}`, 6, 24, "You've suggested a lot today. Give the others some time.");
    await env.DB.batch([
      env.DB.prepare(`UPDATE edits SET status = 'gone' WHERE challenge = ? AND status = 'open' AND kind = ''`).bind(c.id),
      env.DB.prepare(`INSERT INTO edits (challenge, by, data, yes, at) VALUES (?, ?, ?, ?, ?)`).bind(c.id, me.id, JSON.stringify(data), `,${me.id},`, Date.now()),
    ]);
    const asked = permsOf(c).vote === "now" ? others.filter((p) => mayEdit(c, p.id, data)) : others;
    later(notify(env, asked.map((p) => p.id), "n_invite", { from: me.id, title: `${me.name} wants to change ${c.title}`, body: "Take a look and say yes or no.", tag }));
    return { applied: false };
  },

  async "edit/answer"({ env, me, today, body, later }) {
    const e = await env.DB.prepare(`SELECT * FROM edits WHERE id = ? AND ${OPEN_EDIT}`).bind(Number(body.id) || 0).first();
    if (!e) throw new Oops("That suggestion is no longer open.", 404);
    const c = await findChallenge(env, me, today, e.challenge, true), tag = `edit-${c.id}`;
    if (e.by === me.id) { await env.DB.prepare(`UPDATE edits SET status = 'gone' WHERE id = ? AND status = 'open'`).bind(e.id).run(); return { applied: false, over: true }; }
    if (permsOf(c).vote === "now" && !mayEdit(c, me.id, JSON.parse(e.data))) throw new Oops("Someone who runs this challenge decides this one.");
    const now = await settleEdit(env, await answer(env, e, me, body.accept), today);
    if (now === "done") later(notify(env, [e.by], "n_invite", { from: me.id, title: `Your change to ${c.title} is on`, body: "target" in JSON.parse(e.data) ? "The new goal starts tomorrow." : "It's changed for everyone.", tag }));
    if (now === "no") later(notify(env, [e.by], "n_invite", { from: me.id, title: `Your change to ${c.title} didn't make it`, body: "It stays as it is.", tag }));
    return { applied: now === "done", over: now !== "open" };
  },

  // ---- Breaks: for everybody, or just for the person asking. The challenge says who has to agree to each kind ----
  async "break/ask"({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id, true), rules = breakRules(c), others = (await circle(env, c)).filter((p) => p.id !== me.id), alone = !others.length, own = !alone && body.who === "me", who = own ? me.id : 0;
    const days = Math.round(num(body.days)), first = rules.soon ? today : addDays(today, 1), want = body.from === "tomorrow" ? addDays(today, 1) : body.from === "today" ? today : first, from = want < c.day ? c.day : want, to = addDays(from, days - 1);
    if (!c.daily || !rules.on) throw new Oops("There are no days off in this challenge.");
    if (!alone && rules.who === (own ? "all" : "me")) throw new Oops(own ? "In this challenge a break is for everyone or nobody." : "In this challenge everyone takes their own breaks.");
    if (!(days >= 1 && days <= rules.max)) throw new Oops(rules.max === 1 ? "A break can be 1 day here." : `A break can be 1 to ${rules.max} days here.`);
    if (c.day <= today && from < first) throw new Oops("Breaks start tomorrow at the earliest here. Today still counts.");
    if (c.ends && from > c.ends) throw new Oops("The challenge is over by then.");
    if (nextPause(forUser(c, me.id), today, who)) throw new Oops(own ? "You already have a break." : "There's a break already.");
    const near = breakClash(c, from, to, who);
    if (near) throw new Oops(near.to >= from && !near.who && own ? "Everyone is on a break then anyway." : near.to < from ? `Breaks need ${plural(rules.gap, "day")} between them here. The next one can start in ${plural(daysBetween(today, near.to) + rules.gap + 1, "day")}.` : `That's too close to the next break. Breaks need ${plural(rules.gap, "day")} between them here.`);
    if (!breaksLeft(c, from, who)) throw new Oops(`This challenge allows ${plural(rules.count, "break")} in 30 days, and ${own ? "yours are" : "that's"} used up.`);
    await limit(env, `break:${c.id}:${me.id}`, 6, 24, "You've asked a lot today. Try again tomorrow.");
    const kind = own ? "own" : "break", tag = own ? `away-${me.id}-${c.id}` : `break-ask-${c.id}`;
    const added = await env.DB.prepare(`INSERT INTO edits (challenge, by, data, yes, at, kind) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE NOT EXISTS (SELECT 1 FROM edits WHERE ${OPEN} AND kind = ?6 AND challenge = ?1 AND (?6 = 'break' OR by = ?2))`).bind(c.id, me.id, JSON.stringify({ from, days }), `,${me.id},`, Date.now(), kind).run();
    if (!added.meta.changes) throw new Oops(own ? "You already asked. Wait for an answer or take it back." : "Someone already asked for a break. Answer that one first.");
    const now = await settleBreak(env, await env.DB.prepare(`SELECT * FROM edits WHERE id = ?`).bind(added.meta.last_row_id).first(), today), done = now === "done", tell = (list, title, text) => later(notify(env, list.map((p) => p.id), "n_invite", { from: me.id, title, body: text, tag }));
    if (now === "no") throw new Oops("Someone else changed the breaks just now. Try again.", 409);
    if (own && done) tell(others, `${me.name} takes a break from ${c.title}`, `${plural(days, "day")} off, just for them. You keep going.`);
    else if (own) tell(rules.own === "run" ? others.filter((p) => runs(c, p.id)) : others, `${me.name} wants time off from ${c.title}`, `${plural(days, "day")}, just for them. Say yes or no.`);
    else if (done) tell(others, `${c.title} takes a break`, `${me.name} paused it for ${plural(days, "day")}. Your streak is safe.`);
    else tell(others, `${me.name} wants a break from ${c.title}`, `${plural(days, "day")} off for everyone, streaks stay. Say yes or no.`);
    return { on: done };
  },
  async "break/answer"({ env, me, today, body, later }) {
    const e = await env.DB.prepare(`SELECT * FROM edits WHERE id = ? AND ${OPEN_BREAK}`).bind(Number(body.id) || 0).first();
    if (!e) throw new Oops("That request is no longer open.", 404);
    const c = await findChallenge(env, me, today, e.challenge, true), own = e.kind === "own", tag = own ? `away-${e.by}-${c.id}` : `break-ask-${c.id}`;
    if (e.by === me.id) { await env.DB.prepare(`UPDATE edits SET status = 'gone' WHERE id = ? AND status = 'open'`).bind(e.id).run(); return { on: false, over: true }; }
    if (own && breakRules(c).own === "run" && !runs(c, me.id)) throw new Oops("The owner or an admin decides this one.");
    const now = await settleBreak(env, await answer(env, e, me, body.accept), today);
    if (now === "done" && own) later(notify(env, [e.by], "n_invite", { from: me.id, title: `Your break from ${c.title} is on`, body: "Your streak is safe. Enjoy it.", tag }));
    else if (now === "done") later(circle(env, c).then((all) => notify(env, all.map((p) => p.id).filter((id) => id !== me.id), "n_invite", { from: me.id, title: `${c.title} takes a break`, body: "Enough people said yes. Your streak is safe.", tag })));
    if (now === "no") later(notify(env, [e.by], "n_invite", { from: me.id, title: `No break in ${c.title}`, body: own ? "Your request was turned down." : "Not enough people agreed.", tag }));
    return { on: now === "done", over: now !== "open" };
  },
  // Today stays a day off, so nobody suddenly has to hurry. On your own, and when it's just your break, it goes on right away.
  // A break that has started stays on the list, even if it's ended the same day, so it counts towards the limit.
  async "break/end"({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id, true), own = body.who === "me", p = nextPause(c, today, own ? me.id : 0);
    if (!p) throw new Oops("There's no break right now.", 404);
    if (p.by !== me.id && !can(c, me.id, "edit")) throw new Oops("Only the person who asked for it, or someone who runs this challenge, can end the break.");
    const others = own ? [] : (await circle(env, c)).map((x) => x.id).filter((id) => id !== me.id), to = others.length ? today : addDays(today, -1);
    if (others.length && p.to === today) throw new Oops("It ends today anyway.");
    const same = (x) => x.from === p.from && (x.who ?? 0) === (p.who ?? 0);
    await changePauses(env, c.id, (now, list) => list.flatMap((x) => (!same(x) ? [x] : x.from > today ? [] : [{ ...x, to }])));
    later(notify(env, others, "n_invite", { from: me.id, title: p.from > today ? `No break in ${c.title}` : `The break in ${c.title} is over`, body: p.from > today ? "It was called off." : "It goes on tomorrow.", tag: `break-ask-${c.id}` }));
  },

  // Ending keeps everything, so the challenge can be picked up again later.
  async "challenge/end"({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id, true);
    if (!can(c, me.id, "end")) throw new Oops("You can't end this one.");
    await env.DB.batch([
      env.DB.prepare(c.day > today ? `UPDATE challenges SET removed = 1, ended = ? WHERE id = ?` : `UPDATE challenges SET ended = ? WHERE id = ?`).bind(today, c.id),
      env.DB.prepare(`UPDATE edits SET status = 'gone' WHERE challenge = ? AND status = 'open'`).bind(c.id),
    ]);
    later(circle(env, c).then((all) => notify(env, all.filter((p) => p.id !== me.id).map((p) => p.id), "n_invite", { from: me.id, title: `${me.name} ended ${c.title}`, body: "Your flame is kept in case it comes back.", tag: `end-${c.id}` })));
  },

  // Picks an ended challenge up where it stopped: same goal, same streaks. The days in between count as rest.
  async "challenge/resume"({ env, me, today, body, later }) {
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ?3 AND ${MINE} AND removed = 0 AND daily = 1 AND shared = 0 AND (ended != '' OR (ends != '' AND ends < ?2))`).bind(me.id, today, Number(body.id) || 0).first();
    if (!c || !can(c, me.id, "end")) throw new Oops("That challenge can't be continued.", 404);
    const over = c.ends && (!c.ended || c.ends < c.ended), stop = over ? addDays(c.ends, 1) : c.ended, length = Math.round(num(body.length));
    if (over && !(length >= 0 && length <= 1000)) throw new Oops("A challenge can last 1 to 1,000 days.");
    let next = { ended: "" };
    if (stop < today) {
      const old = c.past ? JSON.parse(c.past) : [], soon = c.goal_from > stop; // soon: a change was made on the last day and never began
      const past = [...old.map((x) => (x.until > stop ? { ...x, until: stop } : x)), ...(soon ? [] : [{ until: stop, every: c.rest_every, days: c.rest_days, from: c.goal_from || c.day }]), ...(breakRules(c).on ? [{ until: today, off: 1 }] : [{ until: today, every: c.rest_every, days: c.rest_days, from: c.goal_from || c.day }])].slice(-20); // without days off, the days in between count as missed
      const breaks = allPauses(c).filter((p) => p.from < stop).map((p) => (p.to >= stop ? { ...p, to: addDays(stop, -1) } : p)); // a break that was still going on is over too
      next = { ended: "", pauses: breaks.length ? JSON.stringify(breaks) : "", target: c.random || soon ? c.target : goalOn(c, stop, true), goal_from: today, past: JSON.stringify(past) };
    }
    if (over) next.ends = lastDay(today, length); else if (c.ends && stop < today) next.ends = addDays(c.ends, Math.round((Date.parse(today) - Date.parse(stop)) / 864e5));
    await env.DB.prepare(`UPDATE challenges SET ${Object.keys(next).map((k) => `${k} = ?`).join(", ")} WHERE id = ?`).bind(...Object.values(next), c.id).run();
    later(circle(env, c).then((all) => notify(env, all.filter((p) => p.id !== me.id).map((p) => p.id), "n_invite", { from: me.id, title: `${c.title} is back`, body: `${me.name} started it again. Your flame is where you left it.`, tag: `end-${c.id}` })));
  },

  async "challenge/remove"({ env, me, body }) {
    await env.DB.prepare(`UPDATE challenges SET removed = 1 WHERE id = ? AND owner = ?`).bind(Number(body.id) || 0, me.id).run();
  },

  // One person's notifications for one challenge.
  async "challenge/notify"({ env, me, today, body }) {
    const c = await findChallenge(env, me, today, body.id, true), on = (k) => (body[k] ? 1 : 0), chat = "chat" in body ? on("chat") : 1, remind = body.remind === "off" || isTime(body.remind) ? body.remind : "";
    await env.DB.prepare(`INSERT INTO prefs (user, challenge, friend, play, week, streak, remind, chat) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT DO UPDATE SET chat = excluded.chat, friend = excluded.friend, play = excluded.play, week = excluded.week, streak = excluded.streak,
      last_remind = CASE WHEN remind = excluded.remind THEN last_remind ELSE '' END, remind = excluded.remind`).bind(me.id, c.id, on("friend"), on("play"), on("week"), on("streak"), remind, chat).run();
  },

  async log({ env, me, today: now, body, later }) {
    // body.day guards against taps saved just after midnight counting for the wrong day.
    // queued: saved on the phone without internet and sent now. Those still count for their own day, up to two days back and only now and then, so nobody can use it to repair streaks.
    const late = !!body.queued && /^\d{4}-\d\d-\d\d$/.test(body.day) && body.day < now && body.day >= addDays(now, -2), today = late ? body.day : now;
    if (body.day !== today) throw new Oops("A new day has started. Pull up today's challenges and try again.", 409);
    const c = await findChallenge(env, me, today, body.id);
    if (late) {
      const { days, mine } = await env.DB.prepare(`SELECT (SELECT COUNT(DISTINCT day) FROM progress WHERE user = ?1 AND late = 1 AND day > ?2 AND day != ?3) days, (SELECT amount FROM progress WHERE user = ?1 AND challenge = ?4 AND day = ?3) mine`).bind(me.id, addDays(now, -30), today, c.id).first();
      if (days >= 4) throw new Oops("Too many days were sent late this month, so this one doesn't count.", 409);
      if (mine !== null && mine >= fine(body.amount)) return { earned: [], xp: 0, paid: [], achievements: [], medals: [] }; // another phone already sent more
    }
    if (isRest(c, today)) throw new Oops(pauseOn(c, today)?.who ? "You're on a break. End it first if you want to log something." : pauseOn(c, today) ? "This challenge is on a break. Your streak is safe." : "It's a rest day. Your streak is safe.");
    const amount = fine(body.amount), rules = tokenRules(c);
    if (!(amount >= 0 && amount <= 1e6)) throw new Oops("That amount doesn't look right.");
    if (amount > mostOn(c, today)) throw new Oops(`Today's number is ${goalOn(c, today)}. Nobody can go over it.`);
    const [perks, past, joined, had] = (await env.DB.batch([
      env.DB.prepare(`SELECT * FROM perks WHERE challenge = ?2 AND ((user = ?1 AND kind IN ('light', ${CARDS})) OR (who = ?1 AND day = ?3))`).bind(me.id, c.id, today),
      env.DB.prepare(`SELECT day, amount, goal, done FROM progress WHERE user = ? AND challenge = ? AND day >= ? AND day < ?`).bind(me.id, c.id, addDays(today, -1000), today),
      env.DB.prepare(`SELECT day FROM joins WHERE user = ? AND challenge = ?`).bind(me.id, c.id),
      env.DB.prepare(`SELECT done FROM progress WHERE user = ? AND challenge = ? AND day = ?`).bind(me.id, c.id, today),
    ])).map((r) => r.results);
    const goal = adjust(goalOn(c, today), change(perks, me.id, c.id, today)), done = amount >= goal ? 1 : 0;

    // Whatever goes over today's goal makes up for missed days, oldest first.
    const days = new Set(past.filter((p) => p.done).map((p) => p.day)), saved = new Set(perks.filter((p) => SAVED.includes(p.kind)).map((p) => p.day)), pays = [];
    for (const p of perks) if (p.kind === "paid" && p.data !== today) days.add(p.day);
    if (done && c.stack_days > 0) {
      let extra = amount - goal;
      for (const o of owed(c, today, days, saved, new Map(past.map((p) => [p.day, p])), startFor(c, joined[0]?.day))) {
        if (extra + 1e-9 < o.amount) break;
        extra -= o.amount; pays.push(o); days.add(o.day);
      }
    }
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO progress (user, challenge, day, amount, done, goal, done_at, unit, late) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
        ON CONFLICT DO UPDATE SET late = MAX(late, excluded.late), amount = excluded.amount, goal = excluded.goal, unit = excluded.unit,
        done_at = CASE WHEN excluded.done = 0 THEN 0 WHEN done = 1 THEN done_at ELSE excluded.done_at END, done = excluded.done`)
        .bind(me.id, c.id, today, amount, done, goal, done && !late ? Date.now() : 0, unitOn(c, today), late ? 1 : 0),
      env.DB.prepare(`DELETE FROM perks WHERE user = ? AND challenge = ? AND kind = 'paid' AND data = ?`).bind(me.id, c.id, today),
      ...pays.map((o) => env.DB.prepare(`INSERT OR IGNORE INTO perks (ref, user, challenge, kind, day, data) VALUES (?, ?, ?, 'paid', ?, ?)`).bind(crypto.randomUUID(), me.id, c.id, o.day, today)),
    ]);
    const paid = pays.map((o) => o.day), hour = late ? 12 : Number(localNow(me.tz).time.slice(0, 2)), goalIn = c.shared ? await shareOut(env, c, me, today, later) : null;
    // One quest a day gives XP: the hardest one finished.
    const questXp = async () => {
      const { results } = await env.DB.prepare(`SELECT p.goal, p.unit, c.* FROM progress p JOIN challenges c ON c.id = p.challenge WHERE p.user = ? AND p.day = ? AND p.done = 1`).bind(me.id, today).all();
      const top = Math.max(0, ...results.map((r) => effortOn(r, today)));
      const before = (await env.DB.prepare(`SELECT amount FROM xp WHERE user = ? AND kind = 'quest' AND ref = ?`).bind(me.id, today).first("amount")) ?? 0;
      const xp = top ? Math.round(XP.quest[top] * boost(Math.max(me.streak, 1))) : 0;
      if (xp !== before) await env.DB.prepare(xp ? `INSERT OR REPLACE INTO xp VALUES (?1, 'quest', ?2, ?2, ?3)` : `DELETE FROM xp WHERE user = ?1 AND kind = 'quest' AND ref = ?2 AND ?3 = 0`).bind(me.id, today, xp).run();
      return Math.max(0, xp - before);
    };
    if (!done) {
      // Undoing a finish gives back the tokens it earned, unless they're already spent.
      const today_ = `user = ?1 AND challenge = ?2 AND day = ?3 AND kind IN ('day', 'streak', 'perfect', 'record', 'first')`;
      await env.DB.prepare(`DELETE FROM ledger WHERE ${today_} AND ${BALANCE} >= (SELECT COALESCE(SUM(amount), 0) FROM ledger WHERE ${today_})`).bind(me.id, c.id, today).run();
      if (had[0]?.done) {
        await questXp();
        await env.DB.prepare(`DELETE FROM news WHERE user = ? AND kind = 'done' AND ref = ?`).bind(me.id, `${c.id}:${today}`).run();
        if (isEvent(c)) await loseMedals(env, me, c, today);
      }
      return { earned: [], xp: 0, paid, achievements: await award(env, me, now, { best: me.streak }), medals: [], goal: goalIn };
    }
    days.add(today);
    const people = await circle(env, c), streak = challengeRun(c, days, saved, today), earn = [];
    const [others, purse] = (await env.DB.batch([
      env.DB.prepare(`SELECT COUNT(*) n FROM progress WHERE challenge = ? AND day = ? AND done = 1 AND user != ?`).bind(c.id, today, me.id),
      env.DB.prepare(`SELECT ${BALANCE} n`).bind(me.id, c.id),
    ])).map((r) => r.results[0].n);
    if (c.daily && !c.shared) {
      const hard = effortOn(c, today), plus = rules.bonus ? (streak.n >= 30 ? 2 : streak.n >= 7 ? 1 : 0) : 0;
      earn.push(["day", today, payFor(c, hard) + plus, plus ? `Goal done, +${plus} for your streak` : "Goal done"]);
      const extra = (n) => (rules.bonus ? n : 0);
      for (const [n, tokens] of Object.entries(EARN.streak)) if (streak.n >= n) earn.push(["streak", `${streak.start}:${n}`, extra(tokens), `${n}-day streak`]);
      const week = Array.from({ length: 7 }, (_, i) => addDays(monday(today), i)), work = week.filter((d) => isActive(c, d) && !isRest(c, d));
      if (c.day <= week[0] && work.length >= 3 && work.every((d) => days.has(d))) earn.push(["perfect", week[0], extra(EARN.perfect), "Perfect week"]);
      const before = past.filter((p) => p.amount > 0);
      if (!c.random && before.length >= 3 && amount > Math.max(...before.map((p) => p.amount)) && amount > goal) earn.push(["record", week[0], extra(EARN.record), "New personal record"]);
      if (people.length > 1 && !others && !isEvent(c) && !late) earn.push(["first", today, extra(EARN.first), "First to finish today"]);
    }
    // Rows are kept even when they pay nothing, because achievements count them. A full wallet takes no more.
    let room = rules.max ? Math.max(0, rules.max - purse) : Infinity;
    const known = earn.length ? new Set((await env.DB.prepare(`SELECT kind || ':' || ref k FROM ledger WHERE user = ? AND challenge = ? AND kind != 'buy' AND kind != 'refund'`).bind(me.id, c.id).all()).results.map((r) => r.k)) : new Set();
    const fresh = earn.filter(([kind, ref]) => !known.has(`${kind}:${ref}`)).map(([kind, ref, n, why]) => { const tokens = rules.on ? Math.min(n, room) : 0; room = Math.max(0, room - tokens); return { kind, ref, tokens, why }; });
    if (fresh.length) await env.DB.batch(fresh.map((x) => env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) VALUES (?, ?, ?, ?, ?, ?)`).bind(me.id, c.id, x.kind, x.ref, today, x.tokens)));
    const xp = await questXp(), medals = isEvent(c) ? await earnMedals(env, me, c, today, days, [joined[0]?.day, ...past.map((p) => p.day)]) : [], achievements = await award(env, me, now, { best: Math.max(streak.n, me.streak), early: hour < 7 && hour >= 4, late: hour >= 22 });
    await report(env, me.id, "done", `${c.id}:${today}`, { challenge: c.id, title: c.title, ...(c.random && { name: surprise(c, today).name }), n: amount, unit: unitOn(c, today), ...(!c.shared && { streak: streak.n }) }).run();
    // Only the first finish of the day tells friends, even after an undo.
    const first = await env.DB.prepare(`UPDATE progress SET notified = 1 WHERE user = ? AND challenge = ? AND day = ? AND notified = 0`).bind(me.id, c.id, today).run();
    if (first.meta.changes && !late) later((async () => {
      const { results } = await env.DB.prepare(`SELECT b FROM friends WHERE a = ?`).bind(me.id).all();
      const near = new Set(results.map((r) => r.b));
      await notify(env, people.filter((p) => near.has(p.id)).map((p) => p.id), "n_friend",
        { from: me.id, title: `${me.name} finished ${c.title}`, body: (system) => `${said(amount, unitOn(c, today), system)} done. Your turn?`, tag: `done-${me.id}-${c.id}` }, c.id);
    })());
    return { earned: fresh.filter((x) => x.tokens).map(({ tokens, why }) => ({ tokens, why })), streak: streak.n, xp, boost: boost(Math.max(me.streak, 1)), paid, achievements, medals, goal: goalIn };
  },

  // A code someone was given. What it unlocks is theirs for good.
  async code({ env, me, body }) {
    const key = `code:${me.id}`, since = Date.now() - 15 * 60000;
    if (await env.DB.prepare(`SELECT COUNT(*) n FROM attempts WHERE k = ? AND at > ?`).bind(key, since).first("n") >= 10) throw new Oops("Too many tries. Wait 15 minutes and try again.", 429);
    const found = CODES[await hash(String(body.code ?? "").slice(0, 80).toUpperCase().replace(/[^A-Z0-9]/g, ""))];
    if (!found) {
      await env.DB.prepare(`INSERT INTO attempts VALUES (?, ?)`).bind(key, Date.now()).run();
      throw new Oops("That code doesn't work. Check it letter by letter.", 404);
    }
    const { meta } = await env.DB.prepare(`INSERT OR IGNORE INTO perks (ref, user, challenge, kind, data) SELECT ?1, ?2, 0, 'secret', ?3 WHERE (SELECT COUNT(*) FROM perks WHERE kind = 'secret' AND data = ?3) < ?4`).bind(crypto.randomUUID(), me.id, found.flame, found.people).run();
    if (!meta.changes) throw new Oops(await env.DB.prepare(`SELECT 1 x FROM perks WHERE user = ? AND kind = 'secret' AND data = ?`).bind(me.id, found.flame).first() ? "You've already used this code. It's yours." : "This code has already been used.");
    return { flame: found.flame };
  },
  async perk({ env, me, today, body }) {
    const c = await findChallenge(env, me, today, body.id), item = Object.hasOwn(SHOP, body.kind) && SHOP[body.kind], rules = tokenRules(c);
    if (body.kind === "flame") {
      if (!c.daily || ![HUES, FLAMES, SECRET].some((list) => Object.hasOwn(list, body.color))) throw new Oops("Pick a flame.");
      if (Object.hasOwn(SECRET, body.color)) { // never sold: only whoever has entered its code can put it on
        const { meta } = await env.DB.prepare(`INSERT OR IGNORE INTO perks (ref, user, challenge, kind, data, status) SELECT ?1, ?2, ?3, 'flame', ?4, 'off' WHERE EXISTS (SELECT 1 FROM perks WHERE user = ?2 AND kind = 'secret' AND data = ?4)`)
          .bind(crypto.randomUUID(), me.id, c.id, body.color).run();
        if (!meta.changes && !(await env.DB.prepare(`SELECT 1 x FROM perks WHERE user = ? AND kind = 'secret' AND data = ?`).bind(me.id, body.color).first())) throw new Oops("Pick a flame.");
      }
      const owned = body.color === "orange" || (await env.DB.prepare(`SELECT 1 x FROM perks WHERE user = ? AND challenge = ? AND kind = 'flame' AND data = ?`).bind(me.id, c.id, body.color).first()), cost = flamePrice(c, body.color);
      if (!owned && cost === null) throw new Oops("That flame isn't sold in this challenge.");
      if (!owned) await buy(env, me, c, today, cost, { kind: "flame", data: body.color });
      await env.DB.prepare(`UPDATE perks SET status = CASE WHEN data = ? THEN 'on' ELSE 'off' END WHERE user = ? AND challenge = ? AND kind = 'flame'`).bind(body.color, me.id, c.id).run();
      return;
    }
    if (!item || !c.daily) throw new Oops("That's not in the shop.");
    if (!rules.on) throw new Oops("This challenge has no tokens.");
    if (!rules.items.includes(body.kind)) throw new Oops("That's switched off in this challenge.");
    if (rules.week && (await env.DB.prepare(`SELECT ${buys} n`).bind(me.id, c.id, monday(today)).first("n")) >= rules.week)
      throw new Oops(`You've used all ${rules.week} power-ups for this week.`);
    const cost = priceOf(c, body.kind), has = async (day) => {
      const [p, s] = (await env.DB.batch([
        env.DB.prepare(`SELECT done FROM progress WHERE user = ? AND challenge = ? AND day = ?`).bind(me.id, c.id, day),
        env.DB.prepare(`SELECT 1 x FROM perks WHERE user = ? AND challenge = ? AND day = ? AND kind IN (${CARDS})`).bind(me.id, c.id, day),
      ])).map((r) => r.results[0]);
      return { done: !!p?.done, saved: !!s };
    };
    const ready = (kind) => env.DB.prepare(`SELECT 1 x FROM perks WHERE user = ? AND challenge = ? AND kind = ? AND status = 'on'`).bind(me.id, c.id, kind).first();
    if (body.kind === "skip") {
      if (!maySkip(c)) throw new Oops("There are no days off in this challenge.");
      const day = body.day === "tomorrow" ? addDays(today, 1) : today, at = await has(day);
      if (!isActive(c, day)) throw new Oops("The challenge is over by then.");
      if (isRest(c, day)) throw new Oops("That's already a rest day. Keep your tokens.");
      if (at.done) throw new Oops("You already finished that day. Keep your tokens.");
      if (at.saved) throw new Oops("You're already skipping that day.");
      await buy(env, me, c, today, cost, { kind: "skip", day });
    } else if (body.kind === "rescue") {
      const day = expired(c, today), at = day && (await has(day));
      if (!day || at.done || at.saved) throw new Oops("There's nothing to rescue right now.");
      await buy(env, me, c, today, cost, { kind: "rescue", day });
    } else if (body.kind === "light") {
      if (isRest(c, today)) throw new Oops("It's a rest day. Save this for a workout day.");
      if ((await has(today)).done) throw new Oops("You already finished today. Keep your tokens.");
      await buy(env, me, c, today, cost, { kind: "light", day: today });
    } else if (body.kind === "guard") {
      if (!playRules(c).sab) throw new Oops("Nobody can sabotage you in this challenge.");
      if (await ready("guard")) throw new Oops("You already have an umbrella ready.");
      await buy(env, me, c, today, cost, { kind: "guard", day: today, data: crypto.randomUUID() });
    }
  },

  // Sabotage, aimed at someone in the same challenge.
  async prank({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id), rules = playRules(c);
    if (!c.daily || !rules.sab || !tokenRules(c).on || !Object.hasOwn(SABOTAGE, body.kind) || !rules.sabs.includes(body.kind)) throw new Oops("That's switched off in this challenge.");
    const who = (await circle(env, c)).find((p) => p.id === Number(body.who) && p.id !== me.id);
    if (!who) throw new Oops("Pick someone who is in this challenge.");
    if ((await hasBlocked(env, who.id, me.id)) || (await hasBlocked(env, me.id, who.id))) throw new Oops(`${who.name} is off limits.`);
    const day = localNow(who.tz).day, tag = `${body.kind}-${me.id}-${c.id}`;
    if (!isActive(c, day) || isRest(forUser(c, who.id), day)) throw new Oops(`${who.name} has the day off.`);
    const theirs = await env.DB.prepare(`SELECT (SELECT done FROM progress WHERE user = ?1 AND challenge = ?2 AND day = ?3) done, (SELECT 1 FROM perks WHERE user = ?1 AND challenge = ?2 AND day = ?3 AND kind = 'skip') skip,
        (SELECT COUNT(*) FROM perks WHERE kind IN ('heavy', 'fog', 'duck', 'horn') AND who = ?1 AND challenge = ?2 AND day = ?3) hits,
        (SELECT id FROM perks WHERE user = ?1 AND challenge = ?2 AND kind = 'guard' AND status = 'on') guard`).bind(who.id, c.id, day).first();
    if (theirs.done) throw new Oops(`${who.name} already finished today.`);
    if (theirs.skip) throw new Oops(`${who.name} is skipping today.`);
    if (theirs.hits >= rules.hits) throw new Oops(`${who.name} has been through enough today.`);
    const blocked = !!theirs.guard;
    await buy(env, me, c, today, priceOf(c, body.kind), { kind: body.kind, day, who: who.id, status: blocked ? "blocked" : "on", data: body.kind === "heavy" ? String(rules.heavy) : "" });
    if (blocked) await env.DB.prepare(`UPDATE perks SET status = 'used' WHERE id = ?`).bind(theirs.guard).run();
    const says = { heavy: ["added some weight 🧱", `Your goal in ${c.title} is ${rules.heavy}% higher today.`], fog: ["rolled in the fog 🌫️", `Good luck reading your numbers in ${c.title}.`], duck: ["swapped your flame 🦆", `It's a rubber duck until midnight in ${c.title}.`] }[body.kind];
    later(notify(env, [who.id], "n_dare", blocked ? { from: me.id, title: "Your umbrella held ☂️", body: `${me.name} tried to sabotage you in ${c.title}.`, tag } : { from: me.id, title: `${me.name} ${says[0]}`, body: says[1], tag }, c.id));
    return { blocked };
  },

  // A bet: whoever does the most today takes everything. Asking costs the stake, and so does joining.
  async bet({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id), rules = playRules(c), stake = Math.round(num(body.stake)), most = tokenRules(c).on ? rules.bet : 0;
    if (!c.daily || !rules.bets) throw new Oops("Bets are switched off in this challenge.");
    if (isRest(c, today)) throw new Oops("It's a rest day. Bet tomorrow.");
    if (!(stake >= Math.min(1, most) && stake <= most)) throw new Oops(most ? `Put in 1 to ${most} tokens.` : "This challenge has no tokens, so bets are just for bragging.");
    const want = Array.isArray(body.who) ? new Set(body.who.map(Number)) : null, off = new Set((await env.DB.prepare(`SELECT a + b - ?1 id FROM blocks WHERE ?1 IN (a, b)`).bind(me.id).all()).results.map((r) => r.id)), who = (await circle(env, c)).filter((p) => p.id !== me.id && !off.has(p.id) && (!want || want.has(p.id)) && localNow(p.tz).day === today && !isRest(forUser(c, p.id), today)).map((p) => p.id);
    if (!who.length) throw new Oops("Pick at least one person who can still join today.");
    const now = Date.now(), midnight = now + (1440 - minutes(localNow(me.tz).time)) * 60000, until = Math.min(Number(body.until) || midnight, midnight);
    if (until < now + 60000) throw new Oops("Leave them at least a few minutes to join.");
    const paid = `SELECT id FROM bets WHERE challenge = ?2 AND user = ?1 AND day = ?3 AND status = 'open'`;
    const [made] = await env.DB.batch([
      env.DB.prepare(`INSERT INTO bets (challenge, user, day, stake, until, asked) SELECT ?2, ?1, ?3, ?4, ?5, ?6 WHERE MAX(0, ${BALANCE}) >= ?4 AND NOT EXISTS (${paid}) AND (SELECT COUNT(*) FROM bets WHERE challenge = ?2 AND day = ?3) < 20`).bind(me.id, c.id, today, stake, until, `,${who.join(",")},`),
      env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) SELECT ?1, ?2, 'bet', CAST(b.id AS TEXT), ?3, -b.stake FROM bets b WHERE b.id IN (${paid})`).bind(me.id, c.id, today),
      env.DB.prepare(`INSERT OR IGNORE INTO bet_in SELECT id, ?1, 1 FROM bets WHERE id IN (${paid})`).bind(me.id, c.id, today),
    ]);
    if (!made.meta.changes) {
      if (await env.DB.prepare(paid).bind(me.id, c.id, today).first()) throw new Oops("You already have a bet running here today.");
      throw new Oops("You don't have that many tokens.");
    }
    later(notify(env, who, "n_dare", { from: me.id, title: `${me.name} started a bet`, body: (system) => `Who does the most ${inUnits(0, unitOn(c, today), system)[1]} in ${c.title} today? ${stake ? `${plural(stake, "token")} to join, winner takes all.` : "Just for bragging."}`, tag: `bet-${c.id}` }, c.id));
  },
  async "bet/answer"({ env, me, today, body, later }) {
    const b = await env.DB.prepare(`SELECT * FROM bets WHERE id = ? AND status = 'open' AND asked LIKE '%,' || ? || ',%'`).bind(Number(body.id) || 0, String(me.id)).first();
    if (!b || b.day !== today || b.until <= Date.now()) throw new Oops("It's too late to join this bet.", 404);
    const c = await findChallenge(env, me, today, b.challenge);
    if (body.yes && isRest(c, today)) throw new Oops("You have the day off.");
    if (!body.yes) { await env.DB.prepare(`INSERT OR IGNORE INTO bet_in VALUES (?, ?, 0)`).bind(b.id, me.id).run(); return; }
    const [paid] = await env.DB.batch([
      env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) SELECT ?1, ?2, 'bet', ?3, ?4, -?5 WHERE MAX(0, ${BALANCE}) >= ?5 AND EXISTS (SELECT 1 FROM bets WHERE id = CAST(?3 AS INTEGER) AND status = 'open')`).bind(me.id, c.id, String(b.id), today, b.stake),
      env.DB.prepare(`INSERT INTO bet_in SELECT ?1, ?2, 1 WHERE EXISTS (SELECT 1 FROM ledger WHERE user = ?2 AND challenge = ?3 AND kind = 'bet' AND ref = CAST(CAST(?1 AS INTEGER) AS TEXT)) ON CONFLICT DO UPDATE SET yes = 1`).bind(b.id, me.id, c.id),
    ]);
    if (!paid.meta.changes) {
      if (await env.DB.prepare(`SELECT 1 x FROM bet_in WHERE bet = ? AND user = ? AND yes = 1`).bind(b.id, me.id).first()) return;
      throw new Oops(`You need ${plural(b.stake, "token")} to join.`);
    }
    later(notify(env, [b.user], "n_dare", { from: me.id, title: `${me.name} took your bet`, body: (system) => `Most ${inUnits(0, unitOn(c, today), system)[1]} in ${c.title} by midnight wins.`, tag: `bet-${b.id}-${me.id}` }, c.id));
  },

  // The extra exercise some challenges have every day.
  async bonus({ env, me, today, body }) {
    const c = await findChallenge(env, me, today, body.id), rules = tokenRules(c), work = [];
    if (isRest(c, today) || !bonusOn(c, today)) throw new Oops("There's no bonus exercise today.");
    if (!body.done) {
      await env.DB.batch([
        env.DB.prepare(`DELETE FROM perks WHERE user = ? AND challenge = ? AND kind = 'bonus' AND day = ?`).bind(me.id, c.id, today),
        env.DB.prepare(`DELETE FROM ledger WHERE user = ?1 AND challenge = ?2 AND kind = 'bonus' AND ref = ?3 AND ${BALANCE} >= amount`).bind(me.id, c.id, today),
        env.DB.prepare(`DELETE FROM xp WHERE user = ?1 AND kind = 'bonus' AND ref = ?2 AND NOT EXISTS (SELECT 1 FROM perks WHERE user = ?1 AND kind = 'bonus' AND day = ?2)`).bind(me.id, today),
      ]);
      return { tokens: 0, xp: 0, achievements: [] };
    }
    work.push(env.DB.prepare(`INSERT OR IGNORE INTO perks (ref, user, challenge, kind, day) VALUES (?, ?, ?, 'bonus', ?)`).bind(crypto.randomUUID(), me.id, c.id, today),
      env.DB.prepare(`INSERT OR IGNORE INTO xp VALUES (?1, 'bonus', ?2, ?2, ?3)`).bind(me.id, today, XP.bonus),
      env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) SELECT ?1, ?2, 'bonus', ?3, ?3, MIN(?4, MAX(0, ?5 - ${BALANCE}))`).bind(me.id, c.id, today, rules.on ? rules.gift : 0, rules.max || 1e6));
    const [, xp, paid] = await env.DB.batch(work);
    const tokens = paid.meta.changes ? await env.DB.prepare(`SELECT amount FROM ledger WHERE user = ? AND challenge = ? AND kind = 'bonus' AND ref = ?`).bind(me.id, c.id, today).first("amount") : 0;
    return { tokens, xp: xp.meta.changes ? XP.bonus : 0, achievements: await award(env, me, today, { best: me.streak }) };
  },

  // ---- Leaderboards and stats ----
  async board({ env, me, today, body }) {
    const people = PEOPLE, start = addDays(monday(today), -36), oldest = addDays(today, -740);
    const from = /^\d{4}-\d\d-\d\d$/.test(body.from) && body.from < start ? (body.from > oldest ? body.from : oldest) : start;
    const [xp, xpDays, totals, days, tokens, zones, titles, since] = (await env.DB.batch([
      env.DB.prepare(`SELECT user, SUM(amount) points FROM xp WHERE user IN ${people} GROUP BY user`).bind(me.id),
      env.DB.prepare(`SELECT user, day, SUM(amount) points FROM xp WHERE user IN ${people} AND day >= ?2 GROUP BY user, day`).bind(me.id, from),
      env.DB.prepare(`SELECT user, challenge, SUM(amount) amount, SUM(done) finishes FROM progress WHERE ${SHARED} GROUP BY user, challenge`).bind(me.id),
      env.DB.prepare(`SELECT user, challenge, day, amount, done finishes FROM progress WHERE ${SHARED} AND day >= ?2`).bind(me.id, from),
      env.DB.prepare(`SELECT user, challenge, SUM(amount) n FROM ledger WHERE ${SHARED} GROUP BY user, challenge`).bind(me.id),
      env.DB.prepare(`SELECT id, tz FROM users WHERE id IN ${people}`).bind(me.id),
      env.DB.prepare(`SELECT id, title, unit, icon, random, tokens FROM challenges WHERE ${MINE} AND removed = 0 ORDER BY ended != '', id DESC LIMIT 40`).bind(me.id),
      env.DB.prepare(`SELECT MIN(day) day FROM xp WHERE user IN ${people}`).bind(me.id),
    ])).map((r) => r.results);
    return { from, first: since[0].day ?? today, xp, xpDays, totals, days, tokens, challenges: titles.map(({ tokens, ...c }) => ({ ...c, tokens: !!tokenRules({ tokens }).on })), today: Object.fromEntries(zones.map((u) => [u.id, u.id === me.id ? today : localNow(u.tz).day])) };
  },

  async profile({ env, me, today, body }) {
    const id = Number(body.id) || me.id;
    if (id !== me.id && !(await isFriend(env, me.id, id))) throw new Oops("You're not connected with this person.", 404);
    const [waits, tz, got, events] = (await env.DB.batch([
      env.DB.prepare(`SELECT challenge FROM waits WHERE user = ?`).bind(me.id),
      env.DB.prepare(`SELECT tz FROM users WHERE id = ?`).bind(id),
      env.DB.prepare(`SELECT kind, ref FROM xp WHERE user = ? AND kind IN ('ach', 'medal') ORDER BY ref`).bind(id),
      env.DB.prepare(`SELECT challenge, user FROM joins WHERE user IN (?, ?) AND challenge IN ${EVENTS}`).bind(id, me.id),
    ])).map((r) => r.results), now = id === me.id ? today : localNow(tz[0].tz).day, waiting = new Set(waits.map((w) => w.challenge));
    const [s, { flames, best, days }] = await Promise.all([stats(env, id, tz[0].tz), streaks(env, id, now)]);
    for (const { c } of flames) if (isEvent(c)) c.members = `,${events.filter((j) => j.challenge === c.id).map((j) => j.user).join(",")},`;
    // Running challenges they're still in. Ones I'm not in only show up if the challenge allows it.
    const seen = flames.filter(({ c, ...f }) => f.daily && f.open && !c.shared && invited(c, id) && (invited(c, me.id) || (permsOf(c).find !== "no" && !closed(c, me, today)))).sort((a, b) => b.now - a.now || b.best - a.best).slice(0, 60);
    return { finishes: s.finishes, wins: s.wins, best, days, achievements: got.filter((g) => g.kind === "ach").map((g) => g.ref).filter((x) => id === me.id || x !== "shame"), medals: got.filter((g) => g.kind === "medal").map((g) => g.ref), ...(id === me.id && { gear: gearOf({ ...s, best }) }),
      flames: seen.map(({ c, ...f }) => ({ ...f, color: c.color, random: c.random, where: invited(c, me.id) ? "in" : waiting.has(c.id) ? "waiting" : isFull(c) ? "full" : c.asked.includes(`,${me.id},`) ? "open" : permsOf(c).find })) };
  },

  // The three characters. Locked gear can only stay if it was already saved.
  async "me/char"({ env, me, today, body }) {
    const now = slotsOf(me), want = (Array.isArray(body.slots) ? body.slots.slice(0, 3) : []).map((x) => (goodChar(x) ? charText(charOf(x)) : x)), slot = [0, 1, 2].includes(Number(body.slot)) ? Number(body.slot) : me.slot, base = slotsOf({ id: me.id });
    if (want.length !== 3 || !want.every(goodChar)) throw new Oops("That character couldn't be saved. Close RepQuest and open it again.");
    const changed = want.filter((x, i) => x !== now[i]);
    if (changed.some((x) => lockedGear(x, gearOf({})).length)) {
      const [s, { best }] = await Promise.all([stats(env, me.id, me.tz), streaks(env, me.id, today)]), worn = now.flatMap((x) => lockedGear(x, [])), have = gearOf({ ...s, best });
      const no = changed.flatMap((x) => lockedGear(x, have)).find((g) => !worn.includes(g));
      if (no) throw new Oops(`${no[0]}: ${no[1].toLowerCase()} to unlock it.`);
    }
    await env.DB.prepare(`UPDATE users SET chars = ?, slot = ? WHERE id = ?`).bind(want.map((x, i) => (x === base[i] ? "" : x)).join("|"), slot, me.id).run();
    return { achievements: await award(env, me, today, { best: me.streak }) };
  },

  async "me/save"({ env, me, body }) {
    const name = text(body.name, 24, "your name"), nick = nickname(body.nick, me.nick), bio = String(body.bio ?? "").trim().replace(/\s+/g, " ").slice(0, 160);
    if (name !== me.full) decent(name, "your name");
    if (bio !== me.bio) decent(bio, "your bio");
    const at = level((await env.DB.prepare(`SELECT COALESCE(SUM(amount), 0) n FROM xp WHERE user = ?`).bind(me.id).first("n"))).n;
    const pick = (list, want, now, normal) => {
      const next = lookOf(list, want, normal);
      if (next.style !== lookOf(list, now, normal).style && list[next.style][1] > at) throw new Oops(`${list[next.style][0]} unlocks at level ${list[next.style][1]}.`);
      return `${next.style}-${next.color}`;
    };
    const banner = pick(BANNERS, body.banner ?? me.banner, me.banner, "plain"), frame = pick(FRAMES, body.frame ?? me.frame, me.frame, "none");
    let avatar = body.photo === "none" ? "" : me.avatar; // no photo: the character is the small picture too
    const photo = body.photo === "none" ? "" : body.photo || "";
    if (photo) {
      if (typeof photo !== "string" || photo.length > 150000 || !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(photo)) throw new Oops("That picture couldn't be used. Try another one.");
      avatar = `p${Date.now()}`; // a new number tells phones to fetch the new picture
    }
    try {
      await env.DB.batch([
        env.DB.prepare(`UPDATE users SET name = ?, nick = ?, nick_key = ?, bio = ?, avatar = ?, banner = ?, frame = ? WHERE id = ?`).bind(name, nick, nickKey(nick), bio, avatar, banner, frame, me.id),
        ...(photo ? [env.DB.prepare(`INSERT OR REPLACE INTO photos VALUES (?, ?)`).bind(me.id, photo)] : avatar[0] !== "p" ? [env.DB.prepare(`DELETE FROM photos WHERE user = ?`).bind(me.id)] : []),
      ]);
    } catch (e) { throw taken(e); }
  },

  async photo({ env, me, body }) {
    const id = Number(body.id) || 0;
    if (id !== me.id && !(await isFriend(env, me.id, id)) && !(await together(env, me.id, id, body.code)) && !(await env.DB.prepare(`SELECT 1 x FROM requests WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)`).bind(me.id, id).first())) throw new Oops("Not found", 404);
    return { data: (await env.DB.prepare(`SELECT data FROM photos WHERE user = ?`).bind(id).first("data")) ?? "" };
  },

  // ---- Messages. Phones lock them before sending, so all that's stored here is unreadable ----
  async chat({ env, me, body }) {
    const id = Number(body.id) || 0;
    if (!(await isFriend(env, me.id, id))) throw new Oops("You can only message friends.", 404);
    const [list, gone, them] = (await env.DB.batch([
      env.DB.prepare(`SELECT id, a, at, kind, ref, text FROM (SELECT * FROM messages WHERE a = ?1 AND b = ?2 AND id > ?3
        UNION ALL SELECT * FROM messages WHERE a = ?2 AND b = ?1 AND id > ?3) WHERE kind != 'gone' ORDER BY id DESC LIMIT 100`).bind(me.id, id, Number(body.after) || 0),
      env.DB.prepare(`SELECT id FROM messages WHERE kind = 'gone' AND ((a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)) ORDER BY id DESC LIMIT 50`).bind(me.id, id),
      env.DB.prepare(`SELECT u.pub, COALESCE((SELECT seen FROM friends WHERE a = ?2 AND b = ?1), 0) seen FROM users u WHERE u.id = ?2`).bind(me.id, id),
    ])).map((r) => r.results);
    if (list.length) await env.DB.prepare(`UPDATE friends SET seen = MAX(seen, ?) WHERE a = ? AND b = ?`).bind(list[0].id, me.id, id).run();
    return { messages: list.reverse().map(({ a, ...m }) => ({ ...m, mine: a === me.id })), gone: gone.map((g) => g.id), pub: them[0].pub, seen: them[0].seen };
  },

  // re: the message this one answers. on: the message this is a reaction to. A new reaction replaces the old one, and none takes it away.
  async message({ env, me, body, later }) {
    const id = Number(body.id) || 0, about = Number(body.re || body.on) || 0;
    if (!(await isFriend(env, me.id, id))) throw new Oops("You can only message friends.", 404);
    if (about && !(await env.DB.prepare(`SELECT 1 x FROM messages WHERE id = ?3 AND kind IN ('msg', 'brag') AND ((a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1))`).bind(me.id, id, about).first())) throw new Oops("That message is gone.", 404);
    const words = body.none ? "" : await sealed(env, me, id, body);
    await calm(env, me);
    const add = env.DB.prepare(`INSERT INTO messages (a, b, at, kind, ref, text) VALUES (?, ?, ?, ?, ?, ?)`).bind(me.id, id, Date.now(), body.on ? "react" : "msg", about ? String(about) : "", words);
    if (body.on) { await env.DB.batch([env.DB.prepare(`UPDATE messages SET kind = 'gone', text = '' WHERE a = ? AND b = ? AND kind = 'react' AND ref = ?`).bind(me.id, id, String(about)), ...(body.none ? [] : [add])]); return; }
    if (!words) throw new Oops("Write something first.");
    await add.run();
    later(notify(env, [id], "n_message", { from: me.id, title: me.name, body: "Sent you a message", tag: `chat-${me.id}`, url: `/?chat=${me.id}` }));
  },

  async "message/delete"({ env, me, body }) {
    await env.DB.prepare(`UPDATE messages SET kind = 'gone', text = '' WHERE id = ? AND a = ?`).bind(Number(body.id) || 0, me.id).run();
  },

  // How much I have to do with each friend, for suggesting who to brag to: messages, bets and sabotage from the last 60 days. Only I see this.
  async close({ env, me }) {
    const since = Date.now() - 60 * 864e5, day = new Date(since).toISOString().slice(0, 10), mine = `(SELECT b FROM friends WHERE a = ?1)`;
    const { results } = await env.DB.prepare(`SELECT id, SUM(n) n FROM (
      SELECT b id, COUNT(*) n FROM messages WHERE a = ?1 AND b IN ${mine} AND at > ?2 GROUP BY b
      UNION ALL SELECT a, COUNT(*) FROM messages WHERE b = ?1 AND a IN ${mine} AND at > ?2 GROUP BY a
      UNION ALL SELECT who, 3 * COUNT(*) FROM perks WHERE user = ?1 AND who IN ${mine} AND day >= ?3 GROUP BY who
      UNION ALL SELECT o.user, 3 * COUNT(*) FROM bet_in i JOIN bets b ON b.id = i.bet AND b.day >= ?3 JOIN bet_in o ON o.bet = i.bet AND o.yes = 1 WHERE i.user = ?1 AND i.yes = 1 AND o.user IN ${mine} GROUP BY o.user) GROUP BY id`).bind(me.id, since, day).all();
    return { close: Object.fromEntries(results.map((r) => [r.id, r.n])) };
  },

  // For people who haven't finished yet, or who finished with less.
  async brag({ env, me, today, body, later }) {
    const id = Number(body.id) || 0, words = await sealed(env, me, id, body);
    const c = await findChallenge(env, me, today, body.challenge), them = (await circle(env, c)).find((p) => p.id === id);
    if (isEvent(c)) throw new Oops("There's no bragging in the global event.");
    if (!them || id === me.id) throw new Oops("They aren't in this challenge.");
    const day = localNow(them.tz).day, on = (user, day) => env.DB.prepare(`SELECT amount, done FROM progress WHERE user = ? AND challenge = ? AND day = ?`).bind(user, c.id, day).first(), [mine, theirs] = await Promise.all([on(me.id, today), on(id, day)]);
    if (!mine?.done) throw new Oops("Finish yours first, then brag.");
    if (isRest(forUser(c, id), day)) throw new Oops(`${them.name} has the day off. Let them rest.`);
    if (theirs?.done && theirs.amount >= mine.amount) throw new Oops(theirs.amount > mine.amount ? `${them.name} did more than you today.` : `${them.name} did just as much.`);
    await calm(env, me);
    const sent = await env.DB.prepare(`INSERT INTO messages (a, b, at, kind, ref, text) SELECT ?1, ?2, ?3, 'brag', ?4, ?5
      WHERE NOT EXISTS (SELECT 1 FROM messages WHERE a = ?1 AND b = ?2 AND ref = ?4)`).bind(me.id, id, Date.now(), `${c.id}:${today}`, words).run();
    if (!sent.meta.changes) throw new Oops("One brag per person a day in each challenge. Save some for tomorrow.");
    later(notify(env, [id], "n_brag", { from: me.id, title: `${me.name} is bragging 😏`, body: theirs?.done ? `They did more than you in ${c.title}. Open it if you dare.` : `They finished ${c.title}. Open it if you dare.`, tag: `chat-${me.id}`, url: `/?chat=${me.id}` }, c.id));
  },

  // Sets up chat keys on an account that has none, or hands the locked ones to a phone that knows the password.
  async "chat/keys"({ env, me, body }) {
    if (!same((await lock(body.key, me.salt)).pass, me.pass)) throw new Oops("That's not your password.", 403);
    if (me.pub && !body.replace) return { pub: me.pub, vault: me.vault };
    if (!body.pub) return { pub: "", vault: "" };
    const { pub, vault } = chatKeys(body);
    await env.DB.prepare(`UPDATE users SET pub = ?, vault = ? WHERE id = ?`).bind(pub, vault, me.id).run();
    return { pub, vault };
  },

  // ---- Friends ----
  // Asks someone to be friends, by code or nickname. If they already asked you, that's a yes.
  async friend({ env, me, today, body, later }) {
    const typed = String(body.code ?? "").trim(), id = Number(body.id) || 0;
    // Someone from a shared challenge can be asked without knowing their code.
    const other = id && (await together(env, me.id, id)) ? await env.DB.prepare(`SELECT u.id, ${NAME} name FROM users u WHERE u.id = ?`).bind(id).first() : await env.DB.prepare(`SELECT u.id, ${NAME} name FROM users u WHERE u.code = ?1 OR (u.nick_key != '' AND u.nick_key = ?2 AND u.findable = 1) ORDER BY u.code = ?1 DESC LIMIT 1`).bind(clean(typed), nickKey(typed.replace(/^@/, ""))).first();
    if (!other || (await hasBlocked(env, other.id, me.id))) throw new Oops("Nobody has that code or nickname. Check it and try again.", 404); // a blocked person can't tell that they are
    if (await hasBlocked(env, me.id, other.id)) throw new Oops(`You blocked ${other.name}. Unblock them in Settings first.`);
    if (other.id === me.id) throw new Oops("That's you. Send your code to a friend instead.");
    if (await isFriend(env, me.id, other.id)) throw new Oops(`You and ${other.name} are already friends.`);
    if (await env.DB.prepare(`SELECT 1 x FROM requests WHERE a = ? AND b = ?`).bind(other.id, me.id).first()) { await connect(env, me, other.id, today); later(greet(env, me, other.id)); return { name: other.name, friends: true }; }
    if ((await env.DB.prepare(`SELECT COUNT(*) n FROM requests WHERE a = ?`).bind(me.id).first("n")) >= 20) throw new Oops("You have 20 requests waiting already.");
    const wait = resting(await noFor(env, `f:${me.id}:${other.id}`), 30, 180);
    if (wait) throw new Oops(`${other.name} isn't taking a request from you right now. They can still send you one.`);
    await limit(env, `friend:${me.id}`, 20, 24, "That's a lot of requests for one day. Try again tomorrow.");
    const added = await env.DB.prepare(`INSERT OR IGNORE INTO requests VALUES (?, ?, ?)`).bind(me.id, other.id, Date.now()).run();
    // The phone buzzes once a week at most for the same person, and five times a day for everyone together. The rest waits quietly in the app.
    if (added.meta.changes && (await within(env, `ask:${me.id}:${other.id}`, 1, 168)) && (await within(env, `asked:${other.id}`, 5, 24))) later(notify(env, [other.id], "n_invite", { from: me.id, title: `${me.name} wants to be friends`, body: "Open RepQuest to answer.", tag: `friend-${me.id}`, url: "/?tab=friends" }));
    return { name: other.name, friends: false };
  },

  async "friend/answer"({ env, me, today, body, later }) {
    const id = Number(body.id) || 0;
    if (!(await env.DB.prepare(`SELECT 1 x FROM requests WHERE a = ? AND b = ?`).bind(id, me.id).first())) throw new Oops("That request is gone.", 404);
    if (!body.accept) { await sayNo(env, `f:${id}:${me.id}`); await env.DB.prepare(`DELETE FROM requests WHERE a = ? AND b = ?`).bind(id, me.id).run(); return; }
    await connect(env, me, id, today);
    later(greet(env, me, id));
    return { achievements: await award(env, me, today, { best: me.streak }) };
  },

  async "friend/cancel"({ env, me, body }) {
    await env.DB.prepare(`DELETE FROM requests WHERE a = ? AND b = ?`).bind(me.id, Number(body.id) || 0).run();
  },

  async "friend/remove"({ env, me, today, body }) { await part(env, me, Number(body.id) || 0, today); },
  // Muted friends stay friends. They just can't make the phone buzz.
  async "friend/mute"({ env, me, body }) {
    await env.DB.prepare(`UPDATE friends SET mute = ? WHERE a = ? AND b = ?`).bind(body.on ? 1 : 0, me.id, Number(body.id) || 0).run();
  },
  // Blocking ends everything between two people, and the other one isn't told. In someone else's challenge both keep going, but can't bet with, sabotage or message each other.
  async block({ env, me, today, body }) {
    const id = Number(body.id) || 0;
    if (!body.on) { await env.DB.prepare(`DELETE FROM blocks WHERE a = ? AND b = ?`).bind(me.id, id).run(); return; }
    const them = id !== me.id && (await env.DB.prepare(`SELECT 1 x FROM friends WHERE a = ?1 AND b = ?2 UNION SELECT 1 FROM requests WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)`).bind(me.id, id).first() || await together(env, me.id, id));
    if (!them) throw new Oops("You can only block someone you've had something to do with.", 404);
    if ((await env.DB.prepare(`SELECT COUNT(*) n FROM blocks WHERE a = ?`).bind(me.id).first("n")) >= 200) throw new Oops("You've blocked 200 people. Unblock someone first.");
    await env.DB.batch([
      env.DB.prepare(`INSERT OR IGNORE INTO blocks VALUES (?, ?, ?)`).bind(me.id, id, Date.now()),
      env.DB.prepare(`DELETE FROM requests WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)`).bind(me.id, id),
      env.DB.prepare(`DELETE FROM waits WHERE (user = ?1 AND challenge IN (SELECT id FROM challenges WHERE owner = ?2)) OR (user = ?2 AND challenge IN (SELECT id FROM challenges WHERE owner = ?1))`).bind(me.id, id),
    ]);
    await part(env, me, id, today);
  },

  // ---- The chat of a challenge. Everyone in it only talks to their own friends: the phone locks a copy for each of them, and the others don't even see that something was said ----
  async room({ env, me, today, body }) {
    const c = await findChallenge(env, me, today, body.id, true), after = Number(body.after) || 0;
    if (isEvent(c)) throw new Oops("The global event has no chat.");
    const [list, gone] = (await env.DB.batch([
      env.DB.prepare(`SELECT id, user, at, json_extract(box, ?4) text FROM room WHERE challenge = ?2 AND id > ?3 AND user IN ${PEOPLE} AND json_extract(box, ?4) IS NOT NULL ORDER BY id DESC LIMIT 100`).bind(me.id, c.id, after, `$."${Number(me.id)}"`),
      env.DB.prepare(`SELECT id FROM room WHERE challenge = ? AND box = '{}' ORDER BY id DESC LIMIT 50`).bind(c.id),
    ])).map((r) => r.results);
    if (list.length) await env.DB.prepare(`INSERT INTO prefs (user, challenge, room) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET room = MAX(room, excluded.room)`).bind(me.id, c.id, list[0].id).run();
    return { messages: list.reverse(), gone: gone.map((g) => g.id) };
  },
  // to: { id: { pub, text } }, one for each friend in the challenge and one for myself.
  async "room/send"({ env, me, today, body, later }) {
    const c = await findChallenge(env, me, today, body.id, true);
    if (isEvent(c)) throw new Oops("The global event has no chat.");
    const { results: near } = await env.DB.prepare(`SELECT u.id, u.pub FROM users u WHERE u.pub != '' AND u.id IN ${PEOPLE} AND u.id IN (SELECT value FROM json_each(?2))`).bind(me.id, JSON.stringify([c.owner, ...idList(c.members)])).all();
    const box = {}, to = body.to && typeof body.to === "object" ? body.to : {};
    for (const { id, pub } of near) {
      const copy = Object.hasOwn(to, id) ? to[id] : null;
      if (!copy || copy.pub !== pub) throw new Oops("Someone's chat key just changed. Send it again.", 409);
      if (!LOCKED.test(copy.text)) throw new Oops("That message couldn't be sent. Close RepQuest and open it again.");
      box[id] = copy.text;
    }
    if (near.length < 2 || !box[me.id]) throw new Oops("None of your friends in this challenge can read messages yet.");
    await limit(env, `room:${me.id}`, 20, 1 / 60, "Slow down a little. Try again in a minute.");
    await env.DB.prepare(`INSERT INTO room (challenge, user, at, box) VALUES (?, ?, ?, ?)`).bind(c.id, me.id, Date.now(), JSON.stringify(box)).run();
    later(notify(env, near.map((p) => p.id).filter((id) => id !== me.id), "n_message", { from: me.id, title: c.title, body: `${me.name} sent a message`, tag: `room-${c.id}`, url: `/?room=${c.id}` }, c.id));
  },
  async "room/delete"({ env, me, body }) { await env.DB.prepare(`UPDATE room SET box = '{}' WHERE id = ? AND user = ?`).bind(Number(body.id) || 0, me.id).run(); },

  // ---- The bell: what friends have been up to. Only friends, and only in challenges we're both in ----
  async news({ env, me }) {
    const [list, claps] = (await env.DB.batch([
      env.DB.prepare(`SELECT n.* FROM news n WHERE ${NEWS} ORDER BY n.id DESC LIMIT 60`).bind(me.id),
      env.DB.prepare(`SELECT c.news, c.user, c.x FROM claps c WHERE c.news IN (SELECT n.id FROM news n WHERE ${NEWS} ORDER BY n.id DESC LIMIT 60) AND c.user IN ${PEOPLE}`).bind(me.id),
    ])).map((r) => r.results), top = list[0]?.id ?? 0;
    if (top > me.news) await env.DB.prepare(`UPDATE users SET news = ? WHERE id = ?`).bind(top, me.id).run();
    return { seen: me.news, list: list.map((n) => ({ id: n.id, user: n.user, challenge: n.challenge, kind: n.kind, at: n.at, ...JSON.parse(n.data), claps: claps.filter((c) => c.news === n.id).map(({ user, x }) => ({ user, x })) })) };
  },
  async clap({ env, me, body }) {
    const id = Number(body.id) || 0;
    if (!(await env.DB.prepare(`SELECT 1 x FROM news n WHERE n.id = ?2 AND n.who = 0 AND n.user != ?1 AND ${NEWS}`).bind(me.id, id).first())) throw new Oops("That's gone by now.", 404);
    await (CLAPS.includes(body.x) ? env.DB.prepare(`INSERT OR REPLACE INTO claps VALUES (?, ?, ?)`).bind(id, me.id, body.x) : env.DB.prepare(`DELETE FROM claps WHERE news = ? AND user = ?`).bind(id, me.id)).run();
  },

  // ---- The calendar: a month of someone's days. Friends only see challenges they're in too, and nothing that was left out ----
  async calendar({ env, me, body }) {
    const id = Number(body.id) || me.id, mine = id === me.id, month = /^\d{4}-\d\d$/.test(body.month) ? body.month : localNow(me.tz).day.slice(0, 7);
    if (!mine && !(await isFriend(env, me.id, id))) throw new Oops("You're not connected with this person.", 404);
    const cal = mine ? me.cal : await env.DB.prepare(`SELECT cal FROM users WHERE id = ?`).bind(id).first("cal"), hide = cal === "off" ? [] : idList(cal);
    if (cal === "off" && !mine) return { off: true, hide: [], all: [], days: [] };
    const see = mine ? `removed = 0 AND ?1 = ?1` : `removed = 0 AND ${MINE}`;
    const [all, days, extra] = (await env.DB.batch([
      env.DB.prepare(`SELECT * FROM challenges WHERE id IN (SELECT challenge FROM progress WHERE user = ?2) AND ${see} ORDER BY id DESC LIMIT 100`).bind(me.id, id),
      env.DB.prepare(`SELECT challenge, day, amount, goal, done, unit FROM progress WHERE user = ? AND day LIKE ? || '-%' AND amount > 0 ORDER BY day, challenge`).bind(id, month),
      env.DB.prepare(`SELECT challenge, day, kind FROM perks WHERE user = ? AND day LIKE ? || '-%' AND kind IN ('bonus', 'skip', 'rescue')`).bind(id, month),
    ])).map((r) => r.results), seen = new Map(all.filter((c) => mine || !hide.includes(c.id)).map((c) => [c.id, c]));
    return { month, hide: mine ? hide : [], off: cal === "off", all: [...seen.values()].map((c) => ({ id: c.id, title: c.title, icon: c.icon, color: c.color, random: c.random })),
      days: days.filter((d) => seen.has(d.challenge)).map((d) => { const c = seen.get(d.challenge); return { ...d, unit: d.unit || unitOn(c, d.day), goal: d.goal || goalOn(c, d.day), ...(c.random && { name: surprise(c, d.day).name }), bonus: extra.some((x) => x.kind === "bonus" && x.challenge === d.challenge && x.day === d.day) }; }) };
  },
  async "calendar/set"({ env, me, body }) {
    const hide = Array.isArray(body.hide) ? [...new Set(body.hide.map(Number))].filter((n) => Number.isInteger(n) && n > 0).slice(0, 200) : [];
    await env.DB.prepare(`UPDATE users SET cal = ? WHERE id = ?`).bind(body.off ? "off" : hide.length ? `,${hide.join(",")},` : "", me.id).run();
  },

  async settings({ env, me, body }) {
    const at = isTime(body.remindAt) ? body.remindAt : me.remind_at, last = isTime(body.streakAt) ? body.streakAt : me.streak_at;
    const flag = (key, column) => (key in body ? (body[key] ? 1 : 0) : me[column]);
    await env.DB.prepare(`UPDATE users SET remind_at = ?, last_remind = ?, streak_at = ?, last_streak = ?, n_friend = ?, n_remind = ?, n_streak = ?,
      n_message = ?, n_brag = ?, n_break = ?, n_week = ?, n_dare = ?, n_invite = ?, units = ?, clock = ?, findable = ? WHERE id = ?`)
      .bind(at, at === me.remind_at ? me.last_remind : "", last, last === me.streak_at ? me.last_streak : "",
        flag("nFriend", "n_friend"), flag("nRemind", "n_remind"), flag("nStreak", "n_streak"), flag("nMessage", "n_message"),
        flag("nBrag", "n_brag"), flag("nBreak", "n_break"), flag("nWeek", "n_week"), flag("nDare", "n_dare"), flag("nInvite", "n_invite"), ["metric", "imperial"].includes(body.units) ? body.units : me.units, [12, 24].includes(Number(body.clock)) ? Number(body.clock) : me.clock, flag("findable", "findable"), me.id).run();
  },
  // The tour at the start is over, or was skipped.
  async toured({ env, me }) { await env.DB.prepare(`UPDATE users SET toured = 1 WHERE id = ?`).bind(me.id).run(); },

  // "In an hour" on a reminder.
  async snooze({ env, me }) {
    await env.DB.prepare(`UPDATE users SET snooze = ? WHERE id = ?`).bind(Date.now() + 36e5, me.id).run();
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
    const { salt, pass } = await lock(body.key), token = randomCode(20), { pub, vault } = chatKeys(body);
    await env.DB.batch([
      env.DB.prepare(`UPDATE users SET pass = ?, salt = ?, pub = ?, vault = ? WHERE id = ?`).bind(pass, salt, pub, vault, me.id),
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
      `DELETE FROM xp WHERE user = ?1`, `DELETE FROM requests WHERE a = ?1 OR b = ?1`, `DELETE FROM prefs WHERE user = ?1`, `DELETE FROM edits WHERE by = ?1`, `DELETE FROM bet_in WHERE user = ?1`, `DELETE FROM waits WHERE user = ?1`,
      `DELETE FROM blocks WHERE a = ?1 OR b = ?1`, `DELETE FROM claps WHERE user = ?1 OR news IN (SELECT id FROM news WHERE user = ?1)`, `DELETE FROM news WHERE user = ?1 OR who = ?1`, `DELETE FROM room WHERE user = ?1`, `DELETE FROM noes WHERE k LIKE '%:' || CAST(?1 AS INTEGER) OR k LIKE 'f:' || CAST(?1 AS INTEGER) || ':%'`,
      `UPDATE challenges SET ${["members", "asked", "admins", "blocked"].map((k) => `${k} = replace(${k}, ',' || CAST(?1 AS INTEGER) || ',', ',')`).join(", ")} WHERE (members || asked || admins || blocked) LIKE '%,' || CAST(?1 AS INTEGER) || ',%'`,
      `UPDATE weeks SET winner = CASE WHEN winner = ?1 THEN 0 ELSE winner END, loser = CASE WHEN loser = ?1 THEN 0 ELSE loser END WHERE ?1 IN (winner, loser)`,
      `UPDATE weeks SET team = replace(team, ',' || CAST(?1 AS INTEGER) || ',', ',') WHERE team LIKE '%,' || CAST(?1 AS INTEGER) || ',%'`,
      `UPDATE challenges SET owner = 0, removed = 1, title = 'Old challenge', stake = '', members = ',', asked = '', link = '', link_mode = '' WHERE owner = ?1`,
      `UPDATE challenges SET pauses = (SELECT CASE WHEN COUNT(*) = 0 THEN '' ELSE json_group_array(json(value)) END FROM json_each(challenges.pauses) WHERE COALESCE(json_extract(value, '$.who'), 0) != ?1) WHERE pauses LIKE '%"who":' || CAST(?1 AS INTEGER) || '}%'`,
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
const taken = (e) => (/nick/i.test(e.message) ? new Oops("That nickname is taken. Try another one.") : /UNIQUE/i.test(e.message) ? new Oops("That username is taken. Try another one.") : e);
// Nicknames can use letters from any language. "Mia" and "mia" count as the same one.
const nickKey = (s) => String(s ?? "").normalize("NFKC").toLowerCase();
function nickname(v, old = "") {
  const s = String(v ?? "").normalize("NFKC").trim();
  if (!/^[\p{L}\p{N}_.]{3,16}$/u.test(s)) throw new Oops("Nicknames are 3 to 16 letters, numbers, dots or underscores.");
  return s === old ? s : decent(s, "your nickname"); // everyone sees this one
}
// People from before nicknames get one made from their name, and can change it.
async function giveNick(env, me) {
  const plain = me.name.normalize("NFKC").replace(/[^\p{L}\p{N}_.]/gu, "").slice(0, 12), base = (rude(plain) ? "player" : plain || "player").padEnd(3, "_");
  for (const nick of [base, ...Array.from({ length: 5 }, () => base + (10 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9990)))]) {
    const ok = await env.DB.prepare(`UPDATE users SET nick = ?, nick_key = ? WHERE id = ? AND nick = ''`).bind(nick, nickKey(nick), me.id).run().catch(() => null);
    if (ok) { me.nick = nick; return; }
  }
}
// A chat key pair: the public half, and the private half locked with the password.
function chatKeys({ pub, vault }) {
  if (!/^[A-Za-z0-9_-]{87}$/.test(pub) || !/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{60,1000}$/.test(vault)) throw new Oops("Close RepQuest and open it again to get the new version.");
  return { pub, vault };
}
function same(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function join(env, body, request) {
  const { salt, pass } = await lock(body.key), login = username(body.login), name = decent(text(body.name, 24, "your name"), "your name"), nick = nickname(body.nick), token = randomCode(20), code = randomCode(8), { pub, vault } = chatKeys(body), ip = request.headers.get("CF-Connecting-IP");
  if (ip) await limit(env, `join:${await hash(ip)}`, 30, 1, "Too many new accounts from here. Try again in an hour."); // enough for a whole gym class, not for a robot
  try {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO users (token, code, name, tz, login, pass, salt, nick, nick_key, pub, vault, streak_at, toured, invited_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '23:00', 0, COALESCE((SELECT id FROM users WHERE code = ?), 0))`)
        .bind(await hash(randomCode(40)), code, name, zone(body.tz), login, pass, salt, nick, nickKey(nick), pub, vault, clean(body.invite)),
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
  const user = await env.DB.prepare(`SELECT id, pass, salt, pub, vault FROM users WHERE login = ?`).bind(name).first();
  const { pass } = await lock(body.key, user?.salt ?? "nobody");
  if (!user || !same(pass, user.pass)) {
    await env.DB.batch([
      ...keys.map((k) => env.DB.prepare(`INSERT INTO attempts VALUES (?, ?)`).bind(k, Date.now())),
    ]);
    throw new Oops("Wrong username or password.", 403);
  }
  const token = randomCode(20);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO sessions VALUES (?, ?, ?)`).bind(await hash(token), user.id, Date.now()),
    env.DB.prepare(`DELETE FROM attempts WHERE k = ?`).bind(keys[0]),
  ]);
  return { token, pub: user.pub, vault: user.vault };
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
      if (name === "join") return remember(await join(env, body, request));
      if (name === "login") return remember(await login(env, body, request));
      if (name === "nick") { const nick = nickname(body.nick); return json({ free: !(await env.DB.prepare(`SELECT 1 x FROM users WHERE nick_key = ?`).bind(nickKey(nick)).first()) }); }
      const sent = clean((request.headers.get("Authorization") || "").replace("Bearer ", "")), token = sent || kept(request);
      const session = token && (await hash(token));
      const me = token && (await env.DB.prepare(`SELECT * FROM users WHERE id = (SELECT user FROM sessions WHERE token = ?)`).bind(session).first());
      if (!me) throw new Oops("You're not logged in.", 401);
      if (!Object.hasOwn(actions, name)) throw new Oops("Not found", 404);
      const tz = request.headers.get("X-Timezone");
      if (tz && tz !== me.tz && zone(tz) === tz && localNow(tz).day >= me.last_login) { // changing the phone's time zone never brings back a day that's over
        me.tz = tz;
        await env.DB.prepare(`UPDATE users SET tz = ? WHERE id = ?`).bind(tz, me.id).run();
      }
      if (!me.nick) await giveNick(env, me);
      me.full = me.name; me.name = me.nick || me.name; // everybody sees the nickname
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
    await hostEvent(env, now);
    // The free plan allows 50 database calls and 50 pushes per run. What doesn't fit waits for the next run.
    let budget = 38;
    const spend = (n) => budget >= n && ((budget -= n), true);
    await expire(env, now, spend);
    await settleWeeks(env, now, spend);
    await settleBets(env, now, spend);
    await checkStreaks(env, now, spend);
    await remind(env, now, spend);
  },
};

// Suggested changes wait a week. After that, whoever suggested it hears who never answered. Once a day, things nobody looks at any more are cleared out.
async function expire(env, now, spend) {
  if (!spend(1)) return;
  const week = now.getTime() - 604800e3;
  const { results: old } = await env.DB.prepare(`SELECT * FROM edits WHERE status = 'open' AND kind = '' AND at <= ? ORDER BY id LIMIT 5`).bind(week).all();
  for (const e of old) {
    if (!spend(5)) return;
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ? AND removed = 0 AND ended = ''`).bind(e.challenge).first(), people = c ? await circle(env, c) : [];
    await env.DB.prepare(`UPDATE edits SET status = 'late' WHERE id = ? AND status = 'open'`).bind(e.id).run();
    const quiet = people.filter((p) => p.id !== e.by && !e.yes.includes(`,${p.id},`) && !e.nope.includes(`,${p.id},`)).map((p) => p.name);
    if (!quiet.length || e.at < week - 2 * 864e5) continue; // from before this existed
    await report(env, e.by, "late", String(e.id), { challenge: c.id, who: e.by, title: c.title, names: quiet.slice(0, 5), more: Math.max(0, quiet.length - 5) }).run();
    await notify(env, [e.by], "n_invite", { title: `Nobody decided on ${c.title}`, body: `No answer from ${quiet.slice(0, 3).join(", ")}. It stays as it is.`, tag: `edit-${c.id}` });
  }
  if (now.getUTCHours() === 3 && now.getUTCMinutes() < 15 && spend(4)) await env.DB.batch([
    env.DB.prepare(`DELETE FROM attempts WHERE at < ?`).bind(now.getTime() - 8 * 864e5), env.DB.prepare(`DELETE FROM claps WHERE news IN (SELECT id FROM news WHERE at < ?)`).bind(now.getTime() - 45 * 864e5),
    env.DB.prepare(`DELETE FROM news WHERE at < ?`).bind(now.getTime() - 45 * 864e5), env.DB.prepare(`DELETE FROM room WHERE at < ?`).bind(now.getTime() - 180 * 864e5)]);
}

const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const LOCKED = /^1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22,3000}$/, CLAPS = ["💪", "🔥", "👏", "😮", "😂"];
// Activity that person ?1 may see: their own, what's only for them, and what their friends did in challenges they share.
const NEWS = `(n.who = ?1 OR (n.who = 0 AND n.user IN ${PEOPLE} AND (n.challenge = 0 OR n.challenge IN (SELECT id FROM challenges WHERE ${MINE}))))`;
// A locked message for a friend. If their key has changed since it was locked, they couldn't open it.
async function sealed(env, me, id, body) {
  if (!(await isFriend(env, me.id, id))) throw new Oops("You can only message friends.", 404);
  if (typeof body.text !== "string" || !LOCKED.test(body.text)) throw new Oops("That message couldn't be sent. Close RepQuest and open it again.");
  if ((await env.DB.prepare(`SELECT pub FROM users WHERE id = ?`).bind(id).first("pub")) !== body.pub) throw new Oops("Their chat key just changed. Send it again.", 409);
  return body.text;
}
const connect = (env, me, id, today) => env.DB.batch([
  env.DB.prepare(`INSERT OR IGNORE INTO friends (a, b, since) VALUES (?1, ?2, ?3), (?2, ?1, ?3)`).bind(me.id, id, today),
  env.DB.prepare(`DELETE FROM requests WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)`).bind(me.id, id),
]);
// Two people go separate ways. Each leaves the other's challenges. Someone else's challenge that both are in goes on.
async function part(env, me, id, today) {
  const out = (owner, who) => env.DB.prepare(`UPDATE challenges SET members = replace(members, ?2, ','), admins = replace(admins, ?2, ','), asked = CASE WHEN replace(asked, ?2, ',') = ',' THEN '' ELSE replace(asked, ?2, ',') END WHERE owner = ?1`).bind(owner, `,${who},`);
  const { results: open } = await env.DB.prepare(`SELECT e.*, c.owner FROM edits e JOIN challenges c ON c.id = e.challenge WHERE e.${OPEN.replace("at >", "e.at >")} AND ((c.owner = ?1 AND ${INSIDE("?2")}) OR (c.owner = ?2 AND ${INSIDE("?1")}))`).bind(me.id, id).all();
  await env.DB.batch([env.DB.prepare(`DELETE FROM friends WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)`).bind(me.id, id), out(me.id, id), out(id, me.id),
    env.DB.prepare(`DELETE FROM joins WHERE (user = ?1 AND challenge IN (SELECT id FROM challenges WHERE owner = ?2)) OR (user = ?2 AND challenge IN (SELECT id FROM challenges WHERE owner = ?1))`).bind(me.id, id)]);
  await settleOpen(env, open, (e) => (e.owner === me.id ? id : me.id), today);
}
// Which of these friends may be asked to join right now. Whoever said no to this challenge has a week of peace, and is left alone after a second no.
// One person can ask the same friend ten times a day, and have five invitations waiting for them.
async function askable(env, me, ids, c = null) {
  if (!ids.length) return { guests: [], skipped: [] };
  const { results } = await env.DB.prepare(`SELECT u.id, ${NAME} name, (SELECT n FROM noes WHERE k = 'i:${Number(c?.id) || 0}:' || u.id) n, (SELECT at FROM noes WHERE k = 'i:${Number(c?.id) || 0}:' || u.id) at,
    (SELECT COUNT(*) FROM attempts WHERE k = 'inv:${Number(me.id)}:' || u.id AND at > ?2) today, (SELECT COUNT(*) FROM challenges WHERE owner = ?1 AND removed = 0 AND ended = '' AND asked LIKE '%,' || u.id || ',%' AND (daily = 0 OR ends = '' OR ends >= ?4) AND (daily = 1 OR day >= ?4)) open
    FROM users u WHERE u.id IN (SELECT value FROM json_each(?3))`).bind(me.id, Date.now() - 864e5, JSON.stringify(ids), new Date(Date.now() - 864e5).toISOString().slice(0, 10)).all();
  const ok = results.filter((r) => !resting(r.n && { n: r.n, at: r.at }, 7, 3650) && r.today < 10 && r.open < 5), fine_ = new Set(ok.map((r) => r.id));
  if (ok.length) await env.DB.prepare(`INSERT INTO attempts SELECT 'inv:${Number(me.id)}:' || CAST(value AS INTEGER), ${Date.now()} FROM json_each(?)`).bind(JSON.stringify([...fine_])).run();
  return { guests: ids.filter((id) => fine_.has(id)), skipped: results.filter((r) => !fine_.has(r.id)).map((r) => r.name) };
}
// ---- Shared goals ----
// Adds everything up after someone logged. Once the number is reached, everyone who did at least a small part gets XP, once a week at most.
async function shareOut(env, c, me, today, later) {
  const { results } = await env.DB.prepare(`SELECT user, SUM(amount) n FROM progress WHERE challenge = ? GROUP BY user`).bind(c.id).all(), total = results.reduce((n, r) => n + r.n, 0), won = total >= c.target - 1e-6;
  if (!won && c.won === today) { // a slip of the finger that was corrected
    await env.DB.batch([env.DB.prepare(`UPDATE challenges SET won = '' WHERE id = ?`).bind(c.id), env.DB.prepare(`DELETE FROM news WHERE kind = 'goal' AND ref = ?`).bind(String(c.id)),
      env.DB.prepare(`DELETE FROM xp WHERE kind = 'shared' AND day = ? AND ref = ? AND user IN (SELECT user FROM progress WHERE challenge = ?)`).bind(today, `w${monday(today)}`, c.id)]);
  }
  if (!won || c.won || !(await env.DB.prepare(`UPDATE challenges SET won = ? WHERE id = ? AND won = ''`).bind(today, c.id).run()).meta.changes) return null;
  const inside = new Set([c.owner, ...idList(c.members)]), crew = results.filter((r) => inside.has(r.user) && r.n >= leastShare(c)).map((r) => r.user), xp = crew.length > 1 ? sharedXp(c) : 0;
  await env.DB.batch([
    ...(xp ? [env.DB.prepare(`INSERT OR IGNORE INTO xp SELECT value, 'shared', ?2, ?3, ?4 FROM json_each(?1)`).bind(JSON.stringify(crew), `w${monday(today)}`, today, xp)] : []),
    env.DB.prepare(`INSERT OR IGNORE INTO news (user, challenge, who, kind, ref, data, at) SELECT value, ?2, value, 'goal', ?3, ?4, ?5 FROM json_each(?1)`).bind(JSON.stringify([...inside]), c.id, String(c.id), JSON.stringify({ title: c.title, n: c.target, unit: c.unit, xp }), Date.now()),
  ]);
  later(notify(env, [...inside].filter((id) => id !== me.id), "n_friend", { title: `You did it: ${c.title} 🎉`, body: (system) => `${said(c.target, c.unit, system)} together.`, tag: `goal-${c.id}` }, c.id));
  return { xp: crew.includes(me.id) ? xp : 0 };
}
// ---- Medals of the global event: one for each month without a missed day, and a flame for the whole year ----
async function earnMedals(env, me, c, today, days, since) {
  const first = since.filter(Boolean).sort()[0] ?? today, months = perfectMonths(c, days, first, today).filter((m) => m >= addDays(today, -40).slice(0, 7)), year = perfectYear(c, days, first, today) ? c.day.slice(0, 4) : "", won = [];
  for (const [ref, amount] of [...months.map((m) => [m, MEDAL.month]), ...(year ? [[year, MEDAL.year]] : [])])
    if ((await env.DB.prepare(`INSERT OR IGNORE INTO xp VALUES (?, 'medal', ?, ?, ?)`).bind(me.id, ref, today, amount).run()).meta.changes) won.push({ ref, xp: amount });
  if (won.length) await env.DB.batch(won.map((m) => report(env, me.id, "medal", m.ref, { challenge: c.id, month: m.ref })).concat(year ? [env.DB.prepare(`INSERT OR IGNORE INTO perks (ref, user, challenge, kind, data) VALUES (?, ?, 0, 'secret', ?)`).bind(crypto.randomUUID(), me.id, YEAR_FLAME)] : []));
  return won;
}
// The last day was undone, so what it finished is undone too.
async function loseMedals(env, me, c, today) {
  const refs = JSON.stringify([today.slice(0, 7), c.day.slice(0, 4)]);
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM xp WHERE user = ?1 AND kind = 'medal' AND ref IN (SELECT value FROM json_each(?2))`).bind(me.id, refs),
    env.DB.prepare(`DELETE FROM news WHERE user = ?1 AND kind = 'medal' AND ref IN (SELECT value FROM json_each(?2))`).bind(me.id, refs),
    env.DB.prepare(`UPDATE perks SET status = 'on' WHERE user = ?1 AND kind = 'flame' AND data = 'orange' AND challenge IN (SELECT challenge FROM perks WHERE user = ?1 AND kind = 'flame' AND data = ?2 AND status = 'on') AND NOT EXISTS (SELECT 1 FROM xp WHERE user = ?1 AND kind = 'medal' AND LENGTH(ref) = 4)`).bind(me.id, YEAR_FLAME),
    env.DB.prepare(`DELETE FROM perks WHERE user = ?1 AND kind IN ('secret', 'flame') AND data = ?2 AND NOT EXISTS (SELECT 1 FROM xp WHERE user = ?1 AND kind = 'medal' AND LENGTH(ref) = 4)`).bind(me.id, YEAR_FLAME),
  ]);
}
const greet = (env, me, id) => notify(env, [id], "n_invite", { from: me.id, title: `You and ${me.name} are friends now 🤝`, body: "Challenge them to something.", tag: `friend-${me.id}`, url: "/?tab=friends" });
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
const askFriends = (env, me, ids, title, goal) => notify(env, ids, "n_invite", { from: me.id, title: `${me.name} wants you in ${title}`, body: (system) => `${goal(system)}. Are you in?`, tag: `ask-${me.id}` });
// Do these two take part in the same challenge? Someone waiting to be let in, or looking at the link, counts too.
const together = async (env, a, b, code = "") => !!(await env.DB.prepare(`SELECT 1 x FROM challenges WHERE removed = 0 AND ((id IN (SELECT challenge FROM joins WHERE user = ?1 UNION SELECT id FROM challenges WHERE owner = ?1) AND (owner = ?1 OR members LIKE '%,' || CAST(?1 AS INTEGER) || ',%')
  AND (owner = ?2 OR members LIKE '%,' || CAST(?2 AS INTEGER) || ',%' OR EXISTS (SELECT 1 FROM waits WHERE challenge = challenges.id AND user = ?2))) OR (link != '' AND link = ?3 AND link_mode != '' AND (owner = ?2 OR members LIKE '%,' || CAST(?2 AS INTEGER) || ',%'))) LIMIT 1`).bind(a, b, clean(code)).first());
// The challenge behind a link, and where this person stands. Blocked people just see a dead link.
async function openLink(env, me, today, code) {
  const key = clean(code), c = key.length === 12 && (await env.DB.prepare(`SELECT * FROM challenges WHERE link = ? AND removed = 0 AND ended = ''`).bind(key).first());
  if (c && invited(c, me.id)) return { c, where: "in" };
  if (!c || !c.link_mode || (c.link_ends && c.link_ends < Date.now()) || closed(c, me, today)) throw new Oops("This link doesn't work any more. Ask for a new one.", 404);
  if (await hasBlocked(env, c.owner, me.id)) throw new Oops("This link doesn't work any more. Ask for a new one.", 404);
  return { c, where: await standing(env, c, me) };
}
// The same for a challenge on a friend's profile. body.via is that friend.
async function openSeen(env, me, today, body) {
  const via = Number(body.via) || 0, c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ? AND removed = 0 AND ended = ''`).bind(Number(body.id) || 0).first(), mode = c && permsOf(c).find;
  if (c && invited(c, me.id)) return { c, where: "in", mode };
  if (!c || (mode === "no" && !c.asked.includes(`,${me.id},`)) || !invited(c, via) || closed(c, me, today) || !(await isFriend(env, me.id, via))) throw new Oops("That challenge isn't open to others.", 404);
  if (await hasBlocked(env, c.owner, me.id)) throw new Oops("That challenge isn't open to others.", 404);
  return { c, where: await standing(env, c, me), mode: c.asked.includes(`,${me.id},`) ? "open" : mode };
}
const closed = (c, me, today) => c.blocked.includes(`,${me.id},`) || (c.daily ? !!c.ends && c.ends < today : c.day < today);
const isFull = (c) => idList(c.members).length + 1 >= Math.min(c.link_max || MOST, MOST);
const standing = async (env, c, me) => ((await env.DB.prepare(`SELECT 1 x FROM waits WHERE challenge = ? AND user = ?`).bind(c.id, me.id).first()) ? "waiting" : isFull(c) ? "full" : "new");
async function preview(env, c, where, mode, today) {
  const { results: people } = await env.DB.prepare(`SELECT u.id, ${NAME} name, u.avatar, u.chars, u.slot, u.frame FROM users u WHERE u.id IN (SELECT value FROM json_each(?)) ORDER BY u.id = ? DESC LIMIT 6`).bind(JSON.stringify([c.owner, ...idList(c.members)]), c.owner).all(), day = c.day > today ? c.day : today;
  return { where, mode, count: idList(c.members).length + 1, people: people.map((r) => ({ id: r.id, name: r.name, avatar: r.avatar, char: slotsOf(r)[r.slot], frame: r.frame })), challenge: { ...outline(c, day), target: goalOn(c, day), admins: "", perms: "", pauses: "" } };
}
async function comeIn(env, me, c, where, mode, today, later, how) {
  const tag = `join-${c.id}-${me.id}`;
  if (where === "in") return { in: true };
  if (where === "full") throw new Oops("This challenge is full.");
  if (mode === "open" || c.asked.includes(`,${me.id},`)) {
    if (!(await addMember(env, c, me.id, today, c.link_max))) throw new Oops("This challenge is full.");
    later(notify(env, [c.owner], "n_invite", { from: me.id, title: `${me.name} is in 💪`, body: `They joined ${c.title} ${how}.`, tag }));
    return { in: true };
  }
  if (where !== "waiting") {
    if (resting(await noFor(env, `j:${c.id}:${me.id}`), 7, 90)) throw new Oops("They said no not long ago. Someone in it can still invite you.");
    await limit(env, `knock:${me.id}`, 15, 24, "You've asked to join a lot today. Try again tomorrow.");
  }
  const added = await env.DB.prepare(`INSERT OR IGNORE INTO waits SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM waits WHERE challenge = ?1) < 50`).bind(c.id, me.id, Date.now()).run();
  if (added.meta.changes) later(allowed(env, c, "accept").then((all) => notify(env, all.map((p) => p.id), "n_invite", { from: me.id, title: `${me.name} wants to join ${c.title}`, body: "Open RepQuest to let them in.", tag })));
  else if (where !== "waiting") throw new Oops("Too many people are waiting already. Try again later.");
  return { in: false };
}
// Every challenge someone has finished something in, with its streaks. best is their longest one anywhere.
async function streaks(env, id, now) {
  const [runs, extras] = (await env.DB.batch([
    env.DB.prepare(`SELECT c.*, group_concat(p.day) days, SUM(p.done) finishes, SUM(p.amount) amount FROM progress p JOIN challenges c ON c.id = p.challenge
      WHERE p.user = ? AND p.done = 1 GROUP BY c.id`).bind(id),
    env.DB.prepare(`SELECT kind, challenge, day FROM perks WHERE user = ? AND kind IN (${CARDS})`).bind(id),
  ])).map((r) => r.results), every = new Set();
  let best = 0;
  const flames = runs.map((x) => {
    const c = forUser(x, id);
    const cards = extras.filter((p) => p.challenge === c.id), done = daySet(c.days), saved = new Set(cards.filter((p) => p.kind !== "paid").map((p) => p.day));
    for (const p of cards) if (p.kind === "paid") done.add(p.day);
    for (const d of done) every.add(d);
    const top = c.daily && !c.shared ? bestRun(c, done, saved, now) : 0, open = !c.removed && isActive(c, now);
    best = Math.max(best, top);
    return { c, id: c.id, title: c.title, icon: c.icon, unit: c.random ? "" : c.unit, daily: c.daily, finishes: c.finishes, amount: c.amount, best: top, now: c.daily && !c.shared && open ? challengeRun(c, done, saved, now).n : 0, open };
  });
  best = Math.max(best, bestRun({ daily: 0 }, every, new Set(), now));
  return { flames, best, days: every.size };
}

// ---- Bets ----
// Over when the day is, or when nobody took it in time.
const isOver = (b, days) => days.every((d) => d > b.day) || (days.length < 2 && b.until <= Date.now());
// Whoever did the most takes the pot. A tie for first place splits it. If nobody joined or nobody did anything, everyone gets their tokens back.
// Every payment has its own key, so doing this twice changes nothing.
async function settleBet(env, b) {
  const [[c], rows] = (await env.DB.batch([
    env.DB.prepare(`SELECT * FROM challenges WHERE id = ?`).bind(b.challenge),
    env.DB.prepare(`SELECT i.user, COALESCE(p.amount, 0) n FROM bet_in i LEFT JOIN progress p ON p.user = i.user AND p.challenge = ?2 AND p.day = ?3 WHERE i.bet = ?1 AND i.yes = 1`).bind(b.id, b.challenge, b.day),
  ])).map((r) => r.results);
  const top = Math.max(0, ...rows.map((r) => r.n)), off = rows.length < 2 || !top || !c || c.removed || (c.ended && c.ended <= b.day), won = off ? [] : rows.filter((r) => r.n === top).map((r) => r.user);
  const pot = b.stake * rows.length, status = off ? "void" : "done", kind = off ? "refund" : won.length > 1 ? "split" : "pot";
  const pay = off ? rows.map((r) => [r.user, b.stake]) : won.map((id, i) => [id, Math.floor(pot / won.length) + (i < pot % won.length ? 1 : 0)]);
  const done = await env.DB.batch([
    env.DB.prepare(`UPDATE bets SET status = ?, won = ? WHERE id = ? AND status = 'open'`).bind(status, won.length ? `,${won.join(",")},` : "", b.id),
    ...pay.map(([id, n]) => env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) VALUES (?, ?, ?, ?, ?, ?)`).bind(id, b.challenge, kind, `bet${b.id}`, b.day, n)),
  ]);
  return { status, first: !!done[0].meta.changes, won: won.length ? `,${won.join(",")},` : "", rows, pot, c, pay: pay.filter((_, i) => done[i + 1].meta.changes) };
}
async function tellBet(env, b, { first, status, won, rows, pot, c }, names) {
  if (!first || rows.length < 2) return;
  if (status === "done") await env.DB.batch(idList(won).map((id) => report(env, id, "bet", String(b.id), { challenge: b.challenge, title: c?.title, n: pot, tie: idList(won).length > 1 ? 1 : 0 })));
  const tag = `bet-${b.id}`, winners = idList(won), send = (ids, title, body) => notify(env, ids, "n_dare", { title, body, tag }, b.challenge), all = rows.map((r) => r.user);
  if (status === "void") return send(all, "Nobody won the bet", "Everyone gets their tokens back.");
  const score = (system) => [...rows].sort((x, y) => y.n - x.n).slice(0, 3).map((r) => `${names.get(r.user) ?? "Someone"} ${inUnits(Math.round(r.n * 100) / 100, unitOn(c, b.day), system)[0]}`).join(", ");
  await send(winners, winners.length > 1 ? "You tied for first" : "You won the bet 🏆", (x) => `${score(x)}.${b.stake ? (winners.length > 1 ? " You split the pot." : ` ${plural(pot, "token")} for you.`) : ""}`);
  await send(all.filter((id) => !winners.includes(id)), `${winners.map((id) => names.get(id) ?? "Someone").join(" and ")} won the bet`, (x) => `${score(x)}.`);
}
async function settleBets(env, now, spend) {
  if (!spend(1)) return;
  const { results } = await env.DB.prepare(`SELECT b.*, (SELECT json_group_array(json_object('id', u.id, 'tz', u.tz, 'name', ${NAME})) FROM bet_in i JOIN users u ON u.id = i.user WHERE i.bet = b.id AND i.yes = 1) people
    FROM bets b WHERE b.status = 'open' AND b.day <= ? ORDER BY b.id LIMIT 20`).bind(now.toISOString().slice(0, 10)).all();
  for (const b of results) {
    const people = JSON.parse(b.people);
    if (!isOver(b, people.map((p) => localNow(p.tz, now).day))) continue;
    if (!spend(5)) return;
    await tellBet(env, b, await settleBet(env, b), new Map(people.map((p) => [p.id, p.name])));
  }
}

// ---- Weekly head-to-head: Monday to Sunday, settled once Sunday is over for everyone in the challenge ----
async function settleWeeks(env, now, spend) {
  const week = addDays(monday(now.toISOString().slice(0, 10)), -7), sunday = addDays(week, 6);
  if (!spend(1)) return;
  const { results: open } = await env.DB.prepare(`SELECT *, (SELECT group_concat(DISTINCT u.tz) FROM users u WHERE u.id = c.owner OR u.id IN (SELECT user FROM joins WHERE challenge = c.id)) zones FROM challenges c WHERE h2h != '' AND h2h <= ?2 AND removed = 0 AND ended = '' AND daily = 1 AND day <= ?2 AND (ends = '' OR ends >= ?1)
    AND NOT EXISTS (SELECT 1 FROM weeks w WHERE w.challenge = c.id AND w.week = ?1) ORDER BY id LIMIT 200`).bind(week, sunday).all();
  for (const c of open) {
    if ((c.zones ?? "").split(",").some((tz) => tz && localNow(tz, now).day <= sunday)) continue; // still Sunday for someone. Costs nothing, so reminders get their turn
    if (!spend(6)) return;
    const people = await circle(env, c);
    if (people.some((p) => localNow(p.tz, now).day <= sunday)) continue;
    const players = people.filter((p) => !lateFor(c, p.since, week));
    const { results: sums } = await env.DB.prepare(`SELECT user, ${c.random ? "ROUND(SUM(100.0 * amount / goal))" : "SUM(amount)"} n FROM progress WHERE challenge = ? AND day BETWEEN ? AND ? GROUP BY user`).bind(c.id, week, sunday).all();
    const ranked = players.map((p) => ({ ...p, n: Math.round((sums.find((s) => s.user === p.id)?.n ?? 0) * 100) / 100 })).sort((a, b) => b.n - a.n);
    // Whoever had most of the week off for a break of their own can't come last. A day or two doesn't count, or everyone who is behind would take one.
    const off = (id) => Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter((d) => allPauses(c).some((x) => x.who === id && d >= x.from && d <= x.to)).length, risk = ranked.filter((p) => off(p.id) < 4);
    const split = c.teams ? sidesOf(c, people.map((p) => p.id)) : null, playing = (ids) => ids.filter((id) => ranked.some((p) => p.id === id)), sides = split && { a: playing(split.a), b: playing(split.b) };
    const of = (ids) => ids.map((id) => ranked.find((p) => p.id === id).n), t = sides?.a.length && sides.b.length ? teamScores(of(sides.a), of(sides.b)) : null;
    const best = t && t.a !== t.b ? (t.a > t.b ? sides.a : sides.b) : []; // everyone on the winning team
    const last = risk.at(-1), winner = !sides && ranked.length > 1 && ranked[0].n > ranked[1].n ? ranked[0] : null;
    const loser = !sides && risk.length > 1 && last.n < risk.at(-2).n ? last : null;
    const rules = tokenRules(c), prize = rules.on && rules.bonus ? EARN.win : 0;
    const [saved] = await env.DB.batch([
      env.DB.prepare(`INSERT OR IGNORE INTO weeks (challenge, week, winner, loser, team) VALUES (?, ?, ?, ?, ?)`).bind(c.id, week, winner?.id ?? 0, loser?.id ?? 0, best.length ? `,${best.join(",")},` : ""),
      ...(best.length && prize ? [env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) SELECT value, ?2, 'win', ?3, ?4, MIN(?5, MAX(0, ?6 - COALESCE((SELECT SUM(amount) FROM ledger WHERE user = value AND challenge = ?2), 0))) FROM json_each(?1)`).bind(JSON.stringify(best), c.id, week, sunday, prize, rules.max || 1e6)] : []),
      ...(winner && prize ? [env.DB.prepare(`INSERT OR IGNORE INTO ledger (user, challenge, kind, ref, day, amount) SELECT ?1, ?2, 'win', ?3, ?4, MIN(?5, MAX(0, ?6 - ${BALANCE}))`).bind(winner.id, c.id, week, sunday, prize, rules.max || 1e6)] : []),
    ]);
    if (!saved.meta.changes || !ranked.some((p) => p.n > 0)) continue;
    const tag = `week-${c.id}`, score = (system) => ranked.slice(0, 3).map((p) => `${p.name} ${c.random ? `${p.n}%` : inUnits(p.n, c.unit, system)[0]}`).join(", ");
    if (sides) {
      if (!t) continue; // nobody to play against yet
      const others = ranked.map((p) => p.id).filter((id) => !best.includes(id)), put = (x, system) => (c.random ? `${x}%` : inUnits(x, c.unit, system)[0]), hi = Math.max(t.a, t.b), lo = Math.min(t.a, t.b), each = t.even ? "" : " per person";
      if (best.length) await env.DB.prepare(`INSERT OR IGNORE INTO news (user, challenge, who, kind, ref, data, at) SELECT value, ?2, 0, 'week', ?3, ?4, ?5 FROM json_each(?1)`).bind(JSON.stringify(best), c.id, `${c.id}:${week}`, JSON.stringify({ title: c.title }), Date.now()).run();
      if (best.length) await notify(env, best, "n_week", { title: `Your team won the week in ${c.title} 🏆`, body: (x) => `${put(hi, x)} to ${put(lo, x)}${each}.${prize ? ` ${prize} tokens for each of you.` : ""}`, tag }, c.id);
      await notify(env, others, "n_week", { title: best.length ? `${c.title}: the other team won the week` : `${c.title}: it's a tie`, body: (x) => `${put(hi, x)} to ${put(lo, x)}${each}.`, tag }, c.id);
      continue;
    }
    const rest = ranked.filter((p) => p !== winner);
    if (winner) await report(env, winner.id, "week", `${c.id}:${week}`, { challenge: c.id, title: c.title }).run();
    if (winner) await notify(env, [winner.id], "n_week", { title: `You won the week in ${c.title} 🏆`, body: (x) => `${score(x)}.${prize ? ` You earned ${prize} tokens.` : ""}`, tag }, c.id);
    if (rest.length) await notify(env, rest.map((p) => p.id), "n_week", { title: winner ? `${winner.name} won the week` : `${c.title}: it's a tie`, body: score, tag }, c.id);
  }
}

// ---- Just after midnight: did anyone's flame go out? With stackable goals that's only once a missed day can't be made up any more ----
async function checkStreaks(env, now, spend) {
  if (!spend(1)) return;
  const utc = now.toISOString().slice(0, 10);
  const { results: users } = await env.DB.prepare(`SELECT u.id, ${NAME} name, u.tz, u.last_check FROM users u WHERE u.id IN (SELECT user FROM progress WHERE day >= ? AND done = 1)`).bind(addDays(utc, -20)).all();
  for (const u of users) {
    const today = localNow(u.tz, now).day, yesterday = addDays(today, -1);
    if (u.last_check >= today) continue;
    if (!spend(6)) return;
    const { open } = await load(env, u, yesterday);
    await env.DB.prepare(`UPDATE users SET last_check = ? WHERE id = ?`).bind(today, u.id).run();
    const broken = open.filter((c) => c.daily && !c.shared).map((c) => ({ c, day: expired(c, today) })).filter(({ c, day }) => day && !c.saved.has(day) && !c.done.has(day))
      .map(({ c, day }) => ({ c, day, n: challengeRun(c, c.done, new Set([...c.saved, day]), yesterday).n })).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n);
    if (!broken.length || !spend(4)) continue;
    const { c, n } = broken[0], more = broken.length > 1 ? ` ${plural(broken.length - 1, "other streak")} went out too.` : "", t = tokenRules(c);
    const { results: known } = await env.DB.prepare(`SELECT b FROM friends WHERE a = ?`).bind(u.id).all();
    const near = new Set(known.map((k) => k.b));
    if (n >= 3) await report(env, u.id, "lost", `${c.id}:${broken[0].day}`, { challenge: c.id, title: c.title, n }).run();
    // Friends hear about it only if they're in that challenge.
    const friends = [c.owner, ...idList(c.members)].filter((id) => id !== u.id && near.has(id));
    await notify(env, [u.id], "n_streak", { title: `Your ${n}-day flame went out`, body: `You missed ${c.title}.${more}${t.on && t.items.includes("rescue") ? " A streak rescue can bring it back today." : ""}`, tag: `break-${c.id}` }, c.id);
    await notify(env, friends, "n_break", { title: `${u.name}'s ${n}-day streak just died 💀`, body: `They missed ${c.title}. Send your condolences.`, tag: `break-${u.id}` }, c.id);
  }
}

// Someone's challenges on a day, with everything needed to work out their streaks. Uses 4 database calls.
async function load(env, u, day) {
  const [rows, runs, saves, logged] = (await env.DB.batch([
    env.DB.prepare(`SELECT * FROM challenges WHERE ${VISIBLE}`).bind(u.id, day),
    env.DB.prepare(`SELECT challenge, group_concat(day) days FROM progress WHERE user = ? AND done = 1 AND day >= ? GROUP BY challenge`).bind(u.id, addDays(day, -400)),
    env.DB.prepare(`SELECT challenge, day, kind FROM perks WHERE user = ? AND kind IN (${CARDS})`).bind(u.id),
    env.DB.prepare(`SELECT challenge, amount FROM progress WHERE user = ? AND day = ?`).bind(u.id, day),
  ])).map((r) => r.results);
  const open = rows.map((x) => {
    const c = forUser(x, u.id);
    const done = daySet(runs.find((r) => r.challenge === c.id)?.days), cards = saves.filter((s) => s.challenge === c.id);
    for (const s of cards) if (s.kind === "paid") done.add(s.day);
    return { ...c, rest: isRest(c, day), done, saved: new Set(cards.filter((s) => s.kind !== "paid").map((s) => s.day)), amount: logged.find((l) => l.challenge === c.id)?.amount ?? 0 };
  });
  return { every: new Set(open.flatMap((c) => [...c.done]).concat(runs.flatMap((r) => r.days.split(",")))), open };
}

// ---- Reminders: one general time, a last call before a streak ends, own times for single challenges, and "in an hour" ----
const NUDGES = ["Ten minutes from now you'll be glad you did.", "Start with one. The rest follows.", "Shoes on, excuses off.", "Quick one before you forget?", "Future you says thanks.", "The floor is waiting."];
async function remind(env, now, spend) {
  if (!spend(2)) return;
  const [{ results: users }, { results: prefs }] = await env.DB.batch([
    env.DB.prepare(`SELECT * FROM users WHERE id IN (SELECT user FROM subs)`), env.DB.prepare(`SELECT * FROM prefs WHERE remind != '' OR streak = 0`),
  ]);
  // Due means the time passed less than an hour ago and it hasn't been sent today. This runs every 15 minutes, so times after 23:45 go out at 23:45: the next run is already tomorrow.
  for (const u of users) {
    const { day, time } = localNow(u.tz, now), own = prefs.filter((p) => p.user === u.id);
    const passed = (at) => { const m = minutes(time) - Math.min(minutes(at), 1425); return m >= 0 && m < 60; };
    const nudge = !!u.n_remind && u.last_remind !== day && passed(u.remind_at), again = u.snooze > 0 && u.snooze <= now.getTime();
    const warn = !!u.n_streak && u.last_streak !== day && passed(u.streak_at);
    const single = own.filter((p) => isTime(p.remind) && p.last_remind !== day && passed(p.remind));
    if (!nudge && !warn && !again && !single.length) continue;
    if (!spend(8)) return;
    const { open, every } = await load(env, u, day);
    await env.DB.batch([
      env.DB.prepare(`UPDATE users SET last_remind = CASE WHEN ?2 THEN ?4 ELSE last_remind END, last_streak = CASE WHEN ?3 THEN ?4 ELSE last_streak END, snooze = CASE WHEN ?5 THEN 0 ELSE snooze END WHERE id = ?1`)
        .bind(u.id, nudge ? 1 : 0, warn ? 1 : 0, day, again ? 1 : 0),
      env.DB.prepare(`UPDATE prefs SET last_remind = ?1 WHERE user = ?2 AND challenge IN (SELECT value FROM json_each(?3))`).bind(day, u.id, JSON.stringify(single.map((p) => p.challenge))),
    ]);
    // Nobody gets nagged on a rest day or a skipped day.
    const left = open.filter((c) => !c.rest && !c.saved.has(day) && !c.done.has(day)), pref = (c) => own.find((p) => p.challenge === c.id);
    const general = left.filter((c) => !pref(c)?.remind), timed = left.filter((c) => single.some((p) => p.challenge === c.id));
    const togo = (c) => { const goal = goalOn(c, day), unit = unitOn(c, day), name = c.random ? surprise(c, day).name : c.title; return `${name}: ${c.amount > 0 && c.amount < goal ? `${said(goal - c.amount, unit, u.units)} to go` : said(goal, unit, u.units)}`; };
    // Only what really goes out tonight. A missed day that can still be made up isn't lost yet.
    const risk = left.filter((c) => c.daily && !c.shared && !c.stack_days && !(pref(c)?.streak === 0)).map((c) => ({ c, n: challengeRun(c, c.done, c.saved, day).n })).sort((a, b) => b.n - a.n)[0];
    const overall = every.has(day) || open.some((c) => c.rest || c.saved.has(day) || c.stack_days) ? 0 : run(every, day).n;
    const say = (list, tag, title) => ({ title: title ?? (list.length === 1 ? `${togo(list[0])}` : `${plural(list.length, "quest")} left today`), body: list.length === 1 ? NUDGES[(Number(day.slice(8)) + u.id) % NUDGES.length] : list.slice(0, 4).map(togo).join("\n"), tag, snooze: true });
    const out = [];
    if (warn && risk?.n > 0) out.push({ title: `Your ${risk.n}-day streak ends tonight`, body: `${togo(risk.c)}. Keep the flame alive.`, tag: "streak", snooze: true });
    else if (warn && overall > 0) out.push({ title: `Your ${overall}-day streak ends tonight`, body: left.length ? `${togo(left[0])}. That's all it takes.` : "Add a challenge and finish it to keep it.", tag: "streak", snooze: true });
    else if ((nudge && general.length) || (again && left.length)) out.push(say(again ? left : general, "remind"));
    else if (nudge && !open.length) out.push({ title: "No challenge yet today", body: "Set one for you and your friends.", tag: "remind" });
    const alone = timed.filter((c) => !again && !(out[0]?.tag === "streak" && risk?.c === c));
    if (alone.length) out.push(say(alone, "own"));
    if (!out.length) continue;
    const { results: subs } = await env.DB.prepare(`SELECT * FROM subs WHERE user = ? LIMIT 3`).bind(u.id).all();
    for (const message of out) if (spend(subs.length)) await deliver(env, subs, message);
  }
}
