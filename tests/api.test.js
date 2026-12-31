import test from "node:test";
import "./local-db.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { cutoff } from "../src/questions.js";
import { personalRecap } from "../src/recap.js";
import { calendar } from "../src/calendar.js";
import { summarize } from "../src/recap.js";
import { competition } from "../src/competition.js";
import { searchColleges } from "../src/colleges.js";

test("aliases, typo matching and achievements with shared and skipped awards", () => {
  for (const query of [
    "NIT JSR",
    "N.I.T. Jamshedpr",
    "National Institute of Technology Jamshedpur",
  ])
    assert.equal(searchColleges(query)[0].name, "NIT Jamshedpur");
  const members = ["Jo", "Bo", "Al", "Zoe"].map((name) => ({
    name,
    completed: true,
  }));
  const questions = ["Shared", "Close", "Big", "Skipped"].map((title) => ({
    title,
  }));
  const { friends } = summarize({
    members,
    questions,
    tallies: [
      [1, 1, 1, 1],
      [1, 2, 0, 0],
      [0, 0, 3, 0],
      [0, 0, 0, 0],
    ],
  });
  assert.deepEqual(
    friends.rows.map((r) => [r.name, r.wins, r.votes, r.rank]),
    [
      ["Al", 2, 4, 1],
      ["Bo", 2, 3, 2],
      ["Jo", 1, 2, 3],
      ["Zoe", 1, 1, 4],
    ],
  );
  assert.deepEqual(friends.rows[0].titles, ["Shared", "Big"]);
  assert.deepEqual(
    friends.achievements.map((a) => a[1]),
    [["Al", "Bo"], ["Al"], ["Al"], ["Bo"]],
  );
  const zero = summarize({
    members,
    questions: questions.slice(0, 1),
    tallies: [[0, 0, 0, 0]],
  });
  assert.equal(zero.friends.achievements.length, 0);
  assert(zero.friends.rows.every((r) => r.rank === 1 && r.wins === 0));
});

