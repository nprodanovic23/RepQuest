import { b64, unb64, makeKeys, sendPush } from "./push.js";

const STREAK_WARNING_AT = "20:00"; // local time on each person's phone
const UNITS = ["reps", "min", "sec", "km", "steps", "rounds"];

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
];

let keys; // kept while this copy of the server is running
async function setup(env) {
  if (keys) return;
  await env.DB.batch(TABLES.map((t) => env.DB.prepare(t)));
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
const addDays = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
// A streak is days in a row with at least one finished challenge. Today only adds to it.
export function streak(days, today) {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1), n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

// ---- Checking what people send ----
const text = (v, max, what) => {
  const s = String(v ?? "").trim().replace(/\s+/g, " ");
  if (!s) throw new Oops(`Add ${what}.`);
  if (s.length > max) throw new Oops(`That's too long (${max} letters at most).`);
  return s;
};
const zone = (tz) => { try { localNow(tz); return String(tz); } catch { return "UTC"; } };
const clean = (code) => String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

const VISIBLE = `removed = 0 AND (day = ?2 OR (daily = 1 AND day <= ?2))
  AND (owner = ?1 OR owner IN (SELECT b FROM friends WHERE a = ?1))`;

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

// ---- What the app can ask for ----
const actions = {
  async state({ env, me, today }) {
    const people = `(SELECT ?1 UNION SELECT b FROM friends WHERE a = ?1)`;
    const [friends, challenges, progress, days] = (await env.DB.batch([
      env.DB.prepare(`SELECT id, name FROM users WHERE id IN (SELECT b FROM friends WHERE a = ?) ORDER BY name COLLATE NOCASE`).bind(me.id),
      env.DB.prepare(`SELECT c.id, c.owner, c.title, c.target, c.unit, c.day, c.daily FROM challenges c
        WHERE removed = 0 AND (day IN (?2, ?3) OR (daily = 1 AND day <= ?2))
        AND (owner = ?1 OR owner IN (SELECT b FROM friends WHERE a = ?1)) ORDER BY c.id`).bind(me.id, today, addDays(today, 1)),
      env.DB.prepare(`SELECT user, challenge, amount, done FROM progress WHERE day = ?2 AND user IN ${people}`).bind(me.id, today),
      env.DB.prepare(`SELECT DISTINCT user, day FROM progress WHERE done = 1 AND day >= ?2 AND user IN ${people}`).bind(me.id, addDays(today, -400)),
    ])).map((r) => r.results);
    const describe = (id) => {
      const mine = days.filter((d) => d.user === id).map((d) => d.day);
      const set = new Set(mine);
      return { streak: streak(mine, today), week: [-6, -5, -4, -3, -2, -1, 0].map((n) => set.has(addDays(today, n))) };
    };
    return {
      today, pushKey: keys.publicKey,
      me: { id: me.id, name: me.name, code: me.code, remindAt: me.remind_at,
        nFriend: !!me.n_friend, nRemind: !!me.n_remind, nStreak: !!me.n_streak, ...describe(me.id) },
      friends: friends.map((f) => ({ ...f, ...describe(f.id) })),
      challenges: challenges.filter((c) => c.daily || c.day === today),
      upcoming: challenges.filter((c) => c.day > today),
      progress,
    };
  },

  async challenge({ env, me, today, body }) {
    const title = text(body.title, 40, "a name for the challenge");
    const target = Math.round(Number(body.target) * 100) / 100;
    if (!(target > 0 && target <= 100000)) throw new Oops("Set a goal between 0 and 100,000.");
    if (!UNITS.includes(body.unit)) throw new Oops("Pick a unit.");
    const count = await env.DB.prepare(`SELECT COUNT(*) n FROM challenges WHERE owner = ? AND removed = 0 AND (daily = 1 OR day >= ?)`).bind(me.id, today).first("n");
    if (count >= 20) throw new Oops("You already have 20 challenges. Remove one first.");
    await env.DB.prepare(`INSERT INTO challenges (owner, title, target, unit, day, daily) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(me.id, title, target, body.unit, body.when === "tomorrow" ? addDays(today, 1) : today, body.when === "daily" ? 1 : 0).run();
  },

  async "challenge/remove"({ env, me, body }) {
    await env.DB.prepare(`UPDATE challenges SET removed = 1 WHERE id = ? AND owner = ?`).bind(Number(body.id) || 0, me.id).run();
  },

  async log({ env, me, today, body, later }) {
    // body.day guards against taps saved just after midnight counting for the wrong day.
    if (body.day !== today) throw new Oops("A new day has started. Pull up today's challenges and try again.", 409);
    const c = await env.DB.prepare(`SELECT * FROM challenges WHERE id = ?3 AND ${VISIBLE}`).bind(me.id, today, Number(body.id) || 0).first();
    if (!c) throw new Oops("That challenge was removed.", 404);
    const amount = Math.round(Number(body.amount) * 100) / 100;
    if (!(amount >= 0 && amount <= 1e6)) throw new Oops("That amount doesn't look right.");
    const done = amount >= c.target ? 1 : 0;
    await env.DB.prepare(`INSERT INTO progress (user, challenge, day, amount, done) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT DO UPDATE SET amount = excluded.amount, done = excluded.done`).bind(me.id, c.id, today, amount, done).run();
    if (!done) return;
    // Only the first finish of the day tells friends, even after an undo.
    const first = await env.DB.prepare(`UPDATE progress SET notified = 1 WHERE user = ? AND challenge = ? AND day = ? AND notified = 0`).bind(me.id, c.id, today).run();
    if (!first.meta.changes) return;
    const { results } = await env.DB.prepare(`SELECT s.* FROM subs s JOIN users u ON u.id = s.user
      WHERE u.n_friend = 1 AND u.id IN (SELECT b FROM friends WHERE a = ?1)
      AND (u.id = ?2 OR u.id IN (SELECT b FROM friends WHERE a = ?2)) LIMIT 40`).bind(me.id, c.owner).all();
    later(deliver(env, results, { title: `${me.name} finished ${c.title}`, body: `${amount} ${c.unit} done. Your turn?`, tag: `done-${me.id}-${c.id}` }));
  },

  async friend({ env, me, body }) {
    const other = await env.DB.prepare(`SELECT id, name FROM users WHERE code = ?`).bind(clean(body.code)).first();
    if (!other) throw new Oops("No one has that code. Check it and try again.", 404);
    if (other.id === me.id) throw new Oops("That's your own code. Send it to a friend instead.");
    await env.DB.prepare(`INSERT OR IGNORE INTO friends VALUES (?1, ?2), (?2, ?1)`).bind(me.id, other.id).run();
    return { name: other.name };
  },

  async "friend/remove"({ env, me, body }) {
    await env.DB.prepare(`DELETE FROM friends WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)`).bind(me.id, Number(body.id) || 0).run();
  },

  async settings({ env, me, body }) {
    const at = /^([01]\d|2[0-3]):[0-5]\d$/.test(body.remindAt) ? body.remindAt : me.remind_at;
    await env.DB.prepare(`UPDATE users SET name = ?, remind_at = ?, n_friend = ?, n_remind = ?, n_streak = ?, last_remind = ? WHERE id = ?`)
      .bind(text(body.name, 24, "your name"), at, body.nFriend ? 1 : 0, body.nRemind ? 1 : 0, body.nStreak ? 1 : 0,
        at === me.remind_at ? me.last_remind : "", me.id).run();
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

  async delete({ env, me }) {
    await env.DB.batch([
      `DELETE FROM subs WHERE user = ?1`, `DELETE FROM friends WHERE a = ?1 OR b = ?1`, `DELETE FROM progress WHERE user = ?1`,
      `DELETE FROM challenges WHERE owner = ?1`, `DELETE FROM users WHERE id = ?1`,
    ].map((q) => env.DB.prepare(q).bind(me.id)));
  },
};

async function join(env, body) {
  const token = randomCode(20), code = randomCode(8);
  await env.DB.prepare(`INSERT INTO users (token, code, name, tz) VALUES (?, ?, ?, ?)`)
    .bind(await hash(token), code, text(body.name, 24, "your name"), zone(body.tz)).run();
  return { token };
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
      if (name === "join") return json(await join(env, body));
      const token = clean((request.headers.get("Authorization") || "").replace("Bearer ", ""));
      const me = token && (await env.DB.prepare(`SELECT * FROM users WHERE token = ?`).bind(await hash(token)).first());
      if (!me) throw new Oops("That backup code doesn't match anyone.", 401);
      if (!Object.hasOwn(actions, name)) throw new Oops("Not found", 404);
      const tz = request.headers.get("X-Timezone");
      if (tz && tz !== me.tz && zone(tz) === tz) {
        me.tz = tz;
        await env.DB.prepare(`UPDATE users SET tz = ? WHERE id = ?`).bind(tz, me.id).run();
      }
      const today = localNow(me.tz).day;
      return json((await actions[name]({ env, me, body, today, later: (p) => ctx.waitUntil(p) })) ?? { ok: true });
    } catch (e) {
      if (e instanceof Oops) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Something went wrong on the server. Try again in a minute." }, 500);
    }
  },

  async scheduled(event, env) {
    await setup(env);
    const now = new Date(event.scheduledTime);
    const { results: users } = await env.DB.prepare(`SELECT * FROM users WHERE id IN (SELECT user FROM subs) AND (n_remind = 1 OR n_streak = 1)`).all();
    // Due means the time passed less than an hour ago and it hasn't been sent today.
    const due = [];
    for (const u of users) {
      const { day, time } = localNow(u.tz, now);
      const passed = (at) => { const m = minutes(time) - minutes(at); return m >= 0 && m < 60; };
      const remind = !!u.n_remind && u.last_remind !== day && passed(u.remind_at);
      const warn = !!u.n_streak && u.last_streak !== day && passed(STREAK_WARNING_AT);
      if (remind || warn) due.push({ u, day, remind, warn });
    }
    // The free plan allows 50 database calls and pushes per run; anyone left waits for the next run.
    for (const { u, day, remind, warn } of due.slice(0, 6)) {
      const [open, days, subs] = (await env.DB.batch([
        env.DB.prepare(`SELECT title, COALESCE((SELECT done FROM progress p WHERE p.challenge = c.id AND p.user = ?1 AND p.day = ?2), 0) done FROM challenges c WHERE ${VISIBLE}`).bind(u.id, day),
        env.DB.prepare(`SELECT DISTINCT day FROM progress WHERE user = ? AND done = 1 AND day >= ?`).bind(u.id, addDays(day, -400)),
        env.DB.prepare(`SELECT * FROM subs WHERE user = ? LIMIT 3`).bind(u.id),
        env.DB.prepare(`UPDATE users SET last_remind = CASE WHEN ?2 THEN ?4 ELSE last_remind END, last_streak = CASE WHEN ?3 THEN ?4 ELSE last_streak END WHERE id = ?1`).bind(u.id, remind ? 1 : 0, warn ? 1 : 0, day),
      ])).map((r) => r.results);
      const doneDays = days.map((d) => d.day), run = streak(doneDays, day), left = open.filter((c) => !c.done);
      let message;
      if (warn && run > 0 && !doneDays.includes(day))
        message = { title: `Your ${run}-day streak ends tonight`, body: left.length ? `Finish ${left[0].title} to keep it.` : "Add a challenge and finish it to keep it.", tag: "streak" };
      else if (remind && left.length)
        message = { title: left.length === 1 ? "1 challenge left today" : `${left.length} challenges left today`, body: left.map((c) => c.title).slice(0, 4).join(", "), tag: "remind" };
      else if (remind && !open.length)
        message = { title: "No challenge yet today", body: "Set one for you and your friends.", tag: "remind" };
      if (message) await deliver(env, subs, message);
    }
  },
};
