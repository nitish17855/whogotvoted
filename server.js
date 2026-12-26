import express from "express";
import api, { makeApp } from "./api/index.js";
import { cutoff } from "./src/questions.js";
const server = express();
const production =
  process.argv.includes("--production") ||
  process.env.NODE_ENV === "production" ||
  process.env.VERCEL;
const simulate = !production && process.argv.includes("--manual");
if (simulate && new URL(process.env.DATABASE_URL).hostname !== "127.0.0.1")
  throw Error("Use a local database to preview manual reveals.");
const offset = Math.max(0, cutoff - Date.now());
server.use(
  simulate ? makeApp(() => Date.now() + offset, { preview: true }) : api,
);
if (production) {
  server.get("/leaderboard", (req, res) =>
    res.sendFile("index.html", { root: "dist" }),
  );
  server.use(express.static("dist"));
} else {
  const vite = await import("vite");
  const dev = await vite.createServer({ server: { middlewareMode: true } });
  server.use(dev.middlewares);
}
server.listen(process.env.PORT || 5173, "127.0.0.1", () =>
  console.log("Friend Group Wrapped ready"),
);
