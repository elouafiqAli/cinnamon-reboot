// Shared ink, palettes and hand-drawn costume pieces for Nooa and the visiting guides.
export const INK = "#3a1d33",
  PAPER = "#fff8de",
  GOLD = "#ffcf38";
export const MINT = "#17dfbb",
  TEAL = "#009e96",
  MILK = "#fcffed";
const paths = new Map();

export function paint(c, d, fill, width = 0, ink = INK) {
  let path = paths.get(d);
  if (!path) {
    path = new Path2D(d);
    paths.set(d, path);
  }
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (width) {
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke(path);
  }
}

export function edge(c, path, fill, rim, width = 7) {
  paint(c, path, rim ? PAPER : fill, rim ? width + 7 : width, rim ? PAPER : INK);
}

export function dot(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

// Each guide keeps the bell-shaped lantern and paper edge, with its own
// animal silhouette, face mask, wing tips and accessory color.
const designs = new Map();
function register(id, family, kit, coat, shadow, mask, accent, bell, specs) {
  designs.set(id, { family, kit, coat, shadow, mask, accent, bell, specs });
}
register("", "firefly", "", MINT, TEAL, "#aaffdc", "#7ee6de", GOLD);
register("small-v4", "sun", "scout", "#ff587a", "#ca3272", "#ffe8ce", "#ffb340", "#ffda48");
register("mini", "leaf", "sprout", "#88e246", "#29ae62", "#f3ffbb", "#ff9734", "#ffb733");
register("dory-4L-on", "owl", "mage", "#9b72ee", "#5935af", "#ffe8ce", "#ffcd34", "#aa78fc", "round");
register("dory-4L-off", "owl", "ace", "#ff563b", "#bb2849", "#ffecb8", "#26e5e6", "#ffc740");
register(
  "dory-3L-on",
  "owl",
  "scholar",
  "#5387ed",
  "#3c4392",
  "#fff6da",
  "#ffc33b",
  "#4cc6ff",
  "round",
);
register("dory-3L-off", "owl", "runner", "#ffb327", "#e25a26", "#fff8cb", "#fa3c48", "#ff6145");
register("dory-2L-on", "owl", "sleuth", "#ea8b48", "#ab4930", "#fff2d7", "#50e6ca", "#ffcf4e", "mono");
register("dory-2L-off", "owl", "skater", "#20e3a1", "#049784", "#daffd7", "#ff742e", "#ff742e");
register("dory-1L-on", "owl", "lookout", "#7bd7ff", "#348acb", "#f7fff4", "#ffc543", "#31bfa9", "mono");
register("dory-1L-off", "owl", "spark", "#f872ca", "#c83d86", "#fff4d5", "#ffe752", "#fb5774");
register(
  "neutrino-2-on",
  "hare",
  "scientist",
  "#51e5ff",
  "#2694e6",
  "#d6fffb",
  "#be75ff",
  "#6e65db",
  "round",
);
register("neutrino-2-off", "hare", "comet", "#21e8ca", "#05abad", "#dcfff1", "#ff6fbb", "#a371fc");
register("cascade-3-v3", "dragon", "tide", "#459bfd", "#4a4cc4", "#bcfff6", "#ff8272", "#3ddfda");

export function costume(id) {
  return designs.get(id) ?? designs.get("");
}

function pair(c, fn) {
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    fn(sign);
    c.restore();
  }
}

function jewel(c, x, y, r, fill, rim, width = 5) {
  dot(c, x, y, r + width / 2 + (rim ? 3.5 : 0), r + width / 2 + (rim ? 3.5 : 0), rim ? PAPER : INK);
  if (!rim) {
    dot(c, x, y, r - width / 2, r - width / 2, fill);
    dot(c, x - r * 0.24, y - r * 0.29, r * 0.29, r * 0.23, MILK);
  }
}

function shine(c, x, y, r, color) {
  c.save();
  c.translate(x, y);
  c.scale(r / 10, r / 10);
  paint(c, "M0-12 Q2-2 11 0 Q2 2 0 12 Q-2 2-11 0 Q-2-2 0-12Z", color);
  c.restore();
}

const star = "M0-25 L8-9 L27-7 L13 6 L17 24 L0 15 L-17 24 L-13 6 L-27-7 L-8-9Z";
const sunRay = "M-73 114 Q-104 97-101 62 L-66 72 L-71 29 Q-28 44-18 83Z";
const lapel = "M-34 201 L-25 229 L3 213 L28 228 L37 200Z";

