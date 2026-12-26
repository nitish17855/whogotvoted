import { chromium, webkit } from "playwright";
import "./local-db.js";
import { randomUUID } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import express from "express";
import assert from "node:assert/strict";

import { cutoff } from "../src/questions.js";
await mkdir("qa", { recursive: true });
const schema = "qa_" + randomUUID().replaceAll("-", "");
process.env.PGOPTIONS = "-c search_path=" + schema;
const { makeApp, pool } = await import("../api/index.js");
await pool.query("CREATE SCHEMA " + schema);
assert.equal(
  (await pool.query("select current_schema() AS name")).rows[0].name,
  schema,
);
await pool.query(await readFile("db/schema.sql", "utf8"));
let now = cutoff;
const app = express();
app.use(makeApp(() => now));
app.get("/leaderboard", (req, res) =>
  res.sendFile("index.html", { root: "dist" }),
);
app.use(express.static("dist"));
const server = app.listen(0, "127.0.0.1");
const browser = process.argv.includes("--webkit")
  ? await webkit.launch()
  : await chromium.launch();
const base = "http://127.0.0.1:" + server.address().port + "/";
const errors = [];
async function page(width = 390, height = 844) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: width < 600,
    hasTouch: true,
  });
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return p;
}
async function snap(p, key) {
  await p.waitForTimeout(520);
  await p.screenshot({ path: "qa/" + key + ".png" });
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
}
const click = (p, n) => p.getByRole("button", { name: n, exact: true }).click();
const p = await page();
async function competitionFlow() {
  const voter = await page(390, 844);
  await voter.goto(base + "#/create");
  const field = voter.getByRole("combobox");
  await field.fill("NIT JSR");
  await snap(voter, "autocomplete");
  await voter.getByRole("option", { name: "NIT Jamshedpur" }).click();
  await voter.locator("#names").fill("Alice,Bob,Chris");
  await voter.locator("#names").press("Enter");
  for (let i = 15; i > 3; i--) await click(voter, "Delete question " + i);
  await click(voter, "Create My Wrapped");
  await click(voter, "Start voting");
  await voter.locator(".person").first().click();
  await voter.locator(".question").waitFor();
  for (let i = 0; i < 3; i++) {
    await voter.locator(".person").first().click();
    await voter.waitForTimeout(350);
  }
  await click(voter, "Lock My Votes");
  await voter.locator(".college-card").waitFor();
  await voter.locator(".college-card").scrollIntoViewIfNeeded();
  await snap(voter, "personal");
  const href = await voter.locator(".college-card a").getAttribute("href");
  const text = new URL(href).searchParams.get("text");
  assert(
    text.includes("NIT Jamshedpur") &&
      text.includes("WhoGotVoted") &&
      !text.includes("/g/"),
  );
  const link = text.split("\n").at(-1);
  const ref = await page(320, 740);
  await ref.goto(link);
  await ref.locator(".selected-college").getByText("NIT Jamshedpur").waitFor();
  await click(ref, "Remove college");
  await ref.getByRole("combobox").fill("IITB");
  await ref.getByRole("option", { name: "IIT Bombay" }).click();
  await snap(ref, "referral");
  const pending = voter.waitForEvent("download");
  await click(voter, "Save Story");
  const file = await pending;
  const png = await readFile(await file.path());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920]);
  await file.saveAs("qa/college.png");
  await voter.close();
  await ref.goto(base + "leaderboard");
  await ref.locator(".rank-row").first().waitFor();
  await snap(ref, "rank-small");
  await ref.getByRole("searchbox").fill("NIT JSR");
  assert.equal(await ref.locator(".rank-row").count(), 1);
  await ref.getByRole("searchbox").fill("");
  await ref.setViewportSize({ width: 1240, height: 940 });
  await snap(ref, "rank-wide");
  await ref.close();
}
try {
  now = cutoff - 86400000;
  await p.goto(base + "leaderboard");
  await p.getByText("The podium is wide open").waitFor();
  await snap(p, "empty-college");
  await p.goto("about:blank");
  // Isolated competitors submit ballots through the same API as the UI.
  const colleges = [
    "IIT Bombay",
    "BITS Goa",
    "VIT Vellore",
    "DTU",
    "IIIT Delhi",
    "IIT Delhi",
    "NIT Trichy",
    "NSUT",
    "NIT Patna",
    "IIT Kanpur",
  ];
  async function post(path, body) {
    const result = await p.request.post(base + "api/" + path, { data: body });
    assert(result.ok(), await result.text());
  }
  for (const [i, college] of colleges.entries()) {
    const id = randomUUID();
    await post("groups", {
      id,
      host: randomUUID(),
      names: ["One", "Two", "Three", "Four"],
      prompts: ["A", "B", "C"],
      college,
    });
    for (let slot = 0; slot < Math.max(1, 4 - i); slot++) {
      await post("groups/" + id + "/join", { slot });
      await post("groups/" + id + "/vote", {
        slot,
        key: randomUUID(),
        answers: [(slot + 1) % 4, null, null],
      });
    }
  }
  await competitionFlow();
  await p.goto(base);
  await p.locator(".rank-row").first().waitFor();
  assert.equal(await p.locator(".rank-row").count(), 10);
  await p.waitForTimeout(800);
  await snap(p, "landing");
  await p.setViewportSize({ width: 1440, height: 900 });
  await snap(p, "desktop");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByText("See a Sample Wrapped").click();
  await p.locator(".winner").waitFor();
  await click(p, "Next story");
  await p.locator(".slide h2").waitFor();
  await p.locator(".storybar a").click();
  now = cutoff;
  await p.getByText("Create Your Wrapped", { exact: true }).first().click();
  const started = Date.now();
  await p.locator("#names").fill("Aksat,Sayan,Riya,Meera,Dev,Pranav,Anu,Jay");
  await p.locator("#names").press("Enter");
  await click(p, "Remove Jay");
  await click(p, "Edit Anu");
  await p.locator("#names").fill("Nina");
  await p.locator("#names").press("Enter");
  await p
    .getByLabel("Question 2", { exact: true })
    .fill("Who is our group chef?");
  for (let i = 15; i > 3; i--) await click(p, "Delete question " + i);
  await p.reload();
  await p.getByText("Nina").waitFor();
  await click(p, "Create My Wrapped");
  await p.getByText("Start voting").waitFor();
  console.log(
    "Group setup took",
    Math.round((Date.now() - started) / 1000),
    "seconds in automation",
  );
  await snap(p, "invite");
  const wa = new URL(await p.locator('a[href*="wa.me"]').getAttribute("href"));
  const link = wa.searchParams.get("text").split("\n").at(-1);
  assert(link.includes("/#/g/"));
  assert(
    wa.searchParams.get("text").includes("our host") ||
      wa.searchParams.get("text").includes("Our host"),
  );
  console.log("invite verified");
  await click(p, "Start voting");
  await snap(p, "join");
  await p.locator(".person").first().click();
  await snap(p, "vote");
  assert.equal(await p.locator(".person").count(), 6);
  await p.locator(".person").first().click();
  await p.reload();
  await p.getByText("Who is our group chef?").waitFor();
  await click(p, "Back");
  await p.waitForTimeout(320);
  await p.locator(".person").first().click();
  await p.waitForTimeout(350);
  await click(p, "Skip question");
  await p.waitForTimeout(350);
  await p.locator(".person").first().click();
  await click(p, "Lock My Votes");
  await p.locator("select").selectOption("1");
  await p.getByLabel("Prediction", { exact: true }).fill("A trip to Goa!");
  await click(p, "Send prediction");
  await p.locator("select").waitFor({ state: "detached" });
  await snap(p, "wait");
  console.log("first vote and prediction");
  const friend = await page(1280, 800);
  await friend.goto(link);
  await friend.locator(".person").nth(1).click();
  await friend.locator(".question").waitFor();
  for (let i = 0; i < 3; i++) {
    await friend.locator(".person").first().click();
    await friend.waitForTimeout(360);
  }
  await click(friend, "Lock My Votes");
  await friend.getByText("2 of 7 friends have voted").waitFor();
  console.log("second session");
  await click(p, "Reveal results");
  await click(p, "Confirm reveal");
  await click(p, "Next story");
  await snap(p, "stats");
  await click(p, "Next story");
  await snap(p, "award");
  async function download(name, key) {
    const pending = p.waitForEvent("download");
    await click(p, name);
    const file = await pending;
    const png = await readFile(await file.path());
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.deepEqual(
      [png.readUInt32BE(16), png.readUInt32BE(20)],
      [1080, 1920],
    );
    await file.saveAs("qa/" + key + ".png");
  }
  await download("Save card", "card");
  for (let i = 0; i < 4; i++) await click(p, "Next story");
  await p.getByRole("heading", { name: "Group leaderboard" }).waitFor();
  await p.getByText("Main Character of 2026").waitFor({ state: "attached" });
  await snap(p, "friend-board");
  await download("Rank poster", "friend-poster");
  await click(p, "Next story");
  await download("Poster", "poster");
  await snap(p, "final");
  console.log("recap and images OK");
  await click(p, "Replay Wrapped");
  await p.getByText("365 days.").waitFor();
  const narrow = await page(320, 680);
  await narrow.goto(base);
  await snap(narrow, "small");
  now = cutoff - 5000;
  await narrow
    .getByText("Create Your Wrapped", { exact: true })
    .first()
    .click();
  await narrow.locator("#names").fill("Mia,Mo,Amy");
  await narrow.locator("#names").press("Enter");
  await click(narrow, "Create My Wrapped");
  await narrow.getByText("Start voting").waitFor();
  const message = new URL(
    await narrow.locator('a[href*="wa.me"]').getAttribute("href"),
  ).searchParams.get("text");
  assert(message.includes("6 PM IST"));
  now = cutoff;
  await narrow.reload();
  await narrow.getByText("No ballots this time").waitFor();
  console.log("scheduled reveal verified");
  await narrow.goto(base + "leaderboard");
  await narrow.getByText("College champion").waitFor();
  await snap(narrow, "champion");
  console.log("console errors", errors);
  assert.equal(errors.length, 0);
} catch (e) {
  console.log(errors);
  console.log(await p.locator("body").innerText());
  await snap(p, "failure");
  throw e;
} finally {
  await browser.close();
  server.close();
  await pool.query("DROP SCHEMA " + schema + " CASCADE");
  await pool.end();
}
