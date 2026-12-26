export function summarize(group) {
  const { members, tallies, questions } = group;
  const scores = members.map(() => 0);
  const awards = questions.map((question, index) => {
    const counts = tallies[index];
    const total = counts.reduce((a, b) => a + b, 0);
    const high = Math.max(...counts);
    const winners = [];
    counts.forEach((count, i) => {
      if (high && count === high) {
        winners.push(members[i].name);
        scores[i]++;
      }
    });
    const second = [...counts].sort((a, b) => b - a)[1];
    return {
      ...question,
      total,
      high,
      margin: high - second,
      winners,
      ratio: total ? high / total : 0,
      gap: total ? (high - second) / total : 1,
      result: high
        ? Math.round((100 * high) / total) +
          "%" +
          (winners.length > 1 ? " each" : "") +
          " • " +
          high +
          " of " +
          total +
          (total === 1 ? " vote" : " votes")
        : "Everyone skipped",
      winner: winners.join(" & ") || "No votes",
      caption: high ? question.caption : "This one stays a mystery.",
    };
  });
  const ranked = awards.filter((a) => a.total);
  const most = Math.max(...scores);
  const stars = members
    .filter((m, i) => most && scores[i] === most)
    .map((m) => m.name)
    .join(" & ");
  return {
    awards,
    stars,
    friends: friendStandings(members, tallies, awards),
    most,
    participants: members.filter((m) => m.completed).length,
    votes: awards.reduce((sum, a) => sum + a.total, 0),
    unanimous: ranked.sort((a, b) => b.ratio - a.ratio)[0],
    closest: ranked.filter((a) => a.gap < 1).sort((a, b) => a.gap - b.gap)[0],
  };
}
function friendStandings(members, tallies, awards) {
  const rows = members
    .map(({ name }, id) => {
      const titles = awards
        .filter((a) => a.winners.includes(name))
        .map((a) => (a.title === "The Group Verdict" ? a.prompt : a.title));
      return {
        id,
        name,
        titles,
        wins: titles.length,
        votes: tallies.reduce((sum, counts) => sum + counts[id], 0),
      };
    })
    .sort((a, b) => b.wins - a.wins || b.votes - a.votes);
  rows.forEach((row, i) => {
    const prev = rows[i - 1];
    row.rank =
      prev && prev.wins === row.wins && prev.votes === row.votes
        ? prev.rank
        : i + 1;
  });
  const valid = awards.filter((a) => a.total);
  const achievements = [];
  if (valid.length) {
    const maxVotes = Math.max(...rows.map((r) => r.votes));
    const maxShare = Math.max(...valid.map((a) => a.ratio));
    const minLead = Math.min(
      ...valid.filter((a) => a.margin > 0).map((a) => a.margin),
    );
    const winners = (matches) => [
      ...new Set(valid.filter(matches).flatMap((a) => a.winners)),
    ];
    achievements.push(
      [
        "Main Character of 2026",
        rows.filter((r) => r.wins === rows[0].wins).map((r) => r.name),
      ],
      [
        "People’s Favourite",
        rows.filter((r) => r.votes === maxVotes).map((r) => r.name),
      ],
      ["The Unanimous Verdict", winners((a) => a.ratio === maxShare)],
    );
    if (Number.isFinite(minLead))
      achievements.push([
        "The Dark Horse",
        winners((a) => a.margin === minLead),
      ]);
  }
  return { rows, achievements };
}
export const themes = ["#411369", "#113879", "#70203d", "#0b5359"];
