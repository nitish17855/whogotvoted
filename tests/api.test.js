import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { cutoff } from "../src/questions.js";
import { summarize } from "../src/recap.js";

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
    const response = await res.json();
    assert.equal(res.status, status, JSON.stringify(response));
    return response;
  }
  const visitor = randomUUID();
  for (let i = 0; i < 2; i++)
    assert.equal((await request("presence", { visitor })).online, 1);
  const setup = {
    id: randomUUID(),
    host: randomUUID(),
    name: "Snow",
    names: ["A", "B", "C"],
    prompts: ["Who?", "Why?", "When?"],
  };
  await request("groups", { ...setup, names: ["A", "b", " B "] }, 400);
  await request("groups", setup);
  await request("groups", setup);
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
  time = cutoff;
  await request(path + "/join", { slot: 2 }, 409);
  await request(path + "/vote", { slot: 0, key, answers: [1, 1, 1] }, 409);
  const closed = await request(path);
  assert.deepEqual(closed.predictions, [{ target: 1, message: "Win" }]);
  const { awards } = summarize(closed);
  assert.deepEqual(awards[0].winners, ["A", "B"]);
  assert.equal(awards[1].total, 0);
  assert.equal(awards[2].ratio, 1);
  const stats = await request("presence", { visitor });
  assert.deepEqual([stats.groups, stats.participants, stats.votes], [1, 2, 4]);
  const manual = { ...setup, id: randomUUID(), host: randomUUID() };
  await request("groups", manual);
  const late = "groups/" + manual.id;
  assert.equal((await request(late)).scheduled, false);
  await request(late + "/reveal", { host: randomUUID() }, 403);
  await request(late + "/reveal", { host: manual.host });
  assert.equal(summarize(await request(late)).participants, 0);
  time += 30 * 86400000;
  await request(late, null, 404);
  await pool.query("UPDATE groups SET created=now()-interval '31 days'");
  await request("cleanup", null, 403);
  await request("cleanup", null, 200, {
    Authorization: "Bearer " + process.env.CRON_SECRET,
  });
  assert.equal((await pool.query("SELECT * FROM members")).rowCount, 0);
  assert.equal((await pool.query("SELECT * FROM predictions")).rowCount, 0);
});
