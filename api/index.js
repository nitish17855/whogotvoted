import express from "express";
import pg from "pg";
import { randomUUID, createHash } from "node:crypto";
import { questions, cutoff } from "../src/questions.js";
import { normalize, resolveCollege } from "../src/colleges.js";

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 8000,
});
const hash = (value) => createHash("sha256").update(value).digest("hex");
const uuid = (value) =>
  typeof value === "string" &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
function check(ok, error = "Check your entries and try again.", status = 400) {
  if (!ok) throw Object.assign(new Error(error), { status });
}
function clean(s, max) {
  check(
    typeof s === "string" &&
      s.trim().length > 0 &&
      s.trim().length <= max &&
      !s.includes("\0"),
  );
  return s.trim();
}
async function transact(fn) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await fn(db);
    await db.query("COMMIT");
    return result;
  } catch (err) {
    await db.query("ROLLBACK");
    throw err;
  } finally {
    db.release();
  }
}
const day = 86400000;
// This event belongs to the original links, independent of later competitions.
const legacyReveal = Date.parse("2026-12-31T12:30:00Z");
function expires(group) {
  if (group.reveal_mode == null) return null;
  return (group.reveal_at ?? group.created).getTime() + 30 * day;
}
function status(group, time) {
  const { done, total } = group;
  const mode = group.reveal_mode;
  if (mode == null) {
    const scheduled = group.created.getTime() < legacyReveal;
    return {
      scheduled,
      closed: group.revealed || (scheduled && time >= legacyReveal),
    };
  }
  const scheduled = mode === "scheduled";
  const revealAt = group.reveal_at?.getTime() ?? null;
  const ready = scheduled
    ? Number.isFinite(revealAt) && time >= revealAt
    : mode === "all_voted" && total > 0 && done === total;
  return {
    scheduled,
    revealMode: mode,
    revealAt,
    closed: group.revealed || ready,
  };
}
// A due schedule needs no worker. Persist it on first observation, even in history.
async function latch(db, groups, time) {
  const ids = groups
    .filter((g) => g.reveal_mode && !g.revealed && status(g, time).closed)
    .map((g) => g.id);
  if (ids.length)
    await db.query(
      "UPDATE groups SET revealed=true WHERE id=ANY($1::uuid[]) AND reveal_mode IS NOT NULL AND NOT revealed",
      [ids],
    );
}
function parseReveal(mode, value) {
  if (mode === "all_voted") {
    check(value == null, "Choose a date only for scheduled results.");
    return null;
  }
  check(mode === "scheduled", "Choose a reveal option.");
  const date = new Date(typeof value === "string" ? value : NaN);
  check(
    Number.isFinite(date.getTime()) &&
      /^\d{4}-/.test(value) &&
      (date.toISOString() === value ||
        date.toISOString().replace(".000Z", "Z") === value),
    "Choose a valid date and time.",
  );
  return date;
}
const returnEvents = new Map([
  ["results-copy", "copy_clicks"],
  ["calendar", "calendar_clicks"],
  ["results-whatsapp", "whatsapp_saves"],
  ["personal-download", "personal_downloads"],
]);
// The landing request and first creation can race. Count each visit once in either order.
async function referralVisit(db, token, converted) {
  const inserted = await db.query(
    "INSERT INTO sharing_visits(token,converted) VALUES($1,$2) ON CONFLICT DO NOTHING",
    [token, converted],
  );
  let firstConversion = converted && inserted.rowCount === 1;
  if (converted && !firstConversion) {
    const updated = await db.query(
      "UPDATE sharing_visits SET converted=true WHERE token=$1 AND NOT converted",
      [token],
    );
    firstConversion = updated.rowCount === 1;
  }
  await db.query(
    "UPDATE sharing_metrics SET referral_visits=referral_visits+$1, converted_visits=converted_visits+$2, referred_groups=referred_groups+$3",
    [inserted.rowCount, Number(firstConversion), Number(converted)],
  );
}
export function makeApp(now = Date.now, { preview = false } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "private, no-store");
      if (req.method === "POST" && !req.is("application/json"))
        return res.sendStatus(415);
      next();
    },
    express.json({ limit: "32kb" }),
  );
  app.use("/api", async (req, res, next) => {
    if (req.method === "POST") {
      const ip = process.env.VERCEL
        ? req.headers["x-real-ip"] || req.ip
        : req.ip;
      const category =
        req.path === "/activity"
          ? "activity"
          : req.path === "/groups"
            ? "creation"
            : req.path === "/colleges/suggest"
              ? "suggest"
              : req.path.endsWith("/vote")
                ? "vote"
                : "actions";
      const bucket = hash(ip + Math.floor(Date.now() / 60000) + category);
      const { rows } = await pool.query(
        "INSERT INTO requests VALUES($1,now()+interval '2 minutes',1) ON CONFLICT(bucket) DO UPDATE SET hits=requests.hits+1 RETURNING hits",
        [bucket],
      );
      check(
        rows[0].hits <=
          { creation: 25, suggest: 10, vote: 90, actions: 300, activity: 180 }[
            category
          ],
        "Too many attempts. Try again in a minute.",
        429,
      );
    }
    next();
  });
  app.post("/api/colleges/suggest", async (req, res) => {
    const name = clean(req.body.name, 100).replace(/\s+/g, " ");
    const normalized = normalize(name);
    check(
      normalized.length >= 3 && !/^\d+$/.test(normalized),
      "Enter the college name and city.",
    );
    const known = resolveCollege(name);
    if (known) return res.json({ college: known.id });
    await pool.query(
      "INSERT INTO college_suggestions(normalized,name) VALUES ($1,$2) ON CONFLICT DO NOTHING",
      [normalized, name],
    );
    res.json({ submitted: true });
  });
  app.get("/api/leaderboard", async (req, res) => {
    const timestamp = now();
    // Wait for accepted pre-cutoff ballots before publishing the final table.
    if (timestamp >= cutoff && !preview)
      await pool.query(
        "UPDATE college_competition SET closed=true WHERE NOT closed",
      );
    const { rows } = await pool.query(`
      SELECT closed, college_id AS id, participants::integer AS points,
             (rank() OVER (ORDER BY participants DESC))::integer AS rank
      FROM college_competition LEFT JOIN college_scores ON true
      ORDER BY participants DESC, college_id`);
    const closed = rows[0].closed || timestamp >= cutoff;
    const rankings = rows
      .filter((row) => row.id)
      .map(({ id, points, rank }) => ({
        id,
        name: resolveCollege(id).name,
        points,
        rank,
      }));
    const ttl = closed
      ? 300
      : Math.min(8, Math.floor((cutoff - timestamp) / 1000));
    if (ttl > 0 && !req.query.fresh)
      res.set("Cache-Control", "public, max-age=0, s-maxage=" + ttl);
    res.json({ rankings, closed, now: timestamp });
  });
  app.post("/api/activity", async (req, res) => {
    const { event, visit } = req.body || {};
    if (returnEvents.has(event)) {
      const column = returnEvents.get(event);
      await pool.query(
        "UPDATE return_metrics SET " + column + "=" + column + "+1",
      );
    } else if (event === "returning") {
      check(uuid(visit));
      await pool.query(
        "INSERT INTO returning_browsers(digest) VALUES($1) ON CONFLICT(digest) DO UPDATE SET seen=now()",
        [hash("return:" + visit)],
      );
    } else if (event === "referral") {
      check(uuid(visit));
      await transact((db) => referralVisit(db, visit, false));
    } else {
      const events = new Map([
        ["share", "share_clicks=share_clicks+1"],
        ["native", "native_handoffs=native_handoffs+1"],
        ["download", "downloads=downloads+1"],
        ["whatsapp", "whatsapp=whatsapp+1"],
        ["another", "create_another=create_another+1"],
      ]);
      check(events.has(event));
      await pool.query("UPDATE sharing_metrics SET " + events.get(event));
    }
    res.sendStatus(204);
  });
  app.get("/api/cleanup", async (req, res) => {
    check(
      process.env.CRON_SECRET &&
        req.headers.authorization === "Bearer " + process.env.CRON_SECRET,
      "Unauthorized",
      403,
    );
    await pool.query(
      "DELETE FROM groups WHERE reveal_mode IS NOT NULL AND coalesce(reveal_at,created) <= now()-interval '720 hours'; DELETE FROM presence WHERE touched<=now()-interval '90 seconds'; DELETE FROM requests WHERE expires<=now()",
    );
    await pool.query(
      "DELETE FROM sharing_visits WHERE started<now()-interval '48 hours'; DELETE FROM returning_browsers WHERE seen<=now()-interval '30 days'",
    );
    res.json({ ok: true });
  });
  app.post("/api/presence", async (req, res) => {
    const { visitor } = req.body;
    check(uuid(visitor));
    await pool.query(
      "INSERT INTO presence VALUES ($1,now()) ON CONFLICT(visitor) DO UPDATE SET touched=now()",
      [visitor],
    );
    const { rows } = await pool.query(
      "SELECT groups,participants,votes::float8,(SELECT count(*)::int FROM presence WHERE touched>now()-interval '90 seconds') AS online FROM totals",
    );
    res.json({ ...rows[0], now: now() });
  });
  app.post("/api/groups", async (req, res) => {
    const { id, host, names, prompts } = req.body;
    const { revealMode = "all_voted" } = req.body;
    const revealAt = parseReveal(revealMode, req.body.revealAt);
    const college = resolveCollege(req.body.college);
    check(
      !req.body.college || college,
      "Select a listed college or clear your choice.",
    );
    check(uuid(id) && uuid(host));
    const name = clean(req.body.name || "The Unemployed Avengers", 60);
    check(
      Array.isArray(names) && names.length >= 3 && names.length <= 30,
      "Add 3–30 friends.",
    );
    const roster = names.map((n) => clean(n, 32));
    check(
      new Set(roster.map((s) => s.toLowerCase())).size === roster.length,
      "Use distinct names for each friend.",
    );
    check(
      Array.isArray(prompts) && prompts.length >= 3 && prompts.length <= 25,
      "Choose 3–25 questions.",
    );
    const saved = prompts.map((s) => {
      const prompt = clean(s, 160);
      return (
        questions.find((q) => q.prompt === prompt) || {
          prompt,
          title: "The Group Verdict",
          caption: "The group chat has spoken.",
          art: 0,
        }
      );
    });
    await transact(async (db) => {
      const counts = saved.map(() => roster.map(() => 0));
      const creationTime = now();
      if (revealAt && revealAt.getTime() <= creationTime) {
        // A retry after a successful creation must still recover its original link.
        const existing = await db.query(
          "SELECT 1 FROM groups WHERE id=$1 AND host_hash=$2",
          [id, hash(host)],
        );
        check(existing.rowCount, "Pick a date and time in the future.");
        return;
      }
      const created = await db.query(
        "INSERT INTO groups(id,name,created,host_hash,questions,tallies,college_id,reveal_mode,reveal_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING",
        [
          id,
          name,
          new Date(creationTime),
          hash(host),
          JSON.stringify(saved),
          JSON.stringify(counts),
          college?.id ?? null,
          revealMode,
          revealAt,
        ],
      );
      if (!created.rowCount) {
        const exists = await db.query(
          "SELECT 1 FROM groups WHERE id=$1 AND host_hash=$2",
          [id, hash(host)],
        );
        check(exists.rowCount, "Try creating this group again.", 409);
        return;
      }
      await db.query(
        "INSERT INTO members(group_id,name,slot) SELECT $1,name,pos-1 FROM unnest($2::text[]) WITH ORDINALITY AS roster(name,pos)",
        [id, roster],
      );
      await db.query("UPDATE totals SET groups=groups+1");
      if (uuid(req.body.visit)) await referralVisit(db, req.body.visit, true);
      if (req.body.returning === true)
        await db.query(
          "UPDATE sharing_metrics SET returning_groups=returning_groups+1",
        );
    });
    res.json({ id });
  });
  // Read only the progress for known invitation IDs, never the recap or credentials.
  app.post("/api/history", async (req, res) => {
    const entries = req.body?.entries;
    check(
      Array.isArray(entries) &&
        entries.length <= 100 &&
        entries.every(
          (e) =>
            uuid(e?.id) &&
            (e.slot == null ||
              (Number.isInteger(e.slot) && e.slot >= 0 && e.slot < 30)),
        ),
    );
    const time = now();
    const { rows } = await pool.query(
      `
      SELECT g.id,g.name,g.created,g.revealed,g.reveal_mode,g.reveal_at, count(*)::int AS total,
        count(*) FILTER (WHERE m.completed)::int AS done,
        max(m.name) FILTER (WHERE m.slot=h.slot) AS participant,
        bool_or(m.completed AND m.slot=h.slot) AS completed
      FROM unnest($1::uuid[],$2::smallint[]) WITH ORDINALITY AS h(id,slot,pos)
      JOIN groups g ON g.id=h.id JOIN members m ON m.group_id=g.id
      WHERE g.reveal_mode IS NULL OR coalesce(g.reveal_at,g.created) > $3 GROUP BY h.pos,g.id`,
      [
        entries.map((e) => e.id),
        entries.map((e) => e.slot),
        new Date(time - 30 * day),
      ],
    );
    await latch(pool, rows, time);
    res.json({
      now: time,
      groups: rows.map((g) => ({
        id: g.id,
        name: g.name,
        total: g.total,
        done: g.done,
        participant: g.participant,
        completed: !!g.completed,
        ...status(g, time),
      })),
    });
  });
  app.post("/api/groups/:id/recap", async (req, res) => {
    const id = req.params.id.toLowerCase();
    const { visitor, slot } = req.body || {};
    check(
      uuid(id) &&
        uuid(visitor) &&
        (slot === undefined ||
          (Number.isInteger(slot) && slot >= 0 && slot < 30)),
    );
    await transact(async (db) => {
      const {
        rows: [group],
      } = await db.query(
        "SELECT id,created,revealed,reveal_mode,reveal_at FROM groups WHERE id=$1 FOR NO KEY UPDATE",
        [id],
      );
      const time = now();
      check(
        group && (expires(group) === null || time < expires(group)),
        "Invitation unavailable.",
        404,
      );
      check(status(group, time).closed, "Results are locked.", 409);
      await latch(db, [group], time);
      // A personalized view also counts as opening this group's recap.
      const view = await db.query(
        "INSERT INTO recap_visits VALUES ($1,'browser',$2) ON CONFLICT DO NOTHING",
        [id, hash(id + ":" + visitor)],
      );
      if (slot !== undefined) {
        const {
          rows: [member],
        } = await db.query(
          "SELECT completed FROM members WHERE group_id=$1 AND slot=$2",
          [id, slot],
        );
        check(member);
        if (member.completed)
          await db.query(
            "INSERT INTO recap_visits VALUES ($1,'completed',$2) ON CONFLICT DO NOTHING",
            [id, hash(id + ":" + slot)],
          );
      }
      await db.query(
        "UPDATE return_metrics SET group_views=group_views+$1, personal_views=personal_views+$2",
        [view.rowCount, Number(slot !== undefined)],
      );
    });
    res.sendStatus(204);
  });
  async function groupRequest(req, res) {
    const { id, action } = req.params;
    check(uuid(id), "Invalid invitation.", 404);
    const { slot, answers, host, key, target, message } = req.body || {};
    const state = await transact(async (db) => {
      // Serialize reveal and ballot writes before evaluating the cutoff.
      const lock = action ? " FOR UPDATE" : " FOR NO KEY UPDATE";
      const {
        rows: [group],
      } = await db.query("SELECT * FROM groups WHERE id=$1" + lock, [id]);
      const time = now();
      check(
        group && (expires(group) === null || time < expires(group)),
        "This group has expired or the invitation is invalid.",
        404,
      );
      const { rows: members } = await db.query(
        "SELECT slot,name,completed,joined,prediction_key FROM members WHERE group_id=$1 ORDER BY slot",
        [id],
      );
      // (group_id, slot) is the roster primary key. Each completed slot counts once.
      group.done = members.filter((m) => m.completed).length;
      group.total = members.length;
      const visibility = status(group, time);
      const open = !visibility.closed;
      const validSlot = (i) =>
        Number.isInteger(i) && i >= 0 && i < members.length;
      if (!action) {
        await latch(db, [group], time);
        const response = {
          id,
          name: group.name,
          college: group.college_id,
          ...visibility,
          now: time,
          expires: expires(group),
          members: members.map(({ name, completed }) => ({ name, completed })),
          questions: group.questions.map((q) =>
            open ? { prompt: q.prompt } : q,
          ),
        };
        if (!open) {
          response.tallies = group.tallies;
          response.predictions = (
            await db.query(
              "SELECT target,message FROM predictions WHERE group_id=$1 ORDER BY id",
              [id],
            )
          ).rows;
        }
        return response;
      }
      if (action === "reveal") {
        check(
          group.reveal_mode == null &&
            !visibility.scheduled &&
            uuid(host) &&
            hash(host) === group.host_hash,
          "Only the host can reveal a manual group.",
          403,
        );
        await db.query("UPDATE groups SET revealed=true WHERE id=$1", [id]);
        return { ok: true };
      }
      check(open, "Voting has closed. Open the results.", 409);
      check(validSlot(slot));
      const member = members[slot];
      if (action === "join") {
        if (!member.joined) {
          await db.query(
            "UPDATE members SET joined=true WHERE group_id=$1 AND slot=$2",
            [id, slot],
          );
          await db.query("UPDATE totals SET participants=participants+1");
        }
        return { completed: member.completed };
      }
      check(uuid(key) && member.joined);
      if (action === "predict") {
        check(
          member.completed && member.prediction_key === hash(key),
          "Prediction already sent or unavailable.",
          409,
        );
        check(validSlot(target) && target !== slot);
        await db.query("INSERT INTO predictions VALUES($1,$2,$3,$4)", [
          id,
          randomUUID(),
          target,
          clean(message, 160),
        ]);
        await db.query(
          "UPDATE members SET prediction_key=null WHERE group_id=$1 AND slot=$2",
          [id, slot],
        );
        return { ok: true };
      }
      check(action === "vote");
      if (member.completed)
        return { duplicate: true, own: member.prediction_key === hash(key) };
      check(
        Array.isArray(answers) && answers.length === group.questions.length,
      );
      let votes = 0;
      answers.forEach((choice, i) => {
        if (choice === null) return;
        check(
          validSlot(choice) && choice !== slot,
          "Choose another member or skip this question.",
        );
        group.tallies[i][choice]++;
        votes++;
      });
      if (
        group.college_id &&
        group.created.getTime() < cutoff &&
        time < cutoff
      ) {
        // Shared locks allow concurrent scores, while finalization takes an exclusive lock.
        const {
          rows: [competition],
        } = await db.query("SELECT closed FROM college_competition FOR SHARE");
        check(
          !competition.closed && now() < cutoff,
          "Voting has closed. Open the results.",
          409,
        );
        await db.query(
          `INSERT INTO college_scores(college_id,participants) VALUES($1,1)
          ON CONFLICT(college_id) DO UPDATE SET participants=college_scores.participants+1`,
          [group.college_id],
        );
      }
      await db.query("UPDATE groups SET tallies=$2 WHERE id=$1", [
        id,
        JSON.stringify(group.tallies),
      ]);
      await db.query(
        "UPDATE members SET completed=true,prediction_key=$3 WHERE group_id=$1 AND slot=$2 AND NOT completed",
        [id, slot, hash(key)],
      );
      group.done++;
      await latch(db, [group], time);
      await db.query("UPDATE totals SET votes=votes+$1", [votes]);
      return { own: true };
    });
    res.json(state);
  }
  app.get("/api/groups/:id", groupRequest);
  app.post("/api/groups/:id/:action", groupRequest);
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Unknown request." }),
  );
  app.use((err, req, res, next) => {
    if (!err.status) console.error("Request failed", err.code || err.name);
    res.status(err.status || 500).json({
      error:
        err.status && !err.type
          ? err.message
          : "Could not save or load this request. Please retry.",
    });
  });
  return app;
}
export default makeApp();
