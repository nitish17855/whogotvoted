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
    most,
    participants: members.filter((m) => m.completed).length,
    votes: awards.reduce((sum, a) => sum + a.total, 0),
    unanimous: ranked.sort((a, b) => b.ratio - a.ratio)[0],
    closest: ranked.filter((a) => a.gap < 1).sort((a, b) => a.gap - b.gap)[0],
  };
}
export const themes = ["#411369", "#113879", "#70203d", "#0b5359"];