// The silhouettes sit behind the head, with hinges for the ears and leaves.
export function crest(c, d, time, rim) {
  const motion = Math.sin(4.8 * time);
  if (d.family === "owl") {
    pair(c, () => {
      edge(c, "M33 91 Q49 66 86 54 L80 77 L94 71 Q91 105 68 116Z", d.coat, rim);
      if (!rim) paint(c, "M52 87 L77 67 L72 83 L82 80 L70 100Z", d.mask);
    });
    if (d.kit === "runner" || d.kit === "ace") {
      c.save();
      c.translate(-64, 84);
      c.rotate(0.07 * motion);
      edge(
        c,
        "M10 9 Q-22-1-52-30 L-48-7 L-56 1 Q-51 9-21 13 L-47 21 L-32 38 Q-9 26 10 9Z",
        "#fa3c48",
        rim,
        6,
      );
      if (!rim) paint(c, "M-39-7 Q-28 1-13 4", null, 5, "#ffb66d");
      c.restore();
    }
  } else if (d.family === "sun") {
    pair(c, () => {
      edge(c, sunRay, "#ff9f3b", rim);
      if (!rim) {
        paint(c, "M-92 72 L-61 84 L-61 46 L-34 81 L-70 112Z", "#ffda5b");
        shine(c, -81, 82, 8, MILK);
      }
    });
    edge(c, "M-42 78 Q-38 45 0 12 Q37 45 42 78Z", "#ffbb3b", rim);
    if (!rim) paint(c, "M-22 67 L0 29 L23 67Z", "#fff599");
  } else if (d.family === "leaf") {
    c.save();
    c.translate(-3, 85);
    c.rotate(0.1 * motion);
    edge(c, "M0 0 Q-60 20-76-44 Q-12-60 0 0Z", "#1bd78a", rim);
    edge(c, "M-2 1 Q-4-66 65-58 Q62 4-2 1Z", "#bafb47", rim);
    if (!rim) {
      paint(c, "M-54-33 Q-20-18 0-1 Q13-22 41-40", null, 5, "#14775d");
      paint(c, "M22-44 Q31-50 43-52", null, 5, MILK);
    }
    c.restore();
  } else if (d.family === "hare") {
    pair(c, (s) => {
      const swept = d.kit === "comet";
      c.translate(35, 93);
      c.rotate((swept ? (s < 0 ? 1.03 : -0.25) : 0.34) + 0.06 * Math.sin(4 * time + s));
      edge(c, "M-21 12 C-31-37-17-86 3-81 Q31-73 17 9Z", d.coat, rim);
      if (!rim) {
        paint(c, "M-10-7 Q-14-63 3-67 Q18-60 9-9Z", swept ? "#ff8ac0" : "#b68bff");
        paint(c, "M-12-56 L-15-41", null, 5, MILK);
      }
    });
    if (d.kit === "scientist") {
      const orbit = "M-69 64 C-103 41-64 19 9 34 C85 49 115 84 57 93";
      paint(c, orbit, null, rim ? 18 : 11, rim ? PAPER : INK);
      if (!rim) paint(c, orbit, null, 5, GOLD);
      jewel(c, -35 + 23 * Math.sin(time * 2), 30, 10, "#ff7aaa", rim);
    }
  } else if (d.family === "dragon") {
    pair(c, () => {
      edge(c, "M50 89 Q82 64 85 28 Q102 39 96 68 L113 58 Q112 86 76 105Z", GOLD, rim);
      edge(c, "M72 105 L122 80 Q108 109 118 125 Q95 124 111 157 L67 148Z", d.accent, rim);
      if (!rim) paint(c, "M78 115 L105 99 M78 125 L103 121 M79 131 L99 143", null, 5, "#b54360");
    });
  }
}

