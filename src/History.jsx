import React, { useState, useEffect } from "react";
import { ArrowRight, X } from "lucide-react";
import { api, read, save, storageKeys, Art, Countdown } from "./shared";
import { cutoff } from "./questions";

const key = (id) => "wrapped:" + id;
export function rememberedSlot(id) {
  const info = read(key(id));
  return info === false
    ? undefined
    : (info?.slot ?? read("member:" + id)?.slot);
}
export function remember(id, name, slot, participant, last = Date.now()) {
  // The key itself is the invitation reference. Never duplicate a host or ballot key.
  save(key(id), { name, slot, participant, last });
}
function records() {
  const ids = new Set();
  for (const k of storageKeys()) {
    const match =
      /^(?:wrapped|host|member):([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.exec(
        k,
      );
    if (match) ids.add(match[1]);
  }
  const entries = [];
  for (const id of ids) {
    const saved = read(key(id));
    if (saved === false) continue;
    const host = !!read("host:" + id);
    const slot = rememberedSlot(id);
    const valid = Number.isInteger(slot) && slot >= 0 && slot < 30;
    if (host || valid || saved)
      entries.push({
        id,
        host,
        slot: valid ? slot : undefined,
        name: typeof saved?.name === "string" ? saved.name : "Saved invitation",
        last: saved?.last || 0,
      });
  }
  return entries;
}
export function useHistory() {
  const [rows, setRows] = useState(records);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let request = 0,
      timer;
    async function reload() {
      if (document.hidden) return;
      const seq = ++request;
      clearTimeout(timer);
      const entries = records();
      if (!entries.length) {
        setRows([]);
        return;
      }
      let delay = 30000;
      try {
        const data = new Map();
        for (let i = 0; i < entries.length; i += 100) {
          const batch = entries
            .slice(i, i + 100)
            .map(({ id, slot }) => ({ id, slot }));
          const { groups, now } = await api("history", { entries: batch });
          if (seq !== request) return;
          const offset = now - Date.now();
          for (const g of groups) {
            data.set(g.id, { ...g, offset });
            if (g.scheduled && !g.closed)
              delay = Math.min(
                delay,
                Math.max(250, (g.revealAt ?? cutoff) - now),
              );
          }
        }
        const verified = entries.map((e) => {
          const g = data.get(e.id.toLowerCase());
          if (!g) return { ...e, missing: true };
          if (!read(key(e.id)))
            remember(e.id, g.name, e.slot, g.participant, e.last);
          return { ...e, ...g };
        });
        setRows(
          verified.sort(
            (a, b) =>
              Number(!!b.closed) - Number(!!a.closed) ||
              Number(!!a.missing) - Number(!!b.missing) ||
              b.last - a.last,
          ),
        );
        if (verified.every((g) => g.closed || g.missing)) return;
      } catch {
        if (seq !== request) return;
        setRows(entries.map((e) => ({ ...e, offline: true })));
      }
      timer = setTimeout(reload, delay);
    }
    function storage(e) {
      if (!e.key || /^(wrapped|member|host):/.test(e.key)) reload();
    }
    reload();
    document.addEventListener("visibilitychange", reload);
    window.addEventListener("pageshow", reload);
    window.addEventListener("storage", storage);
    return () => {
      ++request;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", reload);
      window.removeEventListener("pageshow", reload);
      window.removeEventListener("storage", storage);
    };
  }, [retry]);
  return {
    rows,
    remove(id) {
      // Suppress rediscovery of legacy keys without revoking host access.
      save(key(id), false);
      setRows((old) => old.filter((g) => g.id !== id));
      setRetry((x) => x + 1);
    },
  };
}
export function YourWrapped({ rows, remove }) {
  if (!rows.length) return null;
  return (
    <section id="your-wrapped" aria-labelledby="your-title">
      <h2 id="your-title">Your Wrapped 🎁</h2>
      <p>Saved on this browser</p>
      <div className="saved-list">
        {rows.map((g) => {
          const resume = g.participant && !g.completed;
          const dest = g.closed
            ? "/wait"
            : resume
              ? "/vote"
              : g.completed
                ? "/wait"
                : g.host
                  ? "/invite"
                  : "/join";
          const action = g.closed
            ? "Open My Wrapped"
            : resume
              ? "Continue Voting"
              : g.completed
                ? "View Waiting Room"
                : "Open Group";
          return (
            <article key={g.id} className={g.closed ? "live" : ""}>
              <div className="row">
                <Art id={g.closed ? 0 : resume ? 3 : 5} size={58} />
                <div className="grow min-w-0">
                  <small>
                    {g.host ? "Created" : "Joined"}
                    {g.participant ? " · " + g.participant : ""}
                  </small>
                  <h3>{g.name}</h3>
                </div>
                <button
                  className="icon"
                  aria-label={"Remove " + g.name + " from history"}
                  onClick={() => remove(g.id)}
                >
                  <X />
                </button>
              </div>
              {g.missing ? (
                <p>Expired or deleted</p>
              ) : g.total ? (
                <>
                  {g.closed ? (
                    <strong>Results are live! 🎉</strong>
                  ) : (
                    <>
                      <p>
                        {resume ? "Voting incomplete · " : ""}
                        {g.done}/{g.total} friends voted
                      </p>
                      {g.scheduled ? (
                        <Countdown
                          deadline={g.revealAt}
                          offset={g.offset}
                          waiting
                        />
                      ) : (
                        <p>
                          {g.revealMode === "all_voted"
                            ? "Waiting for " + (g.total - g.done) + " more"
                            : "Host controls the reveal"}
                        </p>
                      )}
                    </>
                  )}
                  <a
                    className={"btn " + (g.closed ? "primary" : "ghost")}
                    href={"#/g/" + g.id + dest}
                  >
                    {action}
                    <ArrowRight size={18} />
                  </a>
                </>
              ) : g.offline ? (
                <a className="link" href={"#/g/" + g.id}>
                  Couldn’t check status · Open group
                </a>
              ) : (
                <p>Checking invitation…</p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
