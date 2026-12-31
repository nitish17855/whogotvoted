import React, { useState } from "react";
import { CalendarPlus, ChevronDown, MessageCircle } from "lucide-react";
import { Invite, invitation, Art, localReveal } from "./shared";
import { calendar } from "./calendar";
import { track } from "./activity";

export default function Reminder({ group }) {
  const [open, setOpen] = useState(false);
  const url = invitation(group.id);
  const when =
    group.revealMode === "all_voted"
      ? "when everyone has voted"
      : group.revealAt
        ? "on " + localReveal(group.revealAt)
        : group.scheduled
          ? "on December 31 at 6 PM IST"
          : "once our host reveals the awards";
  const text =
    "Don’t forget to check your Friend Group Wrapped " +
    when +
    ". 🎁\n\nLet’s see how many friendships survive.\n\n" +
    url;
  const event =
    group.scheduled && open
      ? calendar(group.id, url, group.now, group.revealAt)
      : null;
  return (
    <section className="reminder stack">
      <Art id={4} size={70} />
      <h3>Don’t disappear before the results 👀</h3>
      <p>
        Come back {when}. Save this link in case you switch devices or clear
        your browser data.
      </p>
      <Invite group={group} copyOnly results />
      {group.scheduled && (
        <button
          className="btn ghost"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <CalendarPlus size={20} />
          Add Calendar Reminder
          <ChevronDown size={16} />
        </button>
      )}
      {event && (
        <div className="calendar">
          <a
            href={event.google}
            target="_blank"
            rel="noreferrer"
            onClick={() => track("calendar")}
          >
            Add to Google Calendar ↗
          </a>
          <a
            download={"wrapped-" + group.id.slice(0, 8) + ".ics"}
            href={
              "data:text/calendar;charset=utf-8," +
              encodeURIComponent(event.content)
            }
            onClick={() => track("calendar")}
          >
            Apple Calendar · Download .ics
          </a>
          <small>
            {group.revealAt
              ? localReveal(group.revealAt)
              : "Dec 31 · 6–6:15 PM IST"}{" "}
            · Save in your calendar to finish.
          </small>
        </div>
      )}
      <a
        className="btn whatsapp"
        href={"https://wa.me/?text=" + encodeURIComponent(text)}
        target="_blank"
        rel="noreferrer"
        onClick={() => {
          track("results-whatsapp");
          track("whatsapp");
        }}
      >
        <MessageCircle size={20} />
        Save to WhatsApp
      </a>
      <small>Choose your own chat to keep the link private.</small>
    </section>
  );
}