function moonHat(c, rim) {
  const violet = "#5c46ad";
  edge(c, "M-70 89 Q-55 39-33 27 Q12 7 55 26 Q22 35 37 53 L61 83Z", violet, rim);
  if (!rim) {
    paint(c, "M-58 72 Q-48 41-27 34 Q-13 28 2 27 Q-24 41-23 67", "#8863da");
    paint(c, "M-56 58 Q-13 45 41 56 L53 76 L-65 80Z", "#db579b", 5);
    shine(c, -28, 43, 8, GOLD);
  }
  jewel(c, 55, 30, 9, GOLD, rim);
  edge(
    c,
    "M-96 85 Q-74 63-5 64 Q61 62 95 80 Q110 103 61 99 Q9 92-56 102 Q-101 108-96 85Z",
    violet,
    rim,
  );
  if (!rim) {
    paint(c, "M-80 87 Q-59 77-35 77 M31 75 Q54 75 70 81", null, 5, "#c090ff");
    paint(c, "M8 46 C-24 44-32 91 5 95 Q24 94 29 74 Q15 83 1 71 Q-7 59 8 46Z", GOLD, 5.5);
    shine(c, 16, 60, 9, MILK);
  }
}
function helmet(c, rim) {
  edge(c, "M-77 97 C-79 5 62-4 79 90Z", "#f63c42", rim);
  if (!rim) paint(c, "M-27 35 Q-11 30 3 31 L13 68 L-25 70Z", MILK);
  edge(c, "M-91 60 Q0 48 88 58 L92 87 Q10 83-89 93Z", "#76364a", rim, 6);
  pair(c, () => {
    edge(c, "M1 70 Q4 42 52 45 Q78 46 67 79 C59 109-3 113 1 70Z", "#ffb433", rim, 6);
    if (!rim) {
      paint(c, "M12 71 Q12 52 52 55 Q64 57 56 76 Q52 89 24 90 Q10 90 12 71Z", "#3ecae9", 4);
      paint(c, "M18 74 L38 60 M24 81 L33 73", null, 5, MILK);
    }
  });
  if (!rim) paint(c, "M-6 70 Q0 63 6 70", null, 7);
}

function mortarboard(c, time, rim) {
  edge(c, "M-67 62 H66 V91 Q14 79-67 94Z", "#354582", rim);
  edge(c, "M-99 52 L0 14 L100 48 L0 81Z", "#433377", rim);
  if (!rim) {
    paint(c, "M-84 52 L1 24 L73 47 L-5 64Z", "#685cb7");
    paint(c, "M4 47 L-77 57 L-88 99", null, 11);
    paint(c, "M4 47 L-77 57 L-88 99", null, 5, GOLD);
    jewel(c, 4, 47, 9, GOLD, false);
  }
  c.save();
  c.translate(-88, 92);
  c.rotate(0.17 * Math.sin(time * 5));
  edge(c, "M-4 0 H4 L13 29 Q0 37-13 29Z", GOLD, rim, 5);
  if (!rim) jewel(c, 0, 0, 8, "#ff922d", false);
  c.restore();
}

function cap(c, d, rim) {
  if (d.kit === "lookout") jewel(c, 0, 29, 18, GOLD, rim);
  if (d.kit === "sleuth") edge(c, "M-23 52 Q-35 13-9 23 L2 35 Q35 13 24 50Z", "#c5683a", rim);
  if (d.kit === "skater") {
    edge(c, "M-57 69 Q-94 62-118 87 L-113 102 Q-82 108-47 85Z", "#ff7836", rim);
    jewel(c, 2, 25, 10, "#ffdf50", rim);
  }
  const cloth = d.kit === "lookout" ? "#168c9d" : d.kit === "sleuth" ? "#ed964e" : "#ff7734";
  edge(c, "M-72 85 C-78 9 62 6 73 81Z", cloth, rim);
  if (d.kit === "lookout") {
    if (!rim)
      paint(c, "M-50 70 Q-48 58-39 50 M-23 69 L-18 48 M6 68 V44 M34 69 L29 48", null, 5, "#5df1dd");
    edge(c, "M-77 74 Q-9 52 74 67 L79 99 Q19 89-78 110Z", "#2cd1be", rim);
    if (!rim) shine(c, 45, 82, 10, MILK);
  } else if (d.kit === "sleuth") {
    if (!rim)
      paint(
        c,
        "M-51 50 Q5 30 55 50 M-66 64 Q6 49 68 64 M-25 34 L-29 73 M13 34 L17 70 M41 40 L54 65",
        null,
        5,
        "#ad4b31",
      );
    edge(c, "M-75 81 Q-18 58 79 70 L98 89 Q73 108-76 101Z", "#b55037", rim);
    if (!rim) paint(c, "M-53 88 L19 83", null, 6, "#f38843");
  } else {
    edge(c, "M-79 73 Q-34 51 43 68 L73 98 L-70 92Z", "#ffb52e", rim);
    if (!rim) {
      paint(c, "M-22 89 Q-9 51 18 89Z", "#20e3a1", 5);
      paint(c, "M-20 92 L43 89", null, 10);
      paint(c, "M-20 92 L43 89", null, 5, "#ffdd56");
    }
  }
}

