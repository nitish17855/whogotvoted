import React, { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { ChevronRight, Download, Share2, ArrowRight } from "lucide-react";
import { Art, Party, read, Warning } from "./shared";
import { remember, rememberedSlot } from "./History";
import { summarize, personalRecap } from "./recap";
import Stories from "./Stories";
import { socialPoster } from "./socialPoster";
import { sendFile } from "./poster";

const percent = (n) => Number((100 * n).toFixed(1)) + "%";
const captions = [
  "Apparently, I was the problem.",
  "I demand a recount. And a snack.",
  "My friends have kept receipts.",
  "Adding this to my CV.",
  "The group chat owes me an explanation.",
];
function Personal({ person, group, open, choose }) {
  const [file, setFile] = useState(),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  const [caption] = useState(() =>
    person.wins
      ? captions[Math.floor(Math.random() * captions.length)]
      : Math.random() < 0.5
        ? "I survived the group chat."
        : "No trophies. No evidence.",
  );
  useEffect(() => {
    let active = true;
    socialPoster({ person, caption, template: 0 })
      .then((f) => {
        if (active) setFile(f);
      })
      .catch(() => {
        if (active) setError("Couldn’t prepare your card.");
      });
    return () => {
      active = false;
    };
  }, [person, caption, attempt]);
  const download = (share) =>
    sendFile(file, share).catch(() =>
      setError("Please try downloading again."),
    );
  const first = person.favorites[0];
  return (
    <motion.section
      className="panel stack verdict"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Party />
      <div className="eyebrow">2026 · {group.name}</div>
      <Art id={person.wins ? 2 : 7} size={98} />
      <h2>
        <span>{person.name},</span>{" "}
        {person.wins
          ? "your friends have spoken."
          : "you survived the group chat."}
      </h2>
      <p>
        {group.revealMode === "all_voted"
          ? "Everyone has voted! Your results are ready."
          : person.wins
            ? "You made memories. They kept receipts."
            : person.votes
              ? "You got votes, but no trophies. Suspiciously well played."
              : "No votes. Either you’re very normal or they’re protecting you."}
      </p>
      <div className="verdict-stats">
        {[
          [person.votes, "Votes"],
          [person.wins, "Awards"],
          [person.rank ? "#" + person.rank : "—", "Group rank"],
        ].map(([n, label]) => (
          <div key={label}>
            <b>{n}</b>
            {label}
          </div>
        ))}
      </div>
      <div className="evidence">
        {first && (
          <>
            <small>
              Most votes · {first.count}{" "}
              {person.favorites.length > 1 ? "each" : ""}
            </small>
            <h3>{first.title}</h3>
            {person.favorites.length > 1 && (
              <details>
                <summary>+ {person.favorites.length - 1} tied</summary>
                {person.favorites.slice(1).map((c, i) => (
                  <p key={i}>{c.title}</p>
                ))}
              </details>
            )}
          </>
        )}
        <p>
          <strong>{percent(person.share)}</strong> of all valid votes ·{" "}
          <strong>{percent(person.bestShare)}</strong> personal best on a
          question
        </p>
      </div>
      {person.wins > 0 && (
        <button className="btn primary" onClick={() => open("mine")}>
          See My Awards <ArrowRight />
        </button>
      )}
      <button
        className={"btn " + (person.wins ? "ghost" : "primary")}
        onClick={() => open("all")}
      >
        {group.revealMode === "all_voted"
          ? "View Results"
          : "See Everyone’s Awards"}
      </button>
      <div className="my-export">
        <div className="script">“{caption}”</div>
        <div className="row">
          <button
            className="btn ghost grow"
            disabled={!file}
            onClick={() => download(false)}
          >
            <Download size={19} />
            Save My Card
          </button>
          <button
            className="btn ghost grow"
            disabled={!file}
            onClick={() => download(true)}
          >
            <Share2 size={19} />
            Share
          </button>
        </div>
        <small>Includes your name and results. No private link.</small>
        <Warning text={error} />
        {error && !file && (
          <button
            className="link"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </button>
        )}
      </div>
      <button className="link" onClick={choose}>
        Choose a different name
      </button>
    </motion.section>
  );
}

export default function Results({ group, host }) {
  const [slot, setSlot] = useState(() => rememberedSlot(group.id));
  const summary = useMemo(() => summarize(group), [group]);
  const person = useMemo(
    () => personalRecap(group, summary, slot),
    [group, summary, slot],
  );
  const empty = group.revealMode === "scheduled" && !summary.participants;
  const [view, setView] = useState(() =>
    empty ? "all" : person ? "personal" : "choose",
  );
  const show = (next) => {
    setView(next);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    if (person || host)
      remember(group.id, group.name, person?.id, person?.name);
  }, [person, group, host]);
  useEffect(() => {
    if (view !== "personal" && view !== "all") return;
    const visitor = read("visitor");
    if (!visitor) return;
    fetch("/api/groups/" + group.id + "/recap", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitor,
        slot: view === "personal" ? slot : undefined,
      }),
    }).catch(() => {});
  }, [view, slot, group.id]);
  if (view === "mine" || view === "all")
    return (
      <Stories
        group={group}
        personal={view === "mine" ? person : null}
        back={empty ? undefined : () => show(person ? "personal" : "choose")}
      />
    );
  if (view === "personal")
    return (
      <Personal
        group={group}
        person={person}
        open={show}
        choose={() => show("choose")}
      />
    );
  return (
    <section className="panel stack">
      <Party />
      <Art id={0} size={92} />
      <div className="script">{group.name}</div>
      <h2>Who are you?</h2>
      <p>
        {group.revealMode === "all_voted"
          ? "Everyone has voted! Your results are ready."
          : "The wait is over."}{" "}
        Pick your name for a personal recap, or go straight to the group awards.
      </p>
      <button className="btn primary" onClick={() => show("all")}>
        {group.revealMode === "all_voted"
          ? "View Results"
          : "See Everyone’s Awards"}{" "}
        <ArrowRight />
      </button>
      <div className="people">
        {group.members.map((m, i) => (
          <button
            className={"person c" + (i % 4)}
            key={i}
            onClick={() => {
              setSlot(i);
              show("personal");
            }}
          >
            <Art id={6 + (i % 3)} size={42} />
            <span>{m.name}</span>
            <ChevronRight />
          </button>
        ))}
      </div>
      <small>
        Only personalizes your view. Anyone with the invitation can see the same
        results.
      </small>
    </section>
  );
}
