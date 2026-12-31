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
async function page(width = 390, height = 844, timezoneId) {
  const p = await browser.newPage({
    timezoneId,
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
// Convert only disposable fixtures to the legacy shape, never via a client option.
async function legacyFixture(tab) {
  await tab.getByText("Start voting").waitFor();
  await pool.query("UPDATE groups SET reveal_mode=NULL WHERE id=$1", [
    tab.url().split("/g/")[1].split("/")[0],
  ]);
  await tab.reload();
  await tab.getByText("Start voting").waitFor();
}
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
  await legacyFixture(voter);
  await click(voter, "Start voting");
  await voter.locator(".person").first().click();
  await voter.locator(".question").waitFor();
  for (let i = 0; i < 3; i++) {
    await voter.locator(".person").first().click();
    await voter.waitForTimeout(350);
  }
  await click(voter, "Lock My Votes");
  const reminder = voter.getByRole("link", { name: "Remind the Gang" });
  const invitation = new URL(
    await reminder.getAttribute("href"),
  ).searchParams.get("text");
  assert(
    invitation.includes("1/3") &&
      invitation.includes("December 31") &&
      invitation.includes("/#/g/"),
  );
  await voter.locator(".preview-frame img").waitFor();
  await voter.locator(".story-studio").scrollIntoViewIfNeeded();
  await snap(voter, "social-studio");
  await voter.setViewportSize({ width: 320, height: 740 });
  await snap(voter, "studio-small");
  await voter.setViewportSize({ width: 390, height: 844 });
  const preview = voter.locator(".preview-frame img");
  const original = await preview.getAttribute("alt");
  await click(voter, "Shuffle caption");
  assert.notEqual(await preview.getAttribute("alt"), original);
  for (const [i, name] of [
    "Midnight",
    "Postcard",
    "Snow globe",
    "Group progress",
  ].entries()) {
    await click(voter, name);
    if (i === 2) await voter.getByLabel("Hide group name").check();
    if (i === 3) await voter.getByLabel("Hide group name").uncheck();
    const image = await preview.getAttribute("alt");
    assert(image.includes(i === 3 ? "1/3 friends" : "3 questions answered"));
    assert.equal(image.includes("The Unemployed Avengers"), i !== 2);
    assert(!/Alice|Bob|Chris|#\/g/.test(image));
    const waiting = voter.waitForEvent("download");
    await click(voter, "Download");
    const card = await waiting;
    const bytes = await readFile(await card.path());
    assert.deepEqual(
      [bytes.readUInt32BE(16), bytes.readUInt32BE(20)],
      [1080, 1920],
    );
    await card.saveAs("qa/social-" + i + ".png");
  }
  await voter.evaluate(() => {
    Object.defineProperty(navigator, "canShare", {
      value: () => true,
      configurable: true,
    });
    Object.defineProperty(navigator, "share", {
      value: async ({ files }) => {
        window.sharedFile = files[0].name;
      },
    });
  });
  await click(voter, "Share");
  assert.equal(
    await voter.evaluate(() => window.sharedFile),
    "group-progress.png",
  );
  await voter.evaluate(() =>
    Object.defineProperty(navigator, "canShare", { value: () => false }),
  );
  const fallback = voter.waitForEvent("download");
  await click(voter, "Share");
  await fallback;
  console.log("Story templates, sharing, privacy and fallback verified");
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
  await ref.locator("#names").fill("Sam,Dev,Liz");
  await ref.locator("#names").press("Enter");
  await click(ref, "Create My Wrapped");
  await ref.getByText("Start voting").waitFor();
  const referred = await pool.query(
    "SELECT converted_visits,referred_groups FROM sharing_metrics",
  );
  assert.equal(Number(referred.rows[0].converted_visits), 1);
  assert.equal(Number(referred.rows[0].referred_groups), 1);
  const pending = voter.waitForEvent("download");
  await click(voter, "Save Story");
  const file = await pending;
  const png = await readFile(await file.path());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1920]);
  await file.saveAs("qa/college.png");
  await voter.getByRole("link", { name: "Create Another Wrapped" }).click();
  await voter.locator("#names").waitFor();
  const originalGroup = invitation.split("\n").at(-1);
  const route = base + "api/groups/" + originalGroup.split("/").at(-1);
  for (const slot of [1, 2]) {
    const join = await voter.request.post(route + "/join", { data: { slot } });
    assert(join.ok());
    const lock = await voter.request.post(route + "/vote", {
      data: { slot, key: randomUUID(), answers: [0, null, 0] },
    });
    assert(lock.ok());
  }
  await voter.goto(originalGroup);
  await voter.getByText("3 of 3 friends have voted").waitFor();
  assert.equal(
    await voter.getByRole("link", { name: "Remind the Gang" }).count(),
    0,
  );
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
  if (!process.argv.includes("--returns")) {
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
    await legacyFixture(p);
    console.log(
      "Group setup took",
      Math.round((Date.now() - started) / 1000),
      "seconds in automation",
    );
    await snap(p, "invite");
    const wa = new URL(
      await p.locator('a[href*="wa.me"]').getAttribute("href"),
    );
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
    await p.getByText("Copy Results Link").waitFor();
    assert.equal(await p.getByText("Add Calendar Reminder").count(), 0);
    const waitingMessage = new URL(
      await p
        .getByRole("link", { name: "Remind the Gang" })
        .getAttribute("href"),
    ).searchParams.get("text");
    assert(waitingMessage.includes("host") && waitingMessage.includes("1/7"));
    const personal = p.locator(".preview-frame img");
    assert(
      (await personal.getAttribute("alt")).includes("2 questions answered"),
    );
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
    await p.getByText("See My Awards").waitFor();
    await snap(p, "verdict");
    await download("Save My Card", "my-card");
    await p.evaluate(() => {
      Object.defineProperty(navigator, "canShare", { value: () => true });
      Object.defineProperty(navigator, "share", {
        value: async ({ files }) => {
          window.shared = files[0].name;
        },
      });
    });
    await click(p, "Share");
    assert.equal(await p.evaluate(() => window.shared), "my-wrapped.png");
    await click(p, "See My Awards");
    await p.locator(".winner").waitFor();
    await click(p, "Back to results");
    await click(p, "See Everyone’s Awards");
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
    await legacyFixture(narrow);
    const message = new URL(
      await narrow.locator('a[href*="wa.me"]').getAttribute("href"),
    ).searchParams.get("text");
    assert(message.includes("6 PM IST"));
    now = cutoff;
    await narrow.reload();
    await click(narrow, "See Everyone’s Awards");
    await narrow.getByText("No ballots this time").waitFor();
    console.log("scheduled reveal verified");
    await narrow.goto(base + "leaderboard");
    await narrow.getByText("College champion").waitFor();
    await snap(narrow, "champion");
    const {
      rows: [metrics],
    } = await pool.query("SELECT * FROM sharing_metrics");
    assert.equal(Number(metrics.share_clicks), 3);
    assert.equal(Number(metrics.native_handoffs), 2);
    assert(Number(metrics.downloads) >= 5);
    assert.equal(Number(metrics.create_another), 1);
    assert(Number(metrics.referral_visits) >= 2);
  }
  await returnFlow();
  await revealFlow();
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

async function returnFlow() {
  now = cutoff - 3600000;
  const a = await page(360, 800);
  const host = randomUUID(),
    id = randomUUID(),
    other = randomUUID(),
    gone = randomUUID();
  const link = base + "#/g/" + id;
  const post = async (path, data) => {
    const response = await a.request.post(base + "api/" + path, { data });
    assert(response.ok(), await response.text());
  };
  for (const [gid, name] of [
    [id, "Snow Day"],
    [other, "Roomies"],
  ]) {
    await post("groups", {
      id: gid,
      host,
      name,
      names: ["Asha", "Lee", "Sam"],
      prompts: ["One", "Two", "Three"],
    });
    await pool.query("UPDATE groups SET reveal_mode=NULL WHERE id=$1", [gid]);
    await post("groups/" + gid + "/join", { slot: 0 });
  }
  const key = randomUUID();
  await post("groups/" + id + "/vote", { slot: 0, key, answers: [1, 1, null] });
  await a.goto(base);
  await a.evaluate(
    ({ id, other, key, host, gone }) => {
      localStorage.setItem(
        "member:" + id,
        JSON.stringify({ slot: 0, key, locked: true }),
      );
      localStorage.setItem("host:" + other, JSON.stringify(host));
      localStorage.setItem("member:" + other, JSON.stringify({ slot: 0, key }));
      localStorage.setItem("member:" + gone, JSON.stringify({ slot: 0, key }));
    },
    { id, other, key, host, gone },
  );
  await a.reload();
  await a.getByText("Expired or deleted").waitFor();
  assert.equal(await a.locator(".saved-list article").count(), 3);
  await a
    .locator(".saved-list article")
    .filter({ hasText: "Expired" })
    .locator("button")
    .click();
  await a.getByText("Continue Voting").click();
  await a.locator(".question").waitFor();
  await a.goto(base + "#/");
  await a.getByRole("link", { name: "View Waiting Room" }).click();
  await a.waitForTimeout(650);
  await snap(a, "return-room");
  await a.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    }),
  );
  await click(a, "Copy Results Link");
  await a.getByText("Link copied").waitFor();
  assert.equal(await a.evaluate(() => window.copied), link);
  await click(a, "Add Calendar Reminder");
  const url = async (name) =>
    new URL(await a.getByRole("link", { name }).getAttribute("href"));
  assert(
    (await url("Save to WhatsApp")).searchParams.get("text").endsWith(link),
  );
  const google = await url("Add to Google Calendar");
  assert.equal(
    google.searchParams.get("dates"),
    "20261231T123000Z/20261231T124500Z",
  );
  assert(google.searchParams.get("details").endsWith(link));
  const pending = a.waitForEvent("download");
  await a.getByText(/Download .ics/).click();
  const event = await pending;
  const content = (await readFile(await event.path(), "utf8")).replace(
    /\r\n /g,
    "",
  );
  assert(
    content.includes("DTSTART:20261231T123000Z") &&
      content.includes("UID:" + id) &&
      content.includes(link) &&
      content.includes("BEGIN:VALARM") &&
      !content.includes(key),
  );
  await a.locator(".reminder").scrollIntoViewIfNeeded();
  await snap(a, "reminders");
  now = cutoff - 1600;
  await a.goto(link);
  await a.reload();
  await a.getByText("Copy Results Link").waitFor();
  now = cutoff;
  await a.getByText(/you survived the group chat/).waitFor({ timeout: 6000 });
  await snap(a, "zero-awards");
  await a.goto(base + "#/");
  await a.getByText("Your Wrapped 🎁").waitFor();
  await a.locator(".saved-jump.ready").click();
  await a.waitForTimeout(600);
  await snap(a, "saved");
  assert.equal(await a.getByText("Open My Wrapped").count(), 2);
  await a
    .locator("article")
    .filter({ hasText: "Snow Day" })
    .getByText("Open My Wrapped")
    .click();
  await a.getByText(/you survived the group chat/).waitFor();
  const fresh = await page(320, 720);
  await fresh.goto(link);
  await fresh.getByText("Who are you?").waitFor();
  await snap(fresh, "recover");
  await fresh.locator(".person").nth(1).click();
  await fresh.getByText("See My Awards").waitFor();
  assert.equal(
    await fresh.evaluate(() =>
      Object.keys(localStorage).some((k) => k.startsWith("host:")),
    ),
    false,
  );
  await fresh.reload();
  await fresh.getByText("See My Awards").waitFor();
  await fresh.evaluate(() => localStorage.clear());
  await fresh.reload();
  await click(fresh, "See Everyone’s Awards");
  await fresh.getByText("365 days.").waitFor();
  await fresh.close();
  const blocked = await page(360, 740);
  await blocked.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Disabled");
      },
    }),
  );
  await blocked.goto(link);
  await blocked.locator(".person").nth(0).click();
  await blocked.getByText(/you survived the group chat/).waitFor();
  await blocked.close();
  now = cutoff + 180 * 86400000;
  await a.goto(base + "#/");
  await a.getByText("Open My Wrapped").first().waitFor();
  assert.equal(await a.getByText("Open My Wrapped").count(), 2);
  await a.goto(link);
  await a.getByText(/you survived the group chat/).waitFor();
  const card = a.waitForEvent("download");
  await click(a, "Save My Card");
  assert.equal((await card).suggestedFilename(), "my-wrapped.png");
  assert.equal(
    await a.evaluate(
      (id) => JSON.parse(localStorage.getItem("host:" + id)),
      other,
    ),
    host,
  );
  await a.close();
  const {
    rows: [returns],
  } = await pool.query("SELECT * FROM return_metrics");
  assert(
    Number(returns.copy_clicks) > 0 && Number(returns.calendar_clicks) > 0,
  );
  assert(Number(returns.group_views) > 0 && Number(returns.personal_views) > 0);
  console.log(
    "Return flows, calendar, legacy storage, live unlock and long-term access passed",
  );
}

