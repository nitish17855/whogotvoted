import React, { useState, useEffect, lazy, useRef } from "react";
import { motion } from "motion/react";
import { cutoff } from "./questions";
import { PersonalCollege } from "./Leaderboard";
import {
  Check,
  ChevronLeft,
  ArrowRight,
  LockKeyhole,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import {
  api,
  save,
  read,
  Art,
  Countdown,
  Invite,
  Party,
  useAction,
  Warning,
} from "./shared";
const Stories = lazy(() => import("./Stories"));
function memberKey(id) {
  return "member:" + id;
}
function Person({ name, index, done = false, click, chosen }) {
  return (
    <button
      className={"person c" + (index % 4) + (chosen ? " chosen" : "")}
      onClick={click}
    >
      <Art id={6 + (index % 3)} size={42} />
      <span>{name}</span>
      {done ? <Check aria-label="Already voted" /> : <ChevronRight />}
    </button>
  );
}
export default function Group({ id, view }) {
  const [group, setGroup] = useState(),
    [failure, setFailure] = useState("");
  const { run, error, busy, setError } = useAction();
  const [member, setMember] = useState(() => read(memberKey(id)));
  const [confirm, setConfirm] = useState(false);
  const [lockedNow, setLockedNow] = useState(false);
  const host = read("host:" + id);
  const base = "groups/" + id;
  const latest = useRef(0);
  async function refresh() {
    const request = ++latest.current;
    try {
      const data = await api(base);
      if (latest.current === request) {
        setGroup((previous) =>
          previous?.closed && data.closed
            ? previous
            : { ...data, offset: data.now - Date.now() },
        );
        setFailure("");
      }
    } catch (e) {
      if (latest.current === request) {
        if (e.status === 404) setGroup(null);
        setFailure(e.message);
      }
    }
  }
  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (!document.hidden) refresh();
    }, 8000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [id]);
  useEffect(() => {
    if (!group?.scheduled || group.closed) return;
    const delay = cutoff - group.now;
    if (delay > 2147483646) return;
    const timer = setTimeout(refresh, Math.max(100, delay));
    return () => clearTimeout(timer);
  }, [group]);
  function storeMember(data) {
    save(memberKey(id), data);
    setMember(data);
  }
  function navigate(page) {
    setError("");
    location.hash = "/g/" + id + "/" + page;
    window.scrollTo(0, 0);
  }
  function join(slot) {
    run(async () => {
      const { completed } = await api(base + "/join", { slot });
      const saved = read("ballot:" + id + ":" + slot);
      storeMember({
        slot,
        key: saved?.key || crypto.randomUUID(),
        already: completed,
      });
      navigate(completed ? "wait" : "vote");
      await refresh();
    });
  }
  if (!group)
    return (
      <div className="panel stack">
        <Art id={7} />
        {failure ? (
          <>
            <Warning text={failure} />
            <button className="btn ghost" onClick={refresh}>
              Retry
            </button>
            <a href="#/">Back home</a>
          </>
        ) : (
          <h3>Opening your invitation…</h3>
        )}
      </div>
    );
  if (group.closed) return <Stories group={group} />;
  const slot = member?.slot;
  const done = group.members.filter((m) => m.completed).length;
  const waiting = view === "wait" || group.members[slot]?.completed;
  const showInvite = view === "invite" && host;
  const manual = host && !group.scheduled;
  const status = group.scheduled ? (
    <div>
      <Countdown offset={group.offset} />
      <small>December 31, 2026 at 6 PM IST</small>
    </div>
  ) : (
    <p>
      {host
        ? "Reveal from this browser when everyone’s ready."
        : "Waiting for your host to reveal the awards."}
    </p>
  );
  return (
    <section className="panel stack">
      <Warning text={failure || error} />
      {showInvite ? (
        <>
          <Party />
          <Art id={4} size={112} />
          <h2>{group.name}</h2>
          <p>
            Your private link is ready. Send it to your friends so everyone can
            vote.
          </p>
          <Invite group={group} />
          <button className="btn primary" onClick={() => navigate("join")}>
            Start voting <ArrowRight />
          </button>
          <button className="link" onClick={() => navigate("wait")}>
            View waiting room
          </button>
          {status}
        </>
      ) : waiting ? (
        <>
          <Art id={5} size={108} />
          {lockedNow && <Party />}
          <h2>
            {member?.already
              ? "This name has already voted."
              : member?.locked
                ? "Your votes are locked in."
                : group.name}
          </h2>
          {status}
          <div className="progress">
            <div style={{ width: (done / group.members.length) * 100 + "%" }} />
          </div>
          <strong>
            {done} of {group.members.length} friends have voted
          </strong>
          <div className="chips justify-center">
            {group.members.map((m, i) => (
              <span className={"status " + (m.completed ? "done" : "")} key={i}>
                {m.completed && <Check size={15} />}
                {m.name}
                {!m.completed && " · pending"}
              </span>
            ))}
          </div>
          {member?.locked && group.college && group.scheduled && (
            <PersonalCollege id={group.college} />
          )}
          {member?.locked && !member.predicted && (
            <Prediction
              group={group}
              member={member}
              finish={() => storeMember({ ...member, predicted: true })}
            />
          )}
          {manual &&
            (confirm ? (
              <>
                <p>
                  Close voting now? Friends who haven’t voted will miss out.
                </p>
                <button
                  disabled={busy}
                  className="btn primary"
                  onClick={() =>
                    run(async () => {
                      await api(base + "/reveal", { host });
                      await refresh();
                    })
                  }
                >
                  Confirm reveal
                </button>
                <button onClick={() => setConfirm(false)}>
                  Keep voting open
                </button>
              </>
            ) : (
              <button className="btn primary" onClick={() => setConfirm(true)}>
                Reveal results
              </button>
            ))}
          {!member?.locked && (
            <button
              className="link"
              onClick={() => {
                storeMember(null);
                navigate("join");
              }}
            >
              Choose your name
            </button>
          )}
          <Invite group={group} />
          <a className="link" href="#/create">
            Create your own Wrapped <ArrowRight />
          </a>
        </>
      ) : member && view === "vote" ? (
        <Voting
          key={slot}
          group={group}
          member={member}
          cancel={() => {
            storeMember(null);
            navigate("join");
          }}
          finish={async (own) => {
            setLockedNow(own);
            storeMember({ ...member, locked: own, already: !own });
            navigate("wait");
            await refresh();
          }}
        />
      ) : (
        <>
          <Art id={7} />
          <div className="script">{group.name}</div>
          <h2>Okay, who are you?</h2>
          <p>Choose your name. Your friends only see the group totals.</p>
          <div className="people">
            {group.members.map((m, i) => (
              <Person
                name={m.name}
                index={i}
                done={m.completed}
                key={i}
                click={() => {
                  if (!busy) join(i);
                }}
              />
            ))}
          </div>
          <button className="link" onClick={() => navigate("wait")}>
            View waiting room
          </button>
        </>
      )}
      <small>
        Group expires{" "}
        {new Date(group.expires).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}{" "}
        · <a href="#/privacy">Privacy</a>
      </small>
    </section>
  );
}
function Voting({ group, member, cancel, finish }) {
  const { slot, key } = member;
  const storage = "ballot:" + group.id + ":" + slot;
  const length = group.questions.length;
  const [{ index, answers }, setDraft] = useState(() =>
    read(storage, { index: 0, answers: Array(length).fill(null) }),
  );
  const { run, error, busy } = useAction();
  const last = useRef(0);
  function move(next, updated = answers) {
    if (next < 0) return cancel();
    const draft = { index: next, answers: updated, key };
    save(storage, draft);
    setDraft(draft);
    window.scrollTo(0, 0);
  }
  function pick(answer) {
    if (Date.now() - last.current < 250) return;
    last.current = Date.now();
    move(
      index + 1,
      answers.map((v, i) => (i === index ? answer : v)),
    );
  }
  function submit() {
    run(async () => {
      const result = await api("groups/" + group.id + "/vote", {
        slot,
        key,
        answers,
      });
      save(storage, null);
      await finish(!!result.own);
    });
  }
  return (
    <>
      <div className="row justify-between">
        <button
          className="icon"
          disabled={busy}
          onClick={() => move(index - 1)}
          aria-label="Back"
        >
          <ChevronLeft />
        </button>
        <strong>{group.members[slot].name}</strong>
        <b>
          {Math.min(index + 1, length)} / {length}
        </b>
      </div>
      <div className="progress">
        <div
          style={{ width: (100 * Math.min(index + 1, length)) / length + "%" }}
        />
      </div>
      {index < length ? (
        <motion.div
          className="stack"
          key={index}
          initial={{ opacity: 0.35, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.22 }}
        >
          <h2 className="question">{group.questions[index].prompt}</h2>
          <div className="people">
            {group.members.map(
              (m, i) =>
                i !== slot && (
                  <Person
                    key={i}
                    index={i}
                    name={m.name}
                    chosen={answers[index] === i}
                    click={() => pick(i)}
                  />
                ),
            )}
          </div>
          <button className="link" onClick={() => pick(null)}>
            Skip question <ArrowRight size={18} />
          </button>
        </motion.div>
      ) : (
        <>
          <Art id={3} />
          <h2>Ready to lock in?</h2>
          <p>
            {answers.filter((a) => a !== null).length} answered ·{" "}
            {answers.filter((a) => a === null).length} skipped
          </p>
          <Warning text={error} />
          <button disabled={busy} className="btn primary" onClick={submit}>
            <LockKeyhole />
            Lock My Votes
          </button>
        </>
      )}
    </>
  );
}
function Prediction({ group, member, finish }) {
  const { run, busy, error } = useAction();
  const [target, setTarget] = useState(""),
    [message, setMessage] = useState("");
  return (
    <div className="prediction stack">
      <h3>
        <Sparkles size={20} /> A 2027 prediction
      </h3>
      <p>Optional and anonymous. We’ll share it in the recap.</p>
      <select
        aria-label="Predict for"
        value={target}
        onChange={(e) => setTarget(e.target.value)}
      >
        <option value="">Choose a friend</option>
        {group.members.map(
          (m, i) =>
            i !== member.slot && (
              <option key={i} value={i}>
                {m.name}
              </option>
            ),
        )}
      </select>
      <textarea
        aria-label="Prediction"
        rows={2}
        maxLength={160}
        value={message}
        placeholder="In 2027, they’ll finally…"
        onChange={(e) => setMessage(e.target.value)}
      />
      <Warning text={error} />
      <div className="row">
        <button
          className="btn ghost grow"
          disabled={target === "" || !message.trim() || busy}
          onClick={() =>
            run(async () => {
              await api("groups/" + group.id + "/predict", {
                slot: member.slot,
                key: member.key,
                target: Number(target),
                message,
              });
              finish();
            })
          }
        >
          Send prediction
        </button>
        <button className="link" onClick={finish}>
          Skip
        </button>
      </div>
    </div>
  );
}
