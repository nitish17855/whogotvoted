import React, { useState } from "react";
import { Check, Search, X } from "lucide-react";
import { api, useAction, Warning } from "./shared";
import { searchColleges, resolveCollege } from "./colleges";
import "./leaderboard.css";

export default function CollegePicker({ value, onChange }) {
  const college = resolveCollege(value);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [suggested, setSuggested] = useState(false);
  const { run, busy, error, setError } = useAction();
  const options = searchColleges(query).slice(0, 7);
  function select(id) {
    onChange(id);
    setQuery("");
    setOpen(false);
    setActive(0);
    setError("");
  }
  function navigate(e) {
    if (e.key === "Escape") setOpen(false);
    if (e.key === "Enter" && options[active] && open) {
      e.preventDefault();
      select(options[active].id);
    }
    if (["ArrowUp", "ArrowDown"].includes(e.key) && options.length) {
      e.preventDefault();
      setOpen(true);
      setActive(
        (active + (e.key === "ArrowUp" ? -1 : 1) + options.length) %
          options.length,
      );
    }
  }
  return (
    <div
      className="college-picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor="college">
        Represent your college 🎓 <small>Optional</small>
      </label>
      {college ? (
        <div className="row selected-college">
          <Check size={18} />
          <button
            id="college"
            onClick={() => {
              select(null);
              requestAnimationFrame(() =>
                document.querySelector("#college")?.focus(),
              );
            }}
          >
            {college.name}
          </button>
          <button aria-label="Remove college" onClick={() => select(null)}>
            <X size={20} />
          </button>
        </div>
      ) : (
        <>
          <div className="college-search">
            <Search size={19} />
            <input
              id="college"
              role="combobox"
              aria-controls="college-options"
              aria-expanded={open}
              aria-autocomplete="list"
              aria-activedescendant={
                open && options[active] ? "option-" + active : undefined
              }
              maxLength={100}
              autoComplete="off"
              placeholder="Type a name or abbreviation"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSuggested(false);
                setError("");
                setActive(0);
                setOpen(true);
              }}
              onKeyDown={navigate}
              onFocus={() => setOpen(true)}
              onClick={() => setOpen(true)}
            />
          </div>
          {open && (
            <div className="matches" onMouseDown={(e) => e.preventDefault()}>
              <div id="college-options" role="listbox">
                {options.map((c, i) => (
                  <button
                    key={c.id}
                    role="option"
                    id={"option-" + i}
                    aria-selected={active === i}
                    onClick={() => select(c.id)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              {query.trim().length >= 3 && !resolveCollege(query) && (
                <button
                  className="suggest"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const data = await api("colleges/suggest", {
                        name: query,
                      });
                      select(data.college || null);
                      setSuggested(!!data.submitted);
                    })
                  }
                >
                  Suggest “{query.trim()}” for review
                </button>
              )}
              {!options.length && query.trim().length < 3 && (
                <p>Enter the college name and city.</p>
              )}
            </div>
          )}
        </>
      )}
      {suggested && (
        <p role="status">
          Suggestion sent for review. You can continue without a college.
        </p>
      )}
      <Warning text={error} />
    </div>
  );
}
