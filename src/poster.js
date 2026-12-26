import { themes } from "./recap";
import { snapshotTime } from "./competition";
import { track } from "./activity";
export function loadImage(path) {
  const img = new Image();
  img.src = path;
  return img.decode().then(() => img);
}
async function posterCanvas(artId, index) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  const [night, art] = await Promise.all([
    loadImage("/night.webp"),
    loadImage("/" + artId + ".webp"),
    document.fonts.load("600 70px Fredoka"),
    document.fonts.load("700 48px Caveat"),
    document.fonts.load('800 48px "Nunito Variable"'),
  ]);
  ctx.drawImage(night, 0, 0, 1080, 1920);
  const gradient = ctx.createLinearGradient(0, 0, 0, 1760);
  gradient.addColorStop(0, "#07164740");
  gradient.addColorStop(0.5, themes[index % themes.length]);
  gradient.addColorStop(1, "#08153655");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const gold = "#ffdb84",
    white = "#fffbeb";
  function text(
    value,
    y,
    size,
    height,
    color = white,
    font = "Fredoka",
    weight = 600,
  ) {
    let lines;
    do {
      ctx.font = weight + " " + size + 'px "' + font + '"';
      lines = [""];
      for (const word of value.split(/\s+/)) {
        const last = lines.length - 1;
        const combined = (lines[last] + " " + word).trim();
        if (ctx.measureText(combined).width <= 904) lines[last] = combined;
        else if (ctx.measureText(word).width <= 904) lines.push(word);
        else {
          lines.push("");
          for (const char of word) {
            if (ctx.measureText(lines.at(-1) + char).width > 904)
              lines.push("");
            lines[lines.length - 1] += char;
          }
        }
      }
      lines = lines.filter(Boolean);
      if (lines.length * size * 1.15 <= height) break;
      size -= 2;
    } while (size >= 16);
    ctx.fillStyle = color;
    lines.forEach((line, i) =>
      ctx.fillText(
        line,
        540,
        y + (i - (lines.length - 1) / 2) * size * 1.15,
        905,
      ),
    );
  }
  return { canvas, ctx, text, art, gold, white };
}
export async function renderPoster(group, summary, award, index) {
  const { canvas, ctx, text, art, gold, white } = await posterCanvas(
    award?.art ?? 0,
    index,
  );
  text(group.id ? group.name : "SAMPLE • 2026", 235, 47, 120);
  ctx.drawImage(art, 325, 322, 430, 430);
  if (award) {
    text(award.title, 840, 75, 150, gold);
    text(award.prompt, 1010, 42, 162, white, "Nunito Variable", 800);
    text(award.winner, 1250, 116, 280);
    text(award.result, 1440, 49, 80, gold);
    text(award.caption, 1560, 57, 140, white, "Caveat", 700);
  } else {
    text("Our 2026 Wrapped", 847, 87, 145, gold);
    text(
      summary.participants +
        " friends • " +
        summary.votes +
        " votes • " +
        summary.awards.length +
        " questions",
      995,
      43,
      105,
    );
    text(
      summary.stars ? "Most awards" : "Same gang, new year",
      1120,
      58,
      95,
      gold,
      "Caveat",
      700,
    );
    text(summary.stars || group.name, 1310, 100, 300);
    text(
      summary.most
        ? summary.most +
            (summary.most === 1 ? " award" : " awards") +
            " • See you in 2027!"
        : "See you in 2027!",
      1560,
      55,
      100,
      gold,
    );
  }
  text(
    ["localhost", "127.0.0.1"].includes(location.hostname)
      ? "Friend Group Wrapped  |  2026"
      : "Friend Group Wrapped  |  " + location.host,
    1652,
    31,
    62,
  );
  return png(
    canvas,
    award ? "2026-award-" + (index + 1) + ".png" : "2026-wrapped.png",
  );
}
export async function renderRankPoster({ college, now, closed, group, rows }) {
  const { canvas, ctx, text, art, gold, white } = await posterCanvas(
    college ? 0 : 2,
    1,
  );
  text("WhoGotVoted  •  2026", 208, 46, 70, gold);
  if (college) {
    ctx.drawImage(art, 316, 290, 448, 448);
    text(college.name, 845, 88, 188);
    text("#" + college.rank, 1070, 206, 245, gold);
    text(
      college.points.toLocaleString() +
        " participant" +
        (college.points === 1 ? "" : "s"),
      1240,
      60,
      84,
    );
    text(
      closed ? "Final college standings" : college.message,
      1390,
      60,
      174,
      gold,
      "Caveat",
      700,
    );
    text(snapshotTime(now), 1545, 34, 76);
  } else {
    ctx.drawImage(art, 440, 255, 200, 200);
    text(group.id ? group.name : "Sample Wrapped", 528, 72, 126, gold);
    text("Group leaderboard", 640, 58, 74, white, "Caveat", 700);
    const spacing = Math.min(122, 865 / rows.length);
    const size = Math.min(52, spacing * 0.73);
    const left = 96;
    const top = 1120 - (spacing * rows.length) / 2;
    ctx.font = "600 " + size + "px Fredoka";
    function line(y, name, awards, votes, color) {
      ctx.fillStyle = color;
      ctx.textAlign = "left";
      ctx.fillText(name, left, y, 535);
      ctx.textAlign = "center";
      ctx.fillText(awards, 746, y, 188);
      ctx.fillText(votes, 918, y, 130);
    }
    line(top, "Rank  /  Friend", "Awards", "Votes", gold);
    rows.forEach((row, i) => {
      const y = top + (i + 1) * spacing;
      ctx.fillStyle = i % 2 ? "#081a4977" : "#071842b0";
      ctx.fillRect(68, y - spacing * 0.48, 944, spacing * 0.96);
      line(
        y,
        "#" + row.rank + "   " + row.name,
        String(row.wins),
        String(row.votes),
        row.rank === 1 ? gold : white,
      );
    });
  }
  text(location.origin, 1655, 38, 70);
  return png(canvas, college ? "college-rank.png" : "group-leaderboard.png");
}
export function png(canvas, filename) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) =>
      blob
        ? resolve(new File([blob], filename, { type: "image/png" }))
        : reject(Error("Image export failed. Please try again.")),
    ),
  );
}
export async function sendFile(file, share) {
  if (share) track("share");
  if (share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      track("native");
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.download = file.name;
  a.href = url;
  a.click();
  track("download");
  if (file.name === "my-wrapped.png") track("personal-download");
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
