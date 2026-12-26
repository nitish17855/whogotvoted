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
        req.path === "/groups"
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
          { creation: 25, suggest: 10, vote: 90, actions: 300 }[category],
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
  app.get("/api/cleanup", async (req, res) => {
    check(
      process.env.CRON_SECRET &&
        req.headers.authorization === "Bearer " + process.env.CRON_SECRET,
      "Unauthorized",
      403,
    );
    await pool.query(
      "DELETE FROM groups WHERE created <= now()-interval '30 days'; DELETE FROM presence WHERE touched<=now()-interval '90 seconds'; DELETE FROM requests WHERE expires<=now()",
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
      const created = await db.query(
        "INSERT INTO groups(id,name,created,host_hash,questions,tallies,college_id) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",
        [
          id,
          name,
          new Date(now()),
          hash(host),
          JSON.stringify(saved),
          JSON.stringify(counts),
          college?.id ?? null,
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
    });
    res.json({ id });
  });
  async function groupRequest(req, res) {
    const { id, action } = req.params;
    check(uuid(id), "Invalid invitation.", 404);
    const { slot, answers, host, key, target, message } = req.body || {};
    const state = await transact(async (db) => {
      // Serialize reveal and ballot writes before evaluating the cutoff.
      const lock = action ? " FOR UPDATE" : " FOR SHARE";
      const {
        rows: [group],
      } = await db.query("SELECT * FROM groups WHERE id=$1" + lock, [id]);
      const time = now();
      check(
        group && time < group.created.getTime() + 30 * day,
        "This group has expired or the invitation is invalid.",
        404,
      );
      const scheduled = group.created.getTime() < cutoff;
      const open = scheduled ? time < cutoff : !group.revealed;
      const { rows: members } = await db.query(
        "SELECT slot,name,completed,joined,prediction_key FROM members WHERE group_id=$1 ORDER BY slot",
        [id],
      );
      const validSlot = (i) =>
        Number.isInteger(i) && i >= 0 && i < members.length;
      if (!action) {
        const response = {
          id,
          name: group.name,
          college: group.college_id,
          scheduled,
          now: time,
          closed: !open,
          expires: group.created.getTime() + 30 * day,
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
          !scheduled && uuid(host) && hash(host) === group.host_hash,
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
      if (group.college_id && scheduled) {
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