async function revealFlow() {
  now = cutoff + 3600000;
  const host = await page(360, 800, "Asia/Kolkata");
  const friend = await page(320, 720, "America/New_York");
  async function draft() {
    await host.goto(base + "#/create");
    await host.locator("#names").fill("Mia,Lee,Tom");
    await host.locator("#names").press("Enter");
    assert(
      await host.getByRole("radio", { name: /When everyone/ }).isChecked(),
    );
    assert.equal(await host.locator('input[type="date"]').count(), 0);
    await host.locator(".reveal-options").scrollIntoViewIfNeeded();
  }
  async function create() {
    await click(host, "Create My Wrapped");
    await host.getByText("Start voting").waitFor();
    return host.url().split("/g/")[1].split("/")[0];
  }
  await draft();
  await snap(host, "new-modes");
  const id = await create();
  await click(host, "View waiting room");
  await host.getByText("Waiting for 3 more friends").waitFor();
  assert.equal(
    await host.getByText("Reveal results", { exact: true }).count(),
    0,
  );
  const vote = async (slot) => {
    const url = base + "api/groups/" + id;
    assert((await host.request.post(url + "/join", { data: { slot } })).ok());
    assert(
      (
        await host.request.post(url + "/vote", {
          data: { key: randomUUID(), slot, answers: Array(15).fill(null) },
        })
      ).ok(),
    );
  };
  await vote(0);
  await host.reload();
  await host.getByText("1 of 3 friends have voted").waitFor();
  await snap(host, "all-voted-progress");
  await Promise.all([vote(1), vote(2)]);
  await host.getByText(/Everyone has voted!/).waitFor();
  await click(host, "View Results");
  await host.getByText("365 days.").waitFor();
  await draft();
  await host.getByRole("radio", { name: /Pick a date/ }).check();
  const date = host.locator('input[type="date"]'),
    time = host.locator('input[type="time"]');
  await date.fill("2020-01-01");
  await time.fill("21:00");
  await click(host, "Create My Wrapped");
  await host.getByRole("alert").waitFor();
  await date.fill("2027-01-10");
  await host
    .locator(".reveal-options .hint")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  await host.getByText(/Results unlock on.*(9|21):00/).waitFor();
  await snap(host, "custom-time");
  const timed = await create();
  const link = base + "#/g/" + timed;
  const due = Date.parse("2027-01-10T15:30:00Z");
  const data = await (
    await host.request.get(base + "api/groups/" + timed)
  ).json();
  assert.equal(data.revealAt, due);
  assert(!data.closed && !data.tallies);
  await friend.addInitScript(() => {
    Date.now = () => Date.parse("2030-01-01T00:00:00Z");
  });
  await friend.goto(link);
  await click(friend, "View waiting room");
  await friend.getByText(/Results unlock on.*10:30/).waitFor();
  await snap(friend, "scheduled-ny");
  now = due - 2000;
  await friend.reload();
  await friend.getByText("0 of 3 friends have voted").waitFor();
  now = due;
  await friend.getByText("No ballots this time").waitFor({ timeout: 6500 });
  assert.equal(await friend.getByText("Save My Card").count(), 0);
  await snap(friend, "empty-scheduled");
  await host.close();
  await friend.close();
  console.log(
    "New reveal modes, time zones, clock skew, empty result and automatic unlock passed",
  );
}
