import React, { useState, useEffect } from "react";
import { Check, Copy, MessageCircle, Clock3 } from "lucide-react";
import { cutoff } from "./questions";
import { track } from "./activity";

const temporary = new Map();
export function storageKeys() {
  let keys = [];
  try {
    keys = Object.keys(localStorage);
  } catch {}
  return [...keys, ...temporary.keys()];
}
export function read(key, fallback = null) {
  if (temporary.has(key)) return temporary.get(key) ?? fallback;
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    temporary.delete(key);
    return true;
  } catch {
    temporary.set(key, value);
    return false;
  }
}
export async function api(path, body) {
  const response = await fetch(
    "/api/" + path,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await response
    .json()
    .catch(() => ({ error: "Connection interrupted. Please try again." }));
  if (!response.ok || data.error)
    throw Object.assign(new Error(data.error || "Please try again."), {
      status: response.status,
    });
  return data;
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run, setError };
}
export function Countdown({
  deadline = cutoff,
  offset = 0,
  compact = false,
  competition = false,
  waiting = false,
}) {
  const [time, setTime] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(
    0,
    Math.ceil((deadline - Math.max(Date.now(), time) - offset) / 1000),
  );
  if (!left)
    return (
      <span className="timer">
        {competition
          ? "Finalizing results…"
          : waiting
            ? "Checking results…"
            : "Vote now. Reveal together."}
      </span>
    );
  return (
    <div className={"timer " + (compact ? "compact" : "")}>
      <span>
        <Clock3 size={16} /> {competition ? "Closes in" : "Results in"}
      </span>
      {[
        Math.floor(left / 86400),
        Math.floor(left / 3600) % 24,
        Math.floor(left / 60) % 60,
        left % 60,
      ].map((n, i) => (
        <b key={i}>
          {String(n).padStart(2, "0")}
          <small>{"dhms"[i]}</small>
        </b>
      ))}
    </div>
  );
}
export const invitation = (id) => location.origin + "/#/g/" + id;
export function localReveal(value) {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}
export function Invite({ group, copyOnly = false, results = false }) {
  const [copied, setCopied] = useState(false),
    [failed, setFailed] = useState(false);
  const url = invitation(group.id);
  const text =
    "We’re making our 2026 Friend Group Wrapped! 🏆\nVote anonymously and find out who wins.\n" +
    (group.revealMode === "all_voted"
      ? "Results unlock when everyone has voted."
      : group.revealAt
        ? "Results unlock on " + localReveal(group.revealAt) + "."
        : group.scheduled
          ? "Results on December 31 at 6 PM IST."
          : "Our host will reveal the results.") +
    "\n" +
    url;
  async function copy() {
    if (results) track("results-copy");
    try {
      await navigator.clipboard.writeText(url);
      setFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="stack">
      {!copyOnly && (
        <a
          onClick={() => track("whatsapp")}
          className="btn whatsapp"
          target="_blank"
          rel="noreferrer"
          href={"https://wa.me/?text=" + encodeURIComponent(text)}
        >
          <MessageCircle /> Share on WhatsApp
        </a>
      )}
      <button className="btn ghost" aria-live="polite" onClick={copy}>
        {copied ? <Check /> : <Copy />}
        {copied
          ? "Link copied"
          : results
            ? "Copy Results Link"
            : "Copy invitation link"}
      </button>
      {failed && (
        <input
          aria-label="Select invitation link"
          readOnly
          onFocus={(e) => e.target.select()}
          value={url}
        />
      )}
    </div>
  );
}
export function Art({ id = 6, size = 90 }) {
  return (
    <img
      className="art"
      src={"/" + id + ".webp"}
      alt=""
      width={size}
      height={size}
    />
  );
}
export function Warning({ text }) {
  return text ? (
    <p role="alert" className="error">
      {text}
    </p>
  ) : null;
}
export function Party() {
  return (
    <div className="party" aria-hidden>
      {Array.from({ length: 36 }, (_, i) => (
        <i
          key={i}
          style={{
            "--x": Math.sin(i * 7) * 45 + "vw",
            "--y": -(10 + (i % 7) * 7) + "vh",
            background: ["#ff5068", "#ffe299", "#98e9ff"][i % 3],
          }}
        />
      ))}
    </div>
  );
}
