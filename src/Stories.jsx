import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion } from "motion/react";
import {
  X,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  Download,
  Share2,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { Party, Art, Warning } from "./shared";
import { questions } from "./questions";
import { summarize, themes } from "./recap";
import { renderPoster, renderRankPoster, sendFile } from "./poster";
import Podium from "./Podium";
import "./story.css";
const sample = {
  name: "The Midnight Club",
  members: [
    "John Doe",
    "Jane Smith",
    "Riya",
    "Dev",
    "Adi",
    "Meera",
    "Kiara",
    "Liam",
    "Sim",
  ].map((name) => ({ name, completed: true })),
  questions: questions.slice(0, 3),
  tallies: [
    [7, 2, 0, 0, 0, 0, 0, 0, 0],
    [1, 5, 2, 1, 0, 0, 0, 0, 0],
    [1, 0, 4, 4, 0, 0, 0, 0, 0],
  ],
  predictions: [],
};
export default function Stories({ group = sample, personal, back }) {
  const demo = group === sample;
  const summary = useMemo(() => summarize(group), [group]);
  const { awards, participants, most, stars, closest, unanimous, votes } =
    summary;
  const slides = personal
    ? personal.won
    : participants
      ? [
          "intro",
          "stats",
          ...awards,
          ...group.predictions,
          "standings",
          "final",
        ]
      : ["empty"];
  const [index, setIndex] = useState(demo ? 2 : 0),
    [auto, setAuto] = useState(false),
    [hold, setHold] = useState(false);
  const [file, setFile] = useState(null),
    [error, setError] = useState("");
  const touch = useRef(null);
  const resume = useRef(6500);
  const previousIndex = useRef(index);
  const current = slides[index],
    final = current === "final",
    award = current?.winner ? current : null;
  const last = index === slides.length - 1;
  const standings = current === "standings";
  function go(i) {
    setIndex(Math.max(0, Math.min(slides.length - 1, i)));
    setHold(false);
  }
  useEffect(() => {
    if (previousIndex.current !== index) {
      resume.current = 6500;
      previousIndex.current = index;
    }
    if (!auto || hold || last) return;
    const start = performance.now();
    const id = setTimeout(() => go(index + 1), resume.current);
    return () => {
      clearTimeout(id);
      resume.current = Math.max(
        0,
        resume.current - (performance.now() - start),
      );
    };
  }, [index, auto, hold, last]);
  useEffect(() => {
    function keydown(e) {
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [index]);
  useEffect(() => {
    let active = true;
    setFile(null);
    setError("");
    if (final || award || standings)
      (standings
        ? renderRankPoster({ group, rows: summary.friends.rows })
        : renderPoster(group, summary, award, index)
      )
        .then((f) => {
          if (active) setFile({ index, f });
        })
        .catch(() => {
          if (active)
            setError("Couldn’t prepare the image. Reopen this slide to retry.");
        });
    return () => {
      active = false;
    };
  }, [index, group, summary]);
  function end(e) {
    const start = touch.current;
    setHold(false);
    touch.current = null;
    if (!start) return;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    if (Math.abs(dy) > 45 && Math.abs(dy) > Math.abs(dx)) return;
    if (Math.abs(dx) > 35) go(index + (dx < 0 ? 1 : -1));
    else if (Date.now() - start.time < 350 && !final && !standings) {
      const bounds = e.currentTarget.getBoundingClientRect();
      go(index + (e.clientX - bounds.left < bounds.width / 2 ? -1 : 1));
    }
  }
  const download = (share) => {
    setAuto(false);
    sendFile(file.f, share).catch(() =>
      setError("Please try downloading again."),
    );
  };
  return (
    <div className="theater">
      <section
        className="story"
        style={{ "--theme": themes[index % themes.length] }}
      >
        <div className="segments">
          {slides.map((_, i) => (
            <i key={i} className={i <= index ? "lit" : ""} />
          ))}
        </div>
        <div className="row storybar">
          {back && (
            <button
              className="icon"
              aria-label="Back to results"
              onClick={back}
            >
              <ChevronLeft />
            </button>
          )}
          <b>{demo ? "Sample Wrapped" : personal ? "My awards" : group.name}</b>
          {!last && (
            <button
              className="icon"
              aria-label={auto ? "Pause" : "Autoplay"}
              onClick={() => setAuto(!auto)}
            >
              {auto ? <Pause /> : <Play />}
            </button>
          )}
          <a href="#/" className="icon" aria-label="Close">
            <X />
          </a>
        </div>
        <motion.div
          key={index}
          className="slide"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.32 }}
          onPointerDown={(e) => {
            if (e.target.closest("button,a")) return;
            touch.current = { x: e.clientX, y: e.clientY, time: Date.now() };
            e.currentTarget.setPointerCapture(e.pointerId);
            setHold(true);
          }}
          onPointerUp={end}
          onPointerCancel={() => {
            touch.current = null;
            setHold(false);
          }}
        >
          {current === "intro" && (
            <>
              <Party />
              <Art id={5} size={175} />
              <p className="script">365 days.</p>
              <h2>
                Countless questionable decisions.
                <br />
                One unforgettable group.
              </h2>
              <p>Your 2026 Wrapped is here.</p>
            </>
          )}
          {current === "empty" && (
            <>
              <Art id={3} />
              <h2>No ballots this time</h2>
              <p>Voting closed before anyone locked in their votes.</p>
            </>
          )}
          {current === "stats" && (
            <>
              <Art id={2} size={110} />
              <h2>The year in numbers</h2>
              <div className="numbers">
                {[
                  [participants, "friends"],
                  [votes, "votes"],
                  [awards.length, "questions"],
                ].map(([number, label]) => (
                  <div key={label}>
                    <b>{number}</b>
                    {label}
                  </div>
                ))}
              </div>
              {unanimous && (
                <p>
                  Biggest consensus · {Math.round(unanimous.ratio * 100)}%<br />
                  <strong>{unanimous.prompt}</strong>
                </p>
              )}
              {closest && (
                <p>
                  Closest race
                  <br />
                  <strong>{closest.prompt}</strong>
                </p>
              )}
              {stars && (
                <p>
                  Most awards · {most}
                  <br />
                  <strong>{stars}</strong>
                </p>
              )}
            </>
          )}
          {award && (
            <>
              <Party />
              <motion.div
                initial={{ rotate: -13, scale: 0.65 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ type: "spring", damping: 10 }}
              >
                <Art id={award.art} size={168} />
              </motion.div>
              <h2>{award.title}</h2>
              <p>{award.prompt}</p>
              <motion.h3
                className={"winner " + (award.winner.length > 23 ? "long" : "")}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
              >
                {award.winner}
              </motion.h3>
              <motion.strong
                initial={{ scale: 0.7 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.42 }}
              >
                {award.result}
              </motion.strong>
              <div className="script">{award.caption}</div>
            </>
          )}
          {current?.message && (
            <>
              <Art id={4} size={120} />
              <div className="script">A 2027 prediction for</div>
              <h2>{group.members[current.target].name}</h2>
              <p>“{current.message}”</p>
            </>
          )}
          {standings && (
            <div className="friend-board">
              <h2>Group leaderboard</h2>
              <Podium rows={summary.friends.rows} privateBoard />
              <div className="friend-head">
                <span>Friend</span>
                <span>Awards</span>
                <span>Votes</span>
              </div>
              {summary.friends.rows.map((row) => (
                <div key={row.id} className="friend-line">
                  <b>
                    #{row.rank} · {row.name}
                  </b>
                  <span>{row.wins}</span>
                  <span>{row.votes}</span>
                  {!!row.titles.length && (
                    <small>{row.titles.join(" · ")}</small>
                  )}
                </div>
              ))}
              {summary.friends.achievements.map(([title, names]) => (
                <div key={title} className="distinction">
                  <b>{title}</b>
                  <div>{names.join(" & ")}</div>
                </div>
              ))}
            </div>
          )}
          {final && (
            <>
              <Art id={6} size={90} />
              <h2>
                Same idiots.
                <br />
                Another year.
              </h2>
              <p className="script">See you in 2027.</p>
              <div className="summary">
                {awards.map((a, i) => (
                  <button key={i} onClick={() => go(i + 2)}>
                    <span>
                      {a.title === "The Group Verdict" ? a.prompt : a.title}
                    </span>
                    <b>{a.winner}</b>
                  </button>
                ))}
              </div>
              <button className="link" onClick={() => go(index - 1)}>
                Group leaderboard
              </button>
              <button className="link" onClick={() => go(0)}>
                <RotateCcw size={18} />
                Replay Wrapped
              </button>
            </>
          )}
        </motion.div>
        <Warning text={error} />
        <div className="controls row">
          {index > 0 && (
            <button
              className="icon"
              aria-label="Previous story"
              onClick={() => go(index - 1)}
            >
              <ChevronLeft />
            </button>
          )}
          {(award || final || standings) && (
            <>
              <button
                disabled={file?.index !== index}
                className="btn ghost grow"
                onClick={() => download(false)}
              >
                <Download size={19} />
                {standings ? "Rank poster" : final ? "Poster" : "Save card"}
              </button>
              <button
                className="icon"
                aria-label="Share image"
                disabled={file?.index !== index}
                onClick={() => download(true)}
              >
                <Share2 />
              </button>
            </>
          )}
          {!last && (
            <button
              className={award || standings ? "icon" : "btn primary grow"}
              aria-label="Next story"
              onClick={() => go(index + 1)}
            >
              {!award && !standings && (index ? "See awards" : "Let’s go")}
              <ChevronRight />
            </button>
          )}
        </div>
        {last && personal && (
          <button className="link" onClick={back}>
            Back to My Wrapped
          </button>
        )}
        {(last || demo) && !personal && (
          <a className="link" href="#/create">
            Create your own Wrapped <ArrowRight size={18} />
          </a>
        )}
      </section>
    </div>
  );
}
