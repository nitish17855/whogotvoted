import { loadImage, png } from "./poster";

const palettes = [
  ["#081743", "#243979", "#ffda85"],
  ["#760e39", "#da4053", "#ffdc9b"],
  ["#01363d", "#097b7b", "#abfbe8"],
];
let assets;
function artwork() {
  assets ??= Promise.all([
    ...["night", "friends", "8", "5", "2"].map((name) =>
      loadImage("/" + name + ".webp"),
    ),
    loadImage("/story-qr.png"),
    document.fonts.load("600 84px Fredoka"),
    document.fonts.load("700 92px Caveat"),
    document.fonts.load('800 40px "Nunito Variable"'),
  ]).catch((error) => {
    assets = null;
    throw error;
  });
  return assets;
}
export async function socialPoster({
  title,
  caption,
  answered,
  scheduled,
  done,
  total,
  template,
  progress,
  person,
}) {
  const [night, friends, fox, globe, crown, qr] = await artwork();
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext("2d");
  const [shade, glow, gold] = palettes[template];
  const cream = "#fff8e8",
    ink = "#10214f";
  const paper = template === 1;
  const sea = template === 2;
  const fg = paper ? ink : cream,
    accent = paper ? "#bb2742" : gold;
  const landscapeHeight = (1080 * night.naturalHeight) / night.naturalWidth;
  const backdrop = c.createLinearGradient(
    0,
    0,
    0,
    person ? 1920 - landscapeHeight : 1870,
  );
  backdrop.addColorStop(0, shade);
  backdrop.addColorStop(0.58, glow);
  backdrop.addColorStop(1, shade);
  c.fillStyle = backdrop;
  c.fillRect(0, 0, 1080, 1920);
  c.globalAlpha = template === 0 ? 0.84 : 0.23;
  if (person) {
    const height = landscapeHeight;
    c.drawImage(night, 0, 1920 - height, 1080, height);
    c.globalAlpha = 1;
    const veil = c.createLinearGradient(0, 1920 - height, 0, 1920);
    veil.addColorStop(0, shade);
    veil.addColorStop(0.32, shade + "99");
    veil.addColorStop(1, shade + "00");
    c.fillStyle = veil;
    c.fillRect(0, 1920 - height, 1080, height);
  } else c.drawImage(night, 0, 0, 1080, 1920);
  c.globalAlpha = 1;
  c.textBaseline = "middle";
  function line(
    value,
    x,
    y,
    size,
    color = cream,
    font = "Fredoka",
    width = 950,
    align = "center",
  ) {
    c.textAlign = align;
    c.fillStyle = color;
    c.font =
      (font === "Caveat" ? 700 : font === "Fredoka" ? 600 : 800) +
      " " +
      size +
      'px "' +
      font +
      '"';
    c.fillText(value, x, y, width);
  }
  function box(x, y, w, h, r, color) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = color;
    c.fill();
  }
  function paragraph(
    value,
    y,
    height,
    maxSize,
    width,
    color,
    font = "Fredoka",
  ) {
    let lines;
    let size = maxSize;
    while (size > 20) {
      c.font =
        (font === "Caveat" ? 700 : 600) + " " + size + 'px "' + font + '"';
      lines = [];
      let row = "";
      for (const word of value.split(/\s+/)) {
        const proposed = row ? row + " " + word : word;
        if (row && c.measureText(proposed).width > width) {
          lines.push(row);
          row = word;
        } else row = proposed;
      }
      lines.push(row);
      if (
        lines.length * size * 1.09 <= height &&
        lines.every((l) => c.measureText(l).width <= width)
      )
        break;
      size -= 2;
    }
    lines.forEach((row, i) =>
      line(
        row,
        540,
        y + (i - (lines.length - 1) / 2) * size * 1.09,
        size,
        color,
        font,
        width,
      ),
    );
  }
  function snow() {
    for (let i = 1; i < 176; i++) {
      const x = (i * 337) % 1080,
        y = (i * i * 31) % 1920;
      c.fillStyle = i % 4 ? "#fff9" : "#ffe392cc";
      c.beginPath();
      c.arc(x, y, 1 + (i % 5), 0, Math.PI * 2);
      c.fill();
      if (i % 11 === 0) {
        c.save();
        c.translate(x, y);
        for (let ray = 0; ray < 4; ray++) {
          c.beginPath();
          c.moveTo(-4, 0);
          c.lineTo(0, -22);
          c.lineTo(4, 0);
          c.fill();
          c.rotate(Math.PI / 2);
        }
        c.restore();
      }
    }
  }
  snow();
  if (person) {
    const { name, rank, wins, votes, titles } = person;
    c.drawImage(crown, 420, 52, 240, 240);
    paragraph(name + "’s", 345, 155, 108, 915, gold);
    line("2026 WRAPPED", 540, 475, 81);
    box(66, 570, 948, 820, 58, "#081942e8");
    c.strokeStyle = "#ffda8599";
    c.lineWidth = 4;
    c.stroke();
    [
      [votes, "VOTES"],
      [wins, "AWARDS"],
      [rank ? "#" + rank : "–", "GROUP RANK"],
    ].forEach(([value, label], i) => {
      line(value, 235 + i * 305, 694, 108, gold);
      line(label, 235 + i * 305, 779, 32, cream, "Nunito Variable");
    });
    box(139, 845, 802, 3, 1, "#fff5");
    if (wins) {
      const rows = titles.slice(0, 5);
      const height = wins > 5 ? 403 : 460;
      const step = Math.min(104, height / rows.length);
      rows.forEach((title, i) => {
        const y =
          1110 - (wins > 5 ? 33 : 0) + (i - (rows.length - 1) / 2) * step;
        c.drawImage(crown, 133, y - 33, 66, 66);
        c.font = "600 38px Fredoka";
        let label = title.replace(/\s+/g, " ");
        if (c.measureText(label).width > 715) {
          const letters = Array.from(label);
          while (
            letters.length &&
            c.measureText(letters.join("") + "…").width > 715
          )
            letters.pop();
          label = letters.join("") + "…";
        }
        line(label, 225, y, 48, cream, "Fredoka", 715, "left");
      });
      if (wins > 5) line("+ " + (wins - 5) + " more", 540, 1320, 41, gold);
    } else {
      c.drawImage(friends, 136, 876, 808, 404);
      line("Certified group chat survivor", 540, 1314, 51, gold);
    }
    paragraph("“" + caption + "”", 1450, 116, 68, 950, gold, "Caveat");
  } else {
    if (paper) {
      c.save();
      c.translate(540, 860);
      c.rotate(-0.04);
      box(-464, -545, 945, 1185, 25, "#51092c66");
      box(-475, -565, 950, 1185, 24, cream);
      c.strokeStyle = "#f6bba6";
      c.lineWidth = 4;
      c.setLineDash([15, 10]);
      c.strokeRect(-448, -538, 896, 1132);
      c.restore();
      c.save();
      c.translate(245, 310);
      c.rotate(-0.29);
      box(-110, -32, 220, 64, 2, "#ffdb91df");
      c.restore();
      c.drawImage(fox, 592, 73, 328, 328);
      line(
        "DEAR BESTIES,",
        130,
        190,
        42,
        cream,
        "Nunito Variable",
        420,
        "left",
      );
    } else if (sea) {
      c.beginPath();
      c.roundRect(66, 126, 948, 1370, [474, 474, 58, 58]);
      c.fillStyle = "#02243999";
      c.fill();
      c.strokeStyle = gold;
      c.lineWidth = 5;
      c.stroke();
      c.drawImage(globe, 317, 72, 446, 446);
    } else {
      c.drawImage(crown, 428, 105, 224, 224);
      c.drawImage(friends, 50, 1040, 980, 490);
    }
    const titleY = [398, 470, 595][template];
    paragraph(
      title || "The 2026 verdict",
      titleY,
      154,
      90,
      800,
      accent,
      "Caveat",
    );
    if (progress) {
      const y = [608, 712, 810][template];
      line(done + "/" + total, 540, y, 180, fg);
      line("friends have voted", 540, y + 131, 58, fg);
      box(171, y + 205, 738, 34, 17, paper ? "#f0d4bf" : "#ffffff42");
      if (done) box(171, y + 205, (738 * done) / total, 34, 17, accent);
      const left = total - done;
      paragraph(
        left
          ? left +
              (left === 1 ? " suspect is" : " suspects are") +
              " still missing."
          : "Everyone’s in. No turning back.",
        y + 314,
        102,
        55,
        804,
        fg,
      );
      if (template)
        paragraph(
          "Some friendships are about to be tested.",
          y + 470,
          174,
          72,
          760,
          accent,
          "Caveat",
        );
    } else {
      paragraph(
        caption,
        [684, 862, 939][template],
        [418, 533, 480][template],
        94,
        paper ? 780 : 865,
        fg,
      );
      const y = [982, 1280, 1345][template];
      c.save();
      c.translate(540, y);
      c.rotate(-0.035);
      box(-347, -54, 694, 108, 54, accent);
      line(
        answered +
          (answered === 1 ? " question answered" : " questions answered"),
        0,
        0,
        48,
        paper ? cream : ink,
        "Fredoka",
        620,
      );
      c.restore();
    }
  }
  // The code always points to the public homepage, independent of the group.
  box(49, 1518, 982, 275, 42, "#071535f5");
  const size = qr.naturalWidth;
  c.imageSmoothingEnabled = false;
  c.drawImage(qr, 996 - size, 1655 - Math.floor(size / 2));
  line("WhoGotVoted", 96, 1580, 63, gold, "Fredoka", 590, "left");
  line(
    person
      ? "Get your group’s Wrapped"
      : scheduled
        ? "Dec 31 • 6 PM IST"
        : "Results when the host reveals",
    96,
    1659,
    39,
    cream,
    "Nunito Variable",
    620,
    "left",
  );
  line(
    "whogotvoted.vercel.app",
    96,
    1730,
    38,
    "#d6edff",
    "Nunito Variable",
    600,
    "left",
  );
  return png(
    canvas,
    person ? "my-wrapped.png" : progress ? "group-progress.png" : "i-voted.png",
  );
}
