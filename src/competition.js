export function competition(rows, id) {
  const college = rows.find((row) => row.id === id);
  if (!college) return null;
  // The last higher score is the closest one. Any ties at our score are skipped.
  const above = rows.filter((row) => row.points > college.points);
  const next = above.at(-1);
  const needed = next ? next.points - college.points + 1 : 0;
  const message = next
    ? "Just " + needed + " more participants to overtake " + next.name + "!"
    : "Defend the top spot. Rally your college!";
  return { ...college, needed, message };
}

export function snapshotTime(now) {
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    }).format(now) + " IST"
  );
}

export function referral(id) {
  return location.origin + "/#/create/" + id;
}
export function whatsapp(row, closed) {
  const text = closed
    ? row.name +
      " finished #" +
      row.rank +
      " on WhoGotVoted with " +
      row.points +
      " participants!\n" +
      location.origin +
      "/leaderboard?via=college"
    : row.name +
      " is currently #" +
      row.rank +
      " on WhoGotVoted! 🎓\n\n" +
      row.message +
      "\n\nCreate your group’s 2026 Wrapped and represent our college.\n" +
      referral(row.id).replace("/#/", "/?via=college#/");
  return "https://wa.me/?text=" + encodeURIComponent(text);
}
