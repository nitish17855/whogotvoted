import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Download,
  Share2,
  Shuffle,
  MessageCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { Warning, useAction, invitation, localReveal } from "./shared";
import { sendFile } from "./poster";
import { socialPoster } from "./socialPoster";
import { track } from "./activity";
import { cutoff } from "./questions";
import "./sharing.css";

const captions = [
  "Somewhere in this world, my friends are anonymously judging me.",
  "I have officially contributed to my group’s downfall.",
  "New year, same friends. Hopefully.",
  "Democracy has never been this personal.",
  "I know things about my friends that should never have been put to a democratic vote.",
  "Anonymous voting was a mistake. Anyway, I voted.",
  "Just voted against my own friends. Let’s see who survives the reveal.",
];
function randomIndex(size) {
  return Math.floor(Math.random() * size);
}
function nextIndex(index, size) {
  return (index + 1 + randomIndex(size - 1)) % size;
}

function reminder(group, done, index) {
  const total = group.members.length;
  const left = total - done;
  const lines = [
    left === 1
      ? "One last friend is scared of democracy. 😭"
      : left + " people are probably scared of democracy. 😭",
    "Your friends have already started judging you. At least return the favour. 💀",
    "Attendance short hai bhai. Complete your contribution to the kalesh.",
  ];
  const policy =
    group.revealMode === "all_voted"
      ? "Results unlock when everyone has voted."
      : group.revealAt
        ? "Vote before " + localReveal(group.revealAt) + "."
        : group.scheduled
          ? "Vote before December 31, 6 PM IST."
          : "Vote before our host reveals the results.";
  return (
    "https://wa.me/?text=" +
    encodeURIComponent(
      done +
        "/" +
        total +
        " friends have voted.\n" +
        lines[index] +
        "\n\n" +
        policy +
        "\n" +
        invitation(group.id),
    )
  );
}
export function ProgressCard({ group, done }) {
  const [index, setIndex] = useState(() => randomIndex(3));
  const left = group.members.length - done;
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!group.scheduled) return;
    const ms = (group.revealAt ?? cutoff) - group.now;
    if (ms > 2147483647) return;
    const timer = setTimeout(() => setExpired(true), Math.max(0, ms));
    return () => clearTimeout(timer);
  }, [group.now, group.scheduled, group.revealAt]);
  return (
    <div className="vote-progress">
      <strong>
        {done} of {group.members.length} friends have voted
      </strong>
      <div className="progress">
        <div style={{ width: (100 * done) / group.members.length + "%" }} />
      </div>
      <p>
        {group.revealMode === "all_voted"
          ? left
            ? "Waiting for " +
              left +
              (left === 1 ? " more friend" : " more friends")
            : "Everyone has voted! Your results are ready."
          : left
            ? left +
              (left === 1 ? " friend is" : " friends are") +
              " still pretending to be busy."
            : "Everyone’s in. Let the suspense begin."}
      </p>
      {left > 0 && !group.closed && !expired && (
        <a
          className="btn whatsapp"
          href={reminder(group, done, index)}
          onClick={() => {
            track("whatsapp");
            setIndex(nextIndex(index, 3));
          }}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={18} />
          Remind the Gang
        </a>
      )}
    </div>
  );
}
export default function ShareStory({ group, answered, done }) {
  const personal = Number.isInteger(answered);
  const [progress, setProgress] = useState(!personal);
  const [template, setTemplate] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [index, setIndex] = useState(() => randomIndex(captions.length));
  const [preview, setPreview] = useState(null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const { run, busy, error } = useAction();
  const title = hidden ? "" : group.name;
  const total = group.members.length;
  const count = progress ? done : null;
  const caption = progress ? "" : captions[index];
  const revealText =
    group.revealMode === "all_voted"
      ? "Results when everyone votes"
      : group.revealAt
        ? localReveal(group.revealAt)
        : group.scheduled
          ? "Dec 31 • 6 PM IST"
          : "Results when the host reveals";
  const key = JSON.stringify([
    template,
    progress,
    title,
    caption,
    answered,
    count,
    total,
    revealText,
    retry,
  ]);
  useEffect(() => {
    let active = true,
      url;
    setFailed(false);
    socialPoster({
      template,
      progress,
      title,
      caption,
      answered,
      done: count,
      total,
      revealText,
    })
      .then((file) => {
        if (!active) return;
        url = URL.createObjectURL(file);
        setPreview({ url, file, key });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key]);
  const ready = preview?.key === key;
  const controls = ["Midnight", "Postcard", "Snow globe"];
  return (
    <section className="story-studio" aria-label="Share a Story">
      {personal ? (
        <div className="story-switch">
          {["My Story", "Group progress"].map((label, i) => (
            <button
              key={label}
              aria-pressed={progress === !!i}
              onClick={() => setProgress(!!i)}
            >
              {label}
            </button>
          ))}
        </div>
      ) : (
        <h3>Group progress Story</h3>
      )}
      <div className="story-layout">
        <div className="preview-frame" aria-live="polite">
          {ready ? (
            <motion.img
              key={key}
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.29 }}
              src={preview.url}
              alt={[
                title,
                progress
                  ? done + "/" + total + " friends have voted"
                  : caption + " " + answered + " questions answered",
                revealText,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          ) : failed ? (
            <button onClick={() => setRetry(retry + 1)}>Retry preview</button>
          ) : (
            <span>Drawing your Story…</span>
          )}
        </div>
        <div className="story-tools">
          <div className="design-picks" aria-label="Story template">
            {controls.map((label, i) => (
              <button
                key={label}
                aria-pressed={i === template}
                onClick={() => setTemplate(i)}
              >
                <i />
                {label}
              </button>
            ))}
          </div>
          <label>
            <input
              type="checkbox"
              checked={hidden}
              onChange={(e) => setHidden(e.target.checked)}
            />{" "}
            Hide group name
          </label>
          {!progress && (
            <button
              className="link"
              onClick={() => setIndex(nextIndex(index, captions.length))}
            >
              <Shuffle size={17} />
              Shuffle caption
            </button>
          )}
          <div className="social-actions">
            <button
              className="btn primary"
              disabled={!ready || busy}
              onClick={() => run(() => sendFile(preview.file, true))}
            >
              <Share2 size={18} />
              Share
            </button>
            <button
              className="btn ghost"
              disabled={!ready || busy}
              onClick={() => run(() => sendFile(preview.file, false))}
            >
              <Download size={18} />
              Download
            </button>
          </div>
          <Warning text={error} />
        </div>
      </div>
    </section>
  );
}
export function AnotherWrapped() {
  return (
    <section className="another">
      <h3>
        You just judged your friends.
        <br />
        Now let another friend group judge you. 👀
      </h3>
      <p>
        School friends? College gang? Hostel mates? Everyone deserves an annual
        performance review.
      </p>
      <a
        className="btn primary"
        href="#/create"
        onClick={() => track("another")}
      >
        Create Another Wrapped <ArrowRight size={20} />
      </a>
    </section>
  );
}
