import React, { useState, useEffect, useRef } from "react";
import {
  Plus,
  X,
  RotateCcw,
  ArrowRight,
  Pencil,
  Trash2,
  Check,
  Clock3,
  Users,
} from "lucide-react";
import {
  read,
  save,
  api,
  Art,
  useAction,
  Warning,
  localReveal,
} from "./shared";
import { questions } from "./questions";
import { attribution } from "./activity";
import { remember } from "./History";
import CollegePicker from "./CollegePicker";
import { resolveCollege } from "./colleges";
const defaults = questions.map((q) => q.prompt);
const initial = { name: "", names: [], prompts: defaults, input: "" };
function localTime(date, time) {
  if (!date || !time) return null;
  const d = new Date(date + "T" + time);
  const pad = (n) => String(n).padStart(2, "0");
  // Local constructors can silently normalize an invalid date or a DST gap.
  if (
    !Number.isFinite(d.getTime()) ||
    d.getFullYear() > 9999 ||
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-") !==
      date ||
    pad(d.getHours()) + ":" + pad(d.getMinutes()) !== time
  )
    return null;
  return d;
}
export default function Create({ referral, offset = 0 }) {
  const [draft, setDraft] = useState(() => {
    const saved = read("draft", initial);
    const college = resolveCollege(referral);
    return college ? { ...saved, college: college.id } : saved;
  });
  useEffect(() => {
    if (referral) history.replaceState(null, "", "/#/create");
  }, [referral]);
  const { name, names, prompts, input } = draft;
  const { revealMode = "all_voted", date = "", time = "" } = draft;
  const scheduled = revealMode === "scheduled";
  const reveal = scheduled ? localTime(date, time) : null;
  const [editing, setEditing] = useState(-1),
    [note, setNote] = useState("");
  const { busy, error, run, setError } = useAction();
  const field = useRef();
  useEffect(() => {
    save("draft", draft);
  }, [draft]);
  function update(patch) {
    setDraft((d) => ({ ...d, ...patch }));
  }
  function addNames(value) {
    const entries = value
      .split(/[,\n]/)
      .map((v) => v.trim())
      .filter(Boolean);
    const next = [...names];
    if (!entries.length) {
      setNote("Enter a friend\u2019s name first.");
      return names;
    }
    if (editing >= 0 && entries.length > 1) {
      setNote("Edit one name at a time.");
      return;
    }
    let warning = "";
    for (const entry of entries) {
      if (entry.length > 32) {
        warning = "Keep each name under 33 characters.";
        continue;
      }
      if (
        next.some(
          (n, i) => i !== editing && n.toLowerCase() === entry.toLowerCase(),
        )
      ) {
        warning =
          "Duplicate names skipped. Use a nickname for friends with the same name.";
        continue;
      }
      if (editing >= 0) next[editing] = entry;
      else if (next.length < 30) next.push(entry);
      else warning = "You can add up to 30 people.";
    }
    setNote(warning);
    if (warning && editing >= 0) return;
    setEditing(-1);
    update({ names: next, input: "" });
    field.current.focus();
    return next;
  }
  function focusAddedQuestion() {
    const area = document.querySelector(".questions .row:last-child textarea");
    area.focus({ preventScroll: true });
    area.scrollIntoView({ block: "center" });
  }
  function submit() {
    run(async () => {
      const roster = input.trim() ? addNames(input) : names;
      if (!roster || roster.length < 3)
        throw Error("Add at least three friends to get started.");
      if (prompts.some((p) => !p.trim()))
        throw Error("Fill in or remove the empty questions.");
      if (scheduled && (!reveal || reveal.getTime() <= Date.now() + offset))
        throw Error("Pick a valid date and time in the future.");
      const previous = read("pending");
      const id = previous?.id || crypto.randomUUID(),
        host = previous?.host || crypto.randomUUID();
      if (!save("host:" + id, host))
        throw Error("Allow site storage to save your private host key.");
      save("pending", { id, host });
      await api("groups", {
        ...attribution(),
        id,
        host,
        name: name.trim(),
        names: roster,
        college: draft.college,
        revealMode,
        revealAt: reveal?.toISOString(),
        prompts,
      });
      save("pending", null);
      remember(id, name.trim());
      save("draft", null);
      location.hash = "/g/" + id + "/invite";
    });
  }
  return (
    <section className="panel create">
      <Art id={8} size={76} />
      <h2>Gather your gang</h2>
      <p>One link. A whole year of inside jokes.</p>
      <fieldset disabled={busy}>
        <label>
          Group name <small>Optional</small>
          <input
            value={name}
            maxLength={60}
            placeholder="The Unemployed Avengers"
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <CollegePicker
          value={draft.college}
          onChange={(college) => update({ college })}
        />
        <label htmlFor="names">
          Your friends <small>{names.length} / 30</small>
        </label>
        <p className="hint">
          Add 3–30 people, including yourself if you’re voting.
        </p>
        <div className="row">
          <input
            ref={field}
            id="names"
            placeholder="Type or paste names"
            value={input}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                addNames(input);
              }
            }}
            onChange={(e) => {
              const v = e.target.value;
              if (v.endsWith(",")) addNames(v);
              else update({ input: v });
            }}
            onPaste={(e) => {
              const value = e.clipboardData.getData("text");
              if (/[,\n]/.test(value)) {
                e.preventDefault();
                addNames(value);
              }
            }}
          />
          <button
            className="icon"
            aria-label={editing >= 0 ? "Save name" : "Add name"}
            onClick={() => addNames(input)}
          >
            {editing >= 0 ? <Check /> : <Plus />}
          </button>
        </div>
        {note && <p className="hint">{note}</p>}
        <div className="chips">
          {names.map((n, i) => (
            <div key={n} className={"chip c" + (i % 4)}>
              <button
                aria-label={"Edit " + n}
                onClick={() => {
                  setEditing(i);
                  update({ input: n });
                  field.current.focus();
                }}
              >
                {n}
                <Pencil size={13} />
              </button>
              <button
                aria-label={"Remove " + n}
                onClick={() => {
                  update({
                    names: names.filter((_, j) => i !== j),
                    input: editing >= 0 ? "" : input,
                  });
                  setEditing(-1);
                }}
              >
                <X size={17} />
              </button>
            </div>
          ))}
        </div>
        <label>
          Questions <small>{prompts.length} / 25</small>
        </label>
        <p className="hint">
          Keep these or make them yours. Everyone gets the same set.
        </p>
        <button
          className="btn ghost w-full"
          disabled={prompts.length >= 25}
          onClick={() => {
            update({ prompts: [...prompts, ""] });
            requestAnimationFrame(() => focusAddedQuestion());
          }}
        >
          <Plus />
          Add your own question
        </button>
        <div className="stack questions">
          {prompts.map((p, i) => (
            <div className="row" key={i}>
              <small>{i + 1}</small>
              <textarea
                aria-label={"Question " + (i + 1)}
                maxLength={160}
                rows={2}
                placeholder="Who’s most likely to…"
                value={p}
                onChange={(e) =>
                  update({
                    prompts: prompts.map((v, j) =>
                      i === j ? e.target.value : v,
                    ),
                  })
                }
              />
              <button
                className="icon"
                disabled={prompts.length === 3}
                aria-label={"Delete question " + (i + 1)}
                onClick={() =>
                  update({ prompts: prompts.filter((_, j) => j !== i) })
                }
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>

        <button className="link" onClick={() => update({ prompts: defaults })}>
          <RotateCcw size={15} /> Restore defaults
        </button>
        <fieldset className="reveal-options">
          <legend>When should the results be revealed?</legend>
          {[
            [
              "all_voted",
              Users,
              "When everyone has voted",
              "Results unlock automatically as soon as your entire group finishes voting.",
            ],
            [
              "scheduled",
              Clock3,
              "Pick a date & time",
              "Everyone gets to see the results together at a time you choose.",
            ],
          ].map(([mode, Icon, title, description]) => (
            <label className="reveal-choice" key={mode}>
              <Icon size={22} />
              <span>
                {title}
                <small>{description}</small>
              </span>
              <input
                type="radio"
                name="reveal"
                value={mode}
                checked={revealMode === mode}
                onChange={(e) => {
                  setError("");
                  update({ revealMode: mode });
                  if (mode === "scheduled") {
                    const options = e.currentTarget.closest("fieldset");
                    requestAnimationFrame(() =>
                      options.scrollIntoView({ block: "end" }),
                    );
                  }
                }}
              />
            </label>
          ))}
          {scheduled && (
            <>
              <div className="reveal-fields">
                <label>
                  Date
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => {
                      setError("");
                      update({ date: e.target.value });
                    }}
                  />
                </label>
                <label>
                  Time
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => {
                      setError("");
                      update({ time: e.target.value });
                    }}
                  />
                </label>
              </div>
              <small>
                Time zone · {Intl.DateTimeFormat().resolvedOptions().timeZone}
              </small>
              <p aria-live="polite" className="hint">
                {date &&
                  time &&
                  (!reveal || reveal.getTime() <= Date.now() + offset
                    ? "Pick a valid future time."
                    : "Results unlock on " + localReveal(reveal))}
              </p>
            </>
          )}
        </fieldset>
      </fieldset>
      <div className="stickyAction">
        <Warning text={error} />
        <button className="btn primary w-full" onClick={submit} disabled={busy}>
          {busy ? "Creating…" : "Create My Wrapped"}
          <ArrowRight />
        </button>
        <small>
          Names and questions lock when you create.{" "}
          <a href="#/privacy">Privacy</a>
        </small>
      </div>
    </section>
  );
}