test("private group lifecycle on isolated PostgreSQL tables", async (t) => {
  const schema = "test_" + randomUUID().replaceAll("-", "");
  process.env.PGOPTIONS = "-c search_path=" + schema;
  const { makeApp, pool } = await import("../api/index.js");
  let time = cutoff - 100;
  const server = makeApp(() => time).listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    await pool.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
    await pool.end();
  });
  await pool.query("CREATE SCHEMA " + schema);
  assert.equal(
    (await pool.query("select current_schema() AS name")).rows[0].name,
    schema,
  );
  await pool.query(
    await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"),
  );
  async function request(path, data, status = 200, headers = {}) {
    const res = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      data
        ? {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(data),
          }
        : { headers },
    );
    const response = res.status === 204 ? null : await res.json();
    assert.equal(res.status, status, JSON.stringify(response));
    return response;
  }
  const visitor = randomUUID();
  for (let i = 0; i < 2; i++)
    assert.equal((await request("presence", { visitor })).online, 1);
  const setup = {
    visit: randomUUID(),
    returning: true,
    id: randomUUID(),
    host: randomUUID(),
    name: "Snow",
    names: ["A", "B", "C"],
    prompts: ["Who?", "Why?", "When?"],
  };
  await request("groups", { ...setup, names: ["A", "b", " B "] }, 400);
  await request("groups", setup);
  await request("groups", setup);
  // Reproduce a legacy record on the disposable schema, including a creation retry.
  await pool.query("UPDATE groups SET reveal_mode=NULL WHERE id=$1", [
    setup.id,
  ]);
  await request("groups", setup);
  await request("activity", { event: "referral", visit: setup.visit }, 204);
  await request("activity", { event: "whatsapp" }, 204);
  await request("activity", { event: "forged" }, 400);
  const {
    rows: [metrics],
  } = await pool.query("SELECT * FROM sharing_metrics");
  for (const key of [
    "referral_visits",
    "converted_visits",
    "referred_groups",
    "returning_groups",
    "whatsapp",
  ])
    assert.equal(Number(metrics[key]), 1);
  assert.equal(Number(metrics.native_handoffs), 0);
  const path = "groups/" + setup.id;
  const early = await request(path);
  assert.equal(early.scheduled, true);
  assert.equal(early.tallies, undefined);
  assert.equal(early.host_hash, undefined);
  await request(path + "/reveal", { host: setup.host }, 403);
  const key = randomUUID();
  await request(path + "/join", { slot: 0 });
  await request(path + "/vote", { slot: 0, key, answers: [0, 1, 1] }, 400);
  const submissions = await Promise.all(
    [1, 2].map(() =>
      request(path + "/vote", { slot: 0, key, answers: [1, null, 2] }),
    ),
  );
  assert.equal(submissions.filter((r) => r.duplicate).length, 1);
  await request(
    path + "/predict",
    { slot: 0, key, target: 1, message: "Win" },
    200,
  );
  await request(
    path + "/predict",
    { slot: 0, key, target: 1, message: "Again" },
    409,
  );
  await request(path + "/join", { slot: 1 });
  await request(path + "/vote", {
    slot: 1,
    key: randomUUID(),
    answers: [0, null, 2],
  });
  assert.equal((await request(path)).predictions, undefined);
  const history = {
    entries: [{ id: setup.id, slot: 0 }, { id: randomUUID() }],
  };
  const saved = await request("history", history);
  assert.deepEqual(saved.groups, [
    {
      id: setup.id,
      name: "Snow",
      participant: "A",
      completed: true,
      done: 2,
      total: 3,
      closed: false,
      scheduled: true,
    },
  ]);
  await request(path + "/recap", { visitor, slot: 0 }, 409);
  await pool.query(
    await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"),
  );
  time = cutoff;
  await request(path + "/join", { slot: 2 }, 409);
  await request(path + "/vote", { slot: 0, key, answers: [1, 1, 1] }, 409);
  const closed = await request(path);
  assert.deepEqual(closed.predictions, [{ target: 1, message: "Win" }]);
  const { awards } = summarize(closed);
  assert.deepEqual(awards[0].winners, ["A", "B"]);
  assert.equal(awards[1].total, 0);
  assert.equal(awards[2].ratio, 1);
  const me = personalRecap(closed, summarize(closed), 0);
  assert.equal(me.wins, 1);
  assert.equal(me.votes, 1);
  assert.equal(me.rank, 2);
  assert.equal(me.share, 0.25);
  assert.equal(me.bestShare, 0.5);
  assert.equal(me.favorites.length, 1);
  assert.equal((await request("history", history)).groups[0].closed, true);
  for (const slot of [0, 0, 1, 2, undefined])
    await request(path + "/recap", { visitor, slot }, 204);
  await request(path + "/recap", { visitor, slot: 4 }, 400);
  assert.equal(
    (await pool.query("SELECT * FROM recap_visits WHERE kind='completed'"))
      .rowCount,
    2,
  );
  for (const event of [
    "returning",
    "returning",
    "calendar",
    "results-whatsapp",
    "results-copy",
    "personal-download",
  ])
    await request("activity", { event, visit: visitor }, 204);
  assert.equal(
    (await pool.query("SELECT * FROM returning_browsers")).rowCount,
    1,
  );
  const {
    rows: [counts],
  } = await pool.query("SELECT * FROM return_metrics");
  assert.equal(Number(counts.personal_views), 4);
  for (const k of [
    "group_views",
    "calendar_clicks",
    "whatsapp_saves",
    "copy_clicks",
    "personal_downloads",
  ])
    assert.equal(Number(counts[k]), 1);
  const event = calendar(
    setup.id,
    "https://whogotvoted.vercel.app/#/g/" + setup.id,
    time,
  );
  assert(
    event.content.split("\r\n").every((line) => Buffer.byteLength(line) <= 75),
  );
  assert(event.content.includes("DTEND:20261231T124500Z"));
  assert(!event.content.includes(setup.host));
  const stats = await request("presence", { visitor });
  assert.deepEqual([stats.groups, stats.participants, stats.votes], [1, 2, 4]);
  time = cutoff - 5000;
  assert.deepEqual((await request("leaderboard")).rankings, []);
  await request("colleges/suggest", { name: "Missing College" });
  await request("colleges/suggest", { name: "Missing-COLLEGE" });
  assert.equal(
    (await pool.query("SELECT * FROM college_suggestions")).rowCount,
    1,
  );
  assert.equal(
    (await request("colleges/suggest", { name: "NIT JSR" })).college,
    "nitjamshedpur",
  );
  await request(
    "groups",
    { ...setup, id: randomUUID(), college: "Unknown name" },
    400,
  );
  async function groupFor(college) {
    const id = randomUUID();
    await request("groups", { ...setup, id, college });
    await pool.query("UPDATE groups SET reveal_mode=NULL WHERE id=$1", [id]);
    return "groups/" + id;
  }
  async function cast(path, slot) {
    await request(path + "/join", { slot });
    await Promise.all(
      [1, 2].map(() =>
        request(path + "/vote", {
          slot,
          key: randomUUID(),
          answers: [(slot + 1) % 3, null, (slot + 2) % 3],
        }),
      ),
    );
  }
  const nit = await groupFor("NIT JSR");
  assert.equal((await request(nit)).college, "nitjamshedpur");
  assert.equal((await request("leaderboard")).rankings.length, 0);
  await cast(nit, 0);
  await cast(await groupFor("NIT Jamshedpur"), 0);
  const iit = await groupFor("IITB");
  await Promise.all([cast(iit, 0), cast(iit, 1)]);
  await cast(await groupFor("DTU"), 0);
  await cast(await groupFor("NSUT"), 0);
  const live = await request("leaderboard");
  assert.deepEqual(
    live.rankings.map((r) => [r.points, r.rank]),
    [
      [2, 1],
      [2, 1],
      [1, 3],
      [1, 3],
    ],
  );
  assert.deepEqual(Object.keys(live.rankings[0]).sort(), [
    "id",
    "name",
    "points",
    "rank",
  ]);
  assert.equal(competition(live.rankings, "dtu").needed, 2);
  assert.equal(competition(live.rankings, "iitbombay").needed, 0);
  assert.equal((await request(nit)).tallies, undefined);
  time = cutoff;
  const final = await request("leaderboard");
  assert.equal(final.closed, true);
  await cast(await groupFor("DTU"), 1);
  assert.deepEqual((await request("leaderboard")).rankings, live.rankings);
  const manual = { ...setup, id: randomUUID(), host: randomUUID() };
  await request("groups", manual);
  await pool.query("UPDATE groups SET reveal_mode=NULL WHERE id=$1", [
    manual.id,
  ]);
  const late = "groups/" + manual.id;
  assert.equal((await request(late)).scheduled, false);
  await request(late + "/reveal", { host: randomUUID() }, 403);
  await request(late + "/reveal", { host: manual.host });
  assert.equal(summarize(await request(late)).participants, 0);
  const snapshot = async () =>
    (await pool.query("SELECT * FROM groups WHERE id=$1", [setup.id])).rows;
  const roster = async () =>
    (
      await pool.query(
        "SELECT * FROM members WHERE group_id=$1 ORDER BY slot",
        [setup.id],
      )
    ).rows;
  const before = await snapshot(),
    people = await roster();
  const migration = await readFile(
    new URL("../db/reveal-settings.sql", import.meta.url),
    "utf8",
  );
  await pool.query(migration);
  await pool.query(migration);
  time += 180 * 86400000;
  assert.equal((await request(late)).closed, true);
  assert.equal((await request("history", history)).groups[0].closed, true);
  // Age one legacy fixture in real database time to exercise the daily cleanup.
  await pool.query(
    "UPDATE groups SET created=now()-interval '370 days' WHERE id=$1",
    [nit.split("/")[1]],
  );
  await request("cleanup", null, 403);
  await request("cleanup", null, 200, {
    Authorization: "Bearer " + process.env.CRON_SECRET,
  });
  assert.equal((await request(nit)).closed, true);
  const reopened = await request(path);
  assert.deepEqual(reopened.tallies, closed.tallies);
  assert.deepEqual(reopened.questions, closed.questions);
  assert.deepEqual(reopened.predictions, closed.predictions);
  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(await roster(), people);
  await request(path + "/recap", { visitor, slot: 0 }, 204);
  assert.equal(
    (await pool.query("SELECT * FROM recap_visits WHERE kind='completed'"))
      .rowCount,
    2,
  );
  assert.deepEqual((await request("leaderboard")).rankings, live.rankings);

  const fresh = { ...setup, id: randomUUID(), college: "DTU" };
  const all = "groups/" + fresh.id;
  await request("groups", fresh);
  assert.equal((await request(all)).revealMode, "all_voted");
  async function locked(route) {
    const group = await request(route);
    assert.equal(group.closed, false);
    assert.equal(group.tallies, undefined);
    assert.equal(group.predictions, undefined);
    assert.deepEqual(Object.keys(group.questions[0]), ["prompt"]);
    await request(route + "/reveal", { host: fresh.host }, 403);
    await request(route + "/recap", { visitor }, 409);
  }
  await locked(all);
  for (const slot of [0, 1, 2]) await request(all + "/join", { slot });
  const submit = (route, slot, answers, status = 200) =>
    request(route + "/vote", { slot, key: randomUUID(), answers }, status);
  await submit(all, 0, [1, 1, 1]);
  await submit(all, 0, [1, 1, 1]);
  await submit(all, 1, [0], 400);
  await locked(all);
  const progress = async (id) =>
    (await request("history", { entries: [{ id }] })).groups[0];
  assert.equal((await progress(fresh.id)).done, 1);
  await Promise.all([
    submit(all, 1, [null, null, null]),
    submit(all, 2, [0, null, null]),
  ]);
  const ready = await request(all);
  assert.equal(ready.closed, true);
  assert.deepEqual(ready.tallies, [
    [1, 1, 0],
    [0, 1, 0],
    [0, 1, 0],
  ]);
  assert.equal((await progress(fresh.id)).done, 3);
  await submit(all, 2, [0, null, null], 409);
  await request(all + "/recap", { visitor }, 204);
  assert.equal(
    (await pool.query("SELECT revealed FROM groups WHERE id=$1", [fresh.id]))
      .rows[0].revealed,
    true,
  );
  const due = time + 45 * 86400000;
  const reminder = calendar(
    fresh.id,
    "https://example.test/#/g/" + fresh.id,
    time,
    due,
  );
  assert.equal(
    new URL(reminder.google).searchParams.get("dates").split("/")[0],
    new Date(due).toISOString().replace(/[-:]/g, "").replace(".000Z", "Z"),
  );
  assert(
    reminder.content.includes(
      "DTSTART:" +
        new URL(reminder.google).searchParams.get("dates").split("/")[0],
    ),
  );
  const schedule = {
    ...fresh,
    id: randomUUID(),
    revealMode: "scheduled",
    revealAt: new Date(due).toISOString(),
  };
  for (const revealAt of [
    undefined,
    123,
    "invalid",
    "2028-02-31T12:00:00Z",
    new Date(time - 1).toISOString(),
    new Date(time).toISOString(),
  ]) {
    await request("groups", { ...schedule, revealAt }, 400);
  }
  for (const revealMode of [null, "host", "all_voted"])
    await request("groups", { ...schedule, revealMode }, 400);
  const timed = "groups/" + schedule.id;
  await request("groups", schedule);
  const empty = { ...schedule, id: randomUUID() };
  await request("groups", empty);
  await cast(timed, 0);
  assert.equal((await request(timed)).revealAt, due);
  assert.equal((await progress(schedule.id)).closed, false);
  time = due - 1;
  await locked(timed);
  time = due;
  assert.equal((await progress(schedule.id)).closed, true);
  await submit(timed, 1, [0, 0, 0], 409);
  assert.equal(summarize(await request(timed)).participants, 1);
  assert.equal(summarize(await request("groups/" + empty.id)).participants, 0);
  await request("groups", schedule);
  time = due - 100;
  assert.equal((await request(timed)).closed, true);
  assert.deepEqual((await request("leaderboard")).rankings, live.rankings);
  await request(all, null, 404);
  // Retain the existing cleanup contract for new groups, including cascading rows.
  await pool.query(
    "UPDATE groups SET created=now()-interval '31 days' WHERE id=$1",
    [fresh.id],
  );
  await request("cleanup", null, 200, {
    Authorization: "Bearer " + process.env.CRON_SECRET,
  });
  for (const table of ["members", "recap_visits"]) {
    assert.equal(
      (
        await pool.query("SELECT 1 FROM " + table + " WHERE group_id=$1", [
          fresh.id,
        ])
      ).rowCount,
      0,
    );
  }
  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(await roster(), people);
});
