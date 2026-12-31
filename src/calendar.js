import { cutoff } from "./questions.js";

function utc(ms) {
  return new Date(ms)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}
// Fold on code-point boundaries, counting octets including the continuation space.
function fold(line) {
  const encoder = new TextEncoder();
  let out = "",
    size = 0;
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    if (size + bytes > 75) {
      out += "\r\n ";
      size = 1;
    }
    out += ch;
    size += bytes;
  }
  return out;
}
export function calendar(id, url, now, deadline = cutoff) {
  const title = "Your friends have spoken! 🎁";
  const description =
    "Your WhoGotVoted results are finally available.\nFind out what your friends actually think about you.\n\n" +
    url;
  const start = utc(deadline),
    end = utc(deadline + 15 * 60000);
  const google =
    "https://calendar.google.com/calendar/render?" +
    new URLSearchParams({
      action: "TEMPLATE",
      text: title,
      dates: start + "/" + end,
      details: description,
      ctz:
        deadline === cutoff
          ? "Asia/Kolkata"
          : Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  const content = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//WhoGotVoted//Wrapped 2026//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    "UID:" + id + "@whogotvoted.vercel.app",
    "DTSTAMP:" + utc(now),
    "DTSTART:" + start,
    "DTEND:" + end,
    "SUMMARY:" + title,
    "DESCRIPTION:" +
      description.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n"),
    "URL:" + url,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:PT0S",
    "DESCRIPTION:" + title,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
  return { google, content };
}
