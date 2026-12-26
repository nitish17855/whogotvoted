import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  Download,
  MessageCircle,
  Search,
  ChevronDown,
  Snowflake,
} from "lucide-react";
import { api, Art, Countdown, Party, useAction, Warning } from "./shared";
import { competition, referral, whatsapp, snapshotTime } from "./competition";
import { searchColleges } from "./colleges";
import { cutoff } from "./questions";
import Podium from "./Podium";
import { track } from "./activity";

function useStandings(fresh = false) {
  const [snapshot, setSnapshot] = useState();
  const [failure, setFailure] = useState(false);
  useEffect(() => {
    let active = true,
      timer,
      loading = false;
    async function refresh() {
      if (document.hidden || loading || !active) return;
      loading = true;
      clearTimeout(timer);
      let delay = 30000;
      try {
        const data = await api(fresh ? "leaderboard?fresh=1" : "leaderboard");
        if (!active) return;
        setSnapshot({ ...data, offset: data.now - Date.now() });
        setFailure(false);
        if (data.closed) return;
        delay = Math.max(150, Math.min(delay, cutoff - data.now + 50));
      } catch {
        if (active) setFailure(true);
      } finally {
        loading = false;
      }
      if (active) timer = setTimeout(refresh, delay);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [fresh]);
  return { snapshot, failure };
}

function CollegeCard({ snapshot, id }) {
  const { busy, run, error } = useAction();
  const row = competition(snapshot.rankings, id);
  if (!row) return null;
  const { closed, now } = snapshot;
  return (
    <div className="college-card">
      <Art id={row.rank === 1 ? 2 : 0} size={60} />
      <h3>{row.name}</h3>
      <b>
        #{row.rank} · {row.points.toLocaleString()}{" "}
        {row.points === 1 ? "participant" : "participants"}
      </b>
      <p>{closed ? "Final standings · Class of 2026" : row.message}</p>
      <div className="rank-actions">
        <a
          className="btn whatsapp"
          target="_blank"
          rel="noreferrer"
          href={whatsapp(row, closed)}
          onClick={() => track("whatsapp")}
        >
          <MessageCircle size={18} /> Share with your college
        </a>
        <button
          className="btn ghost"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const { renderRankPoster, sendFile } = await import("./poster");
              const file = await renderRankPoster({
                college: row,
                closed,
                now,
              });
              await sendFile(file, false);
            })
          }
        >
          <Download size={18} />
          Save Story
        </button>
      </div>
      <small>{snapshotTime(now)}</small>
      <Warning text={error} />
    </div>
  );
}
export function PersonalCollege({ id }) {
  const { snapshot, failure } = useStandings(true);
  if (failure) return <p>College standings are temporarily unavailable.</p>;
  if (!snapshot || snapshot.closed) return null;
  return <CollegeCard snapshot={snapshot} id={id} />;
}

export default function Leaderboard({ full = false }) {
  const { snapshot, failure } = useStandings();
  const [query, setQuery] = useState(""),
    [expanded, setExpanded] = useState(null);
  const { rankings = [], closed = false, offset } = snapshot || {};
  const matches = query.trim()
    ? new Set(searchColleges(query).map((c) => c.id))
    : null;
  const rows = full
    ? rankings.filter((row) => !matches || matches.has(row.id))
    : rankings.slice(0, 10);
  const winners = rankings.filter((r) => r.rank === 1);
  const celebrating = closed && winners.length > 0;
  const selected = expanded && rows.find((r) => r.id === expanded);
  return (
    <section
      className={"showdown " + (full ? "full" : "preview")}
      aria-label="College leaderboard"
    >
      <div className="showdown-inner">
        <div className="eyebrow">
          <Snowflake size={16} />
          WhoGotVoted · 2026
          <Snowflake size={16} />
        </div>
        {celebrating ? (
          <>
            <Party />
            <div className="script">
              {winners.length === 1 ? "College champion" : "Joint champions"}
            </div>
            <h2>{winners.map((r) => r.name).join(" & ")}</h2>
            <p>Final standings · December 31, 6 PM IST</p>
          </>
        ) : (
          <>
            <h2>
              The Great College <em>Showdown</em>
            </h2>
            <p>
              {closed
                ? "Voting has ended."
                : "Every completed ballot earns your college one point."}
            </p>
            {!closed && snapshot && (
              <>
                <Countdown offset={offset} compact competition />
                <small>December 31, 2026 · 6 PM IST</small>
              </>
            )}
          </>
        )}
        {failure ? (
          <p role="alert">Standings unavailable. We’ll retry shortly.</p>
        ) : !snapshot ? (
          <p role="status">Checking the standings…</p>
        ) : !rankings.length ? (
          <div className="empty-stage">
            <Art id={0} size={110} />
            <h3>
              {closed
                ? "No college entries this year"
                : "The podium is wide open"}
            </h3>
            {!closed && (
              <p>
                Choose your college when you create a group, then lock in your
                votes.
              </p>
            )}
          </div>
        ) : (
          <>
            <Podium rows={rankings} />
            {full && (
              <div className="college-search">
                <Search size={19} />
                <input
                  type="search"
                  aria-label="Search colleges"
                  value={query}
                  maxLength={100}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search colleges"
                />
              </div>
            )}
            <div className="rank-list">
              <div className="rank-head">
                <span>Rank</span>
                <span>College</span>
                <span>Participants</span>
              </div>
              {rows.map((row) => (
                <motion.div
                  layout="position"
                  className="rank-item"
                  key={row.id}
                >
                  <button
                    className="rank-row"
                    aria-expanded={row.id === expanded}
                    onClick={() =>
                      setExpanded(row.id === expanded ? null : row.id)
                    }
                  >
                    <b>#{row.rank}</b>
                    <span>{row.name}</span>
                    <strong>
                      {row.points.toLocaleString()}
                      <ChevronDown size={16} />
                    </strong>
                  </button>
                  {selected?.id === row.id && (
                    <>
                      <CollegeCard snapshot={snapshot} id={row.id} />
                      {!closed && (
                        <a href={referral(row.id)} className="link">
                          Represent {row.name}
                          <ArrowRight size={18} />
                        </a>
                      )}
                    </>
                  )}
                </motion.div>
              ))}
              {!rows.length && <p>No ranked colleges match your search.</p>}
            </div>
          </>
        )}
        <div className="rank-actions">
          {!full && (
            <a className="btn ghost" href="/leaderboard">
              View Full Leaderboard <ArrowRight size={18} />
            </a>
          )}
          {full && (
            <a className="btn primary" href="/#/create">
              Create Your Wrapped <ArrowRight size={18} />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