export function accessory(c, d, time, rim) {
  switch (d.kit) {
    case "mage":
      return moonHat(c, rim);
    case "ace":
      return helmet(c, rim);
    case "scholar":
      return mortarboard(c, time, rim);
    case "lookout":
    case "sleuth":
    case "skater":
      return cap(c, d, rim);
    case "runner":
      edge(c, "M-80 74 Q-8 56 81 72 L82 103 Q14 90-79 109Z", "#f43c49", rim);
      if (!rim) paint(c, "M-68 91 Q12 73 69 86", null, 6, MILK);
      edge(c, "M-49 69 L-16 36 L-3 47 L17 19 L36 63Z", d.coat, rim);
      break;
    case "spark":
      edge(c, "M-40 90 L-16 19 H37 L8 49 L51 46 L-10 112 L-3 81Z", d.accent, rim);
      if (!rim) paint(c, "M-12 31 L9 30 L-23 65Z", MILK);
      break;
    case "scout":
      edge(c, "M-68 80 Q0 56 66 77 L44 95 L-40 97Z", "#ffbb3b", rim);
      c.save();
      c.translate(1, 67);
      c.scale(1.28, 1.28);
      edge(c, star, "#fff8ca", rim, 5);
      if (!rim) jewel(c, 0, 2, 9, "#12d7c6", false, 4);
      c.restore();
      break;
    case "sprout":
      c.save();
      c.translate(-48, 83);
      for (let i = 0; i < 5; i++) {
        c.rotate(Math.PI * 0.4);
        edge(c, "M-7 1 C-29-30 29-30 7 1Z", MILK, rim, 4);
      }
      jewel(c, 0, 0, 10, GOLD, rim, 4);
      c.restore();
      break;
    case "scientist":
      if (!rim) {
        paint(c, "M-29 89 Q7 63 31 92 Q4 111-29 89Z", null, 4.5, "#276bc3");
        paint(c, "M-22 74 Q12 76 23 107 Q-9 100-22 74Z", null, 4.5, "#276bc3");
        dot(c, 1, 90, 6, 6, MILK);
      }
      break;
    case "comet":
      edge(c, "M-76 85 Q-20 45 72 74 L102 95 Q65 118 6 97 Q-34 85-76 108Z", "#8347e2", rim);
      if (!rim) {
        paint(c, "M-64 89 Q-12 64 65 83", null, 7, "#f679e7");
        paint(c, "M18 93 Q41 93 72 87", null, 6, MILK);
      }
      edge(c, "M-26 49 L-60 90 H-40 L-53 116 L-6 72 H-36 L-12 49Z", GOLD, rim, 5);
      break;
    case "tide":
      edge(
        c,
        "M-56 84 Q-87 51-45 39 Q-54 52-42 59 Q-46 14 6 14 Q-12 35 2 46 C19 13 70 12 68 61 Q47 42 32 64 Q86 60 61 108 Q33 86 17 99 Q-12 116-56 84Z",
        "#28e1e6",
        rim,
      );
      if (!rim) {
        paint(c, "M-42 72 Q-24 93 13 82 Q35 76 51 88", null, 10, "#4685e5");
        paint(c, "M-28 62 Q-32 48-21 40 M16 52 Q26 38 39 38", null, 7, MILK);
        jewel(c, 8, 92, 13, MILK, false, 5);
      }
      break;
  }
}

// The neck pieces sit on top of the lantern between its two paws.
export function pin(c, d, rim) {
  if (d.kit === "scientist") {
    edge(c, lapel, MILK, rim, 5);
    if (!rim) paint(c, "M-13 205 L0 219 L16 205", null, 5, "#53cade");
  } else if (d.kit === "scholar" || d.kit === "mage" || d.kit === "sleuth") {
    edge(c, "M0 210 L-27 199 Q-38 214-30 232 L0 221 L30 231 Q38 213 27 199Z", d.accent, rim, 5);
    jewel(c, 1, 215, 9, "#f7626e", rim, 4);
  } else if (d.kit === "tide" || d.kit === "scout") {
    edge(c, "M-44 196 Q-5 220 42 195 L7 232Z", d.shadow, rim, 5);
    jewel(c, 6, 216, 12, d.kit === "tide" ? "#bffbff" : "#02e2cf", rim);
  } else if (d.kit) {
    edge(c, "M-49 194 Q-7 207 47 195 Q63 216 9 225 Q-36 221-49 210Z", d.accent, rim, 5);
    if (!rim) paint(c, "M-25 211 L-5 215", null, 4, MILK);
  }
}
