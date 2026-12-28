import * as THREE from "three";

// Pip's paper pieces share one sheet. A second, wider stroke behind the
// silhouette makes a continuous cut edge, including when the pieces pivot.
const INK = "#3a1d33",
  PAPER = "#fff8de",
  CREAM = "#fff2cf";
const FOX = "#ff692e",
  SHADE = "#db3a29",
  LIGHT = "#ffac45";
const MINT = "#04dbbd",
  DEEP = "#009997",
  GOLD = "#ffda56";
const SIZE = 400,
  FOOT_Y = 370;
const footX = (face) => SIZE / 2 + face * 32;
const paths = new Map();
function path(d) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  return paths.get(d);
}
function paint(c, d, fill, width = 0, stroke = INK) {
  const p = path(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (width) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(p);
  }
}
function edge(c, d, fill, rim, width = 6) {
  paint(c, d, rim ? PAPER : fill, width + (rim ? 5.4 : 0), rim ? PAPER : INK);
}
function line(c, d, width, color = INK) {
  paint(c, d, null, width, color);
}
function oval(c, x, y, rx, ry, color, rotation = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function pivot(c, x, y, angle) {
  c.translate(x, y);
  c.rotate(angle);
  c.translate(-x, -y);
}

function tail(c, p, rim) {
  c.save();
  pivot(c, -34, 251, p.tail);
  const plume =
    "M-23 239 Q-31 212-67 207 C-103 202-114 191-128 161 Q-144 128-174 119 Q-166 135-172 157 L-184 147 C-184 170-195 201-177 235 Q-164 262-129 272 L-138 278 Q-85 297-44 276 Q-29 267-23 239Z";
  edge(c, plume, FOX, rim, 7);
  if (!rim) {
    c.save();
    c.clip(path(plume));
    paint(c, "M-186 174 Q-172 257-101 253 Q-65 252-37 233 L-18 300 H-185Z", SHADE);
    paint(
      c,
      "M-210 98 H-117 L-99 205 L-134 192 L-123 220 L-147 212 Q-145 229-130 243 L-185 238Z",
      CREAM,
    );
    paint(c, "M-175 119 Q-159 160-176 191 Q-176 170-185 153 L-195 105Z", "#ffffff");
    paint(c, "M-188 192 Q-169 226-138 230 L-129 247 L-188 238Z", "#ffc38c");
    line(c, "M-127 229 Q-109 241-92 238", 6, LIGHT);
    line(c, "M-116 223 L-108 226", 4, LIGHT);
    c.restore();
    line(c, plume, 7);
  }
  c.restore();
}

function boot(c, x, lift, tilt, rim) {
  c.save();
  // As the boot rolls the point of contact shifts from the heel to the toe.
  const contact = (tilt > 0 ? 21 : -16) * Math.sin(tilt) - 38 * (1 - Math.cos(tilt));
  c.translate(x, -lift - Math.max(0, contact));
  pivot(c, 0, 282, tilt);
  edge(c, "M-14 263 L-16 289 H13 L12 261Z", SHADE, rim);
  edge(c, "M-17 282 H14 L16 292 Q30 294 30 308 Q30 320 18 320 H-11 Q-22 320-21 310Z", "#9e4630", rim);
  if (!rim) {
    paint(c, "M-15 290 H-4 L-5 306 Q5 311 27 306 Q27 316 17 316 H-15 Q-19 312-15 290Z", "#6b2d31");
    line(c, "M-18 311 Q5 315 27 311", 4);
    paint(c, "M-19 278 Q0 281 15 278 L16 289 Q1 293-20 289Z", "#d9713c", 4.5);
    line(c, "M12 299 Q18 299 20 302", 4, "#ffbd71");
    line(c, "M-12 284 H-6", 3, GOLD);
  }
  c.restore();
}

function body(c, rim) {
  edge(
    c,
    "M-37 192 Q-56 222-53 259 C-52 286-22 293 2 290 C35 291 61 279 52 244 Q48 212 36 191Z",
    FOX,
    rim,
  );
  if (rim) return;
  paint(c, "M-41 226 Q-51 265-26 267 Q2 279 42 266 Q33 288-3 287 L-44 272Z", SHADE);
  paint(c, "M-16 209 Q-9 225-14 240 Q-25 274 7 280 C40 282 48 257 33 236 Q23 222 26 209Z", CREAM);
  paint(c, "M-14 211 L-10 238 L5 234 L19 242 L32 231 L26 210Z", "#ffbf82");
  // Honey-colored canvas strap, disappearing under the knot.
  paint(c, "M29 204 L46 220 Q8 248-32 260 L-42 244 Q-6 232 29 204Z", GOLD, 5);
  line(c, "M-27 245 L-5 235", 3, "#fff5b3");
}
function satchel(c, rim) {
  c.save();
  pivot(c, -37, 244, -0.1);
  edge(
    c,
    "M-68 242 Q-68 237-61 237 H-8 Q-1 237-1 245 V278 Q-1 285-10 285 H-59 Q-68 285-68 278Z",
    "#f5a134",
    rim,
  );
  if (!rim) {
    paint(c, "M-62 248 H-6 V270 Q-6 279-12 279 H-61Z", GOLD);
    paint(
      c,
      "M-69 244 Q-69 236-62 236 H-7 Q0 236 0 244 L-3 251 L-29 265 Q-34 268-40 265 L-67 252Z",
      "#ffea87",
      5,
    );
    line(c, "M-59 242 H-20", 4, "#fffbd6");
    oval(c, -34, 264, 8, 8, INK);
    oval(c, -34, 263, 4.5, 4.5, "#ef5740");
    line(c, "M-58 270 V275 H-54", 3, "#fffbd6");
  }
  c.restore();
}
function arm(c, right, angle, rim) {
  c.save();
  const reach = Math.max(0, angle - 0.65);
  c.translate(right ? 44 + 8 * reach : -41 - 8 * reach, 214);
  // Local +x points away from the body.
  c.scale(right ? 1 : -1, 1);
  c.rotate(-angle);
  c.scale(1, 1 + 0.28 * reach);
  edge(c, "M-5-9 C11-16 21 5 21 22 C21 44-7 45-10 24 Q-14 3-5-9Z", FOX, rim);
  if (!rim) {
    paint(c, "M-8 11 Q0 19 18 10 Q20 22 15 30 Q0 44-8 23Z", SHADE);
    line(c, "M8-2 Q13 1 13 7", 4, LIGHT);
  }
  edge(c, "M-8 22 Q3 15 17 20 Q25 19 26 32 C30 51 7 58-4 45 Q-13 37-8 22Z", "#763136", rim, 5.5);
  if (!rim) {
    paint(c, "M-5 28 Q-1 39 22 36 Q18 48 5 45 Q-4 43-5 28", "#522438");
    line(c, "M11 25 Q17 24 19 28", 4, "#c77548");
  }
  c.restore();
}

function streamer(c, p, rim) {
  c.save();
  pivot(c, -45, 204, p.wind);
  edge(
    c,
    "M-42 196 Q-79 179-105 190 Q-122 196-144 185 L-133 204 L-150 216 Q-132 226-108 219 Q-77 210-53 224Z",
    MINT,
    rim,
  );
  if (!rim) {
    paint(c, "M-132 211 Q-106 202-90 202 L-50 206 V222 Q-80 206-109 216 Q-126 220-140 215Z", DEEP);
    line(c, "M-121 200 Q-114 200-108 198", 4, "#b0fff0");
  }
  c.restore();
}
function scarf(c, rim) {
  edge(
    c,
    "M-51 179 Q-9 194 44 179 C59 185 58 204 46 212 Q27 224 12 231 Q6 235 0 232 Q-26 222-52 216 Q-67 199-51 179Z",
    MINT,
    rim,
  );
  if (!rim) {
    paint(c, "M-53 193 Q-23 212 47 195 Q47 207 23 215 Q-14 209-49 207Z", DEEP);
    line(c, "M-19 217 L3 225", 4, "#9bffdf");
    line(c, "M38 211 L29 214", 4, "#9bffdf");
  }
  edge(c, "M-54 192 C-77 192-76 224-59 224 L-44 220 Q-36 205-45 195Z", MINT, rim, 5);
  if (!rim) {
    line(c, "M-59 201 L-62 207", 4, "#caffdc");
    paint(c, "M-67 211 L-47 211 L-47 218 Q-64 226-67 211Z", DEEP);
  }
}

function ear(c, right, angle, rim) {
  c.save();
  c.translate(right ? 68 : -65, 95);
  c.rotate(angle);
  c.scale(right ? -0.88 : 1, 1);
  const outer = "M-28 18 C-43-1-47-48-39-81 Q-36-94-23-87 Q11-70 38-30 L23 5Z";
  edge(c, outer, FOX, rim, 7);
  if (!rim) {
    paint(c, "M-39-43 Q-41-67-36-82 Q-34-90-24-85 Q-4-75 9-59 L-11-65 L-8-56 Q-21-62-26-62Z", INK);
    paint(c, "M-24 3 Q-36-26-29-61 Q-8-55 17-18Z", "#933043", 4);
    paint(c, "M-23-12 L-25-47 L-9-33 L-12-45 L8-23Z", "#ff9580");
    paint(c, "M-23-3 L-24-28 L-15-18 L-15-30 L1-15Z", CREAM);
    line(c, "M3-54 L14-44", 5, LIGHT);
  }
  c.restore();
}
function eye(c, x, y, side, p) {
  c.save();
  c.translate(x, y);
  c.rotate(0.05 * side);
  if (p.dizzy) {
    c.rotate(p.orbit * side);
    oval(c, 0, 0, 23, 23, CREAM);
    line(c, "M-2 1 C-2-7 9-5 9 3 C9 17-14 14-14-1 C-14-23 19-22 19 0 C19 24-13 29-21 7", 6);
  } else if (p.disappointed) {
    oval(c, 0, 2, 16, 17, INK);
    oval(c, 0, 12, 11, 5, "#68cddd");
    oval(c, -5, -3, 6, 6, "#fffef7");
    oval(c, 6, 2, 3, 3, "#fff9d6");
  } else if (p.ouch) {
    c.scale(-side, 1);
    line(c, "M-10-9 L8 1 L-10 10", 6.5);
  } else if (p.happy || p.blink > 0.75) {
    line(c, "M-13 3 Q0-13 13 3", 6);
  } else {
    c.scale(side > 0 ? 0.89 : 1, 1 - p.blink);
    oval(c, 0, 0, 14, 19.5, "#271729");
    oval(c, 1, 9, 9, 7, "#663039");
    oval(c, 0, 4, 10.5, 8.5, "#271729");
    oval(c, -4, -7, 5.5, 6, "#fffef7");
    oval(c, 5, 2, 2.6, 2.6, "#fff9d6");
  }
  c.restore();
}
function muzzle(c, p) {
  if (p.disappointed) {
    line(c, "M12 182 Q26 165 45 180", 6);
  } else if (p.ouch) {
    line(c, "M13 178 Q20 169 28 176 Q34 169 42 176", 4.5);
  } else if (p.air) {
    oval(c, 29, 176, 7, 9, INK);
    oval(c, 29, 180, 4, 3, "#ff8b88");
  } else {
    paint(c, "M10 168 Q21 171 28 164 Q36 170 45 165 Q42 185 29 186 Q18 187 10 168Z", INK, 3.5);
    paint(c, "M19 177 Q28 170 38 176 Q29 191 19 177Z", "#ff7971");
    line(c, "M5 166 Q15 174 28 164 Q37 170 48 163", 4.5);
  }
  paint(c, "M17 152 Q18 147 29 147 Q44 146 42 152 Q40 159 30 163 Q23 162 17 152Z", "#291a2b", 2);
  oval(c, 25, 151, 4, 1.8, "#ffdac6", -0.12);
}

function head(c, p, rim) {
  c.save();
  c.translate(p.look, p.nod);
  pivot(c, 3, 185, p.tilt);
  ear(c, true, p.rightEar, rim);
  ear(c, false, p.leftEar, rim);
  const outline =
    "M-87 102 Q-74 69-33 59 L-43 45 Q-21 43-6 55 L-10 40 Q10 43 20 56 C62 56 90 78 96 112 Q99 126 113 138 L101 140 L115 156 Q107 167 95 168 L101 174 Q72 203 14 203 C-33 205-73 202-103 175 L-94 170 Q-107 167-118 154 L-101 140 L-113 138 Q-95 129-87 102Z";
  edge(c, outline, FOX, rim, 7);
  if (!rim) {
    c.save();
    c.clip(path(outline));
    paint(c, "M-95 143 Q-90 85-42 70 Q-16 63 0 69 L-18 73 Q-69 88-72 141Z", "#ff8634");
    paint(c, "M-118 134 Q-84 116-79 93 Q-75 121-56 144 L-105 160Z", SHADE);
    paint(c, "M86 113 L111 129 L122 150 L93 139Z", SHADE);
    // Tufted, continuous white mask curves under the eyes and up to the nose.
    paint(
      c,
      "M-128 146 Q-106 148-88 129 L-88 141 Q-74 133-70 125 C-66 148-46 153-20 155 Q3 157 14 150 Q28 140 45 151 Q62 158 77 153 Q93 148 95 130 L120 149 L122 214 H-132Z",
      CREAM,
    );
    paint(
      c,
      "M-113 159 Q-94 167-75 167 L-83 172 Q-61 184-21 185 Q19 200 77 184 L82 178 L102 168 L115 211 H-124Z",
      "#ffd399",
    );
    line(c, "M-60 97 Q-54 90-47 87", 7, "#ffc05d");
    line(c, "M-38 83 L-35 82", 6, "#ffc05d");
    paint(c, "M-2 65 L-13 55 L5 62 L0 52 L16 64Z", LIGHT);
    c.restore();
    line(c, outline, 7);
    c.translate(p.look * 0.5, p.nod * 0.5);
    for (const x of [-52, 87]) {
      oval(c, x, 156, x < 0 ? 15 : 11, 7, "#ff9074", -0.08);
      line(
        c,
        x < 0 ? "M-57 155 L-59 158 M-49 155 L-51 158" : "M84 155 L82 158 M91 155 L89 158",
        2.7,
        "#ffe6b2",
      );
    }
    const brow = p.ouch ? 4 : -2 * p.joy;
    c.save();
    c.translate(0, brow);
    if (p.disappointed) {
      line(c, "M-45 111 Q-29 111-17 97 M54 96 Q65 108 81 109", 6.5);
      paint(c, "M-75 82 C-78 94-96 108-88 119 C-80 131-62 124-63 111 Q-64 100-75 82Z", "#69e2ff", 5);
      line(c, "M-82 111 L-81 115", 4, PAPER);
    } else {
      line(c, "M-38 103 Q-30 96-21 99 M61 98 Q70 95 76 101", 5.3);
    }
    c.restore();
    eye(c, -23, 130, -1, p);
    eye(c, 68, 128, 1, p);
    muzzle(c, p);
  }
  c.restore();
}

// Positive angles swing the paws out. Progress controls the whole gesture
// while the caller remains responsible for moving the feet through the world.
const pulse = (t) => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t));

function ease(t) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

// A missed goal is separate from a collision. Recoil, rattle, then slump.
// Only action progress drives the gesture, including the held last frame.
function failedPose(t) {
  const recoil = pulse(t / 0.24);
  const wobble = Math.sin(8 * Math.PI * (t - 0.13)) * pulse((t - 0.13) / 0.57);
  const drop = ease((t - 0.59) / 0.25);
  const flop = ease(t / 0.17);
  const settle = pulse((t - 0.71) / 0.22);
  return {
    jump: 0,
    kick: 0.88 * recoil,
    joy: 0,
    step: 0,
    stride: 0,
    gait: 0,
    bob: -2 - 13 * recoil + 10 * drop + 6 * settle,
    lean: -0.17 * recoil + 0.048 * wobble - 0.032 * drop,
    tilt: -0.04 - 0.08 * recoil + 0.13 * wobble + 0.145 * drop,
    nod: -3 * recoil + 9 * drop + 4 * settle,
    look: -6 * drop - 10 * wobble,
    leftEar: -flop * (0.69 + 0.42 * drop + 0.16 * wobble),
    rightEar: flop * (0.35 + 0.47 * drop - 0.14 * wobble),
    tail: 0.17 * recoil - 0.27 * drop + 0.13 * wobble,
    wind: 0.32 * recoil - 0.48 * drop + 0.2 * wobble,
    nearArm: 0.62 + 1.11 * recoil + 0.26 * wobble - 0.48 * drop,
    farArm: 0.53 + 1.23 * recoil - 0.33 * wobble - 0.41 * drop,
    blink: pulse((t - 0.59) / 0.13),
    dizzy: t > 0.025 && t < 0.63,
    air: t > 0.025 && t < 0.68,
    disappointed: t >= 0.68,
    orbit: t * Math.PI * 3.8,
    stars: ease((t - 0.045) / 0.105) * (1 - ease((t - 0.56) / 0.21)),
  };
}

function stars(c, p) {
  const star = "M0-22 L7-8 L22-6 L11 5 L14 20 L0 13 L-14 20 L-11 5 L-22-6 L-7-8Z";
  for (let i = 0; i < 3; i++) {
    const angle = p.orbit + (i * Math.PI * 2) / 3;
    const depth = Math.sin(angle);
    const size = p.stars * (0.86 + 0.19 * depth);
    c.save();
    c.translate(-11 + 104 * Math.cos(angle), 9 + 23 * depth);
    c.rotate(0.33 * Math.sin(2 * angle));
    c.scale(size, size);
    edge(c, star, GOLD, true, 5);
    edge(c, star, GOLD, false, 5);
    line(c, "M-9-3 L-4-4", 4, PAPER);
    c.restore();
  }
}

function pose(t, phase, walk, action, progress) {
  if (action === "fail") return failedPose(progress);
  const wave = pulse(progress);
  const jump = action === "jump" ? wave : 0;
  const bump = action === "bump" ? wave : 0;
  const scoop = action === "pickup" ? wave : 0;
  const cheer = action === "cheer" ? wave : 0;
  const beat = cheer * Math.sin(4 * Math.PI * progress);
  const joy = cheer + (action === "pickup" ? pulse(progress * 2 - 1) : 0);
  const gait = walk * (1 - jump - bump - cheer - scoop);
  const step = -Math.sin(phase) * gait;
  const stride = Math.cos(phase) * gait;
  const breath = Math.sin(3.5 * t);
  const twitch = (offset) => {
    const u = (t + offset) % 4.1;
    return u < 0.39 ? Math.sin(u * 22) * (1 - u / 0.39) : 0;
  };
  const blink = (at) => Math.max(0, 1 - Math.abs((t % 7.9) - at) / 0.095);
  return {
    jump,
    kick: cheer * 0.7 + 0.3 * beat,
    joy,
    step,
    stride,
    gait,
    bob:
      -2.3 * (1 + breath) - 8 * Math.abs(step) - 6 * cheer - 4 * Math.abs(beat) + 7 * scoop + 6 * bump,
    lean: gait * 0.07 - bump * 0.15 + scoop * 0.09,
    tail: 0.09 * Math.sin(3 * t) + 0.12 * step - 0.11 * jump + 0.075 * cheer * Math.sin(18 * t),
    wind: 0.07 * Math.sin(6.8 * t) + 0.24 * walk + 0.13 * jump - 0.16 * scoop,
    blink: Math.max(blink(2.8), blink(6.94), blink(7.19)),
    leftEar: 0.04 * breath - 0.32 * twitch(2.1) - 0.14 * jump - 0.24 * bump - 0.07 * step,
    rightEar: -0.025 * breath + 0.31 * twitch(1.92) + 0.07 * jump + 0.24 * bump - 0.06 * step,
    tilt: -0.04 + 0.035 * Math.sin(t * 1.9) - 0.08 * joy + 0.05 * beat + 0.07 * step + 0.08 * bump,
    nod: 1.3 * breath + 4 * scoop - 4 * joy - 2 * jump,
    look: 1.6 * Math.sin(1.7 * t) + 3 * scoop - 3 * bump,
    nearArm: 0.62 + 0.07 * breath - stride + 0.86 * jump + 1.13 * cheer + 0.2 * beat + 0.58 * bump,
    farArm:
      0.53 -
      0.08 * breath +
      stride +
      1.04 * jump +
      1.21 * cheer -
      0.2 * beat +
      0.68 * bump +
      0.82 * scoop,
    ouch: bump > 0.35,
    air: jump > 0.45,
    happy: joy > 0.28,
  };
}

function draw(c, p, face, avatar = false) {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.save();
  const scale = c.canvas.width / (avatar ? 252 : SIZE);
  c.scale(scale, scale);
  c.translate(avatar ? 127 : footX(face), avatar ? 8 : FOOT_Y - 326);
  c.scale(face, 1);
  c.lineJoin = "round";
  c.lineCap = "round";
  for (const rim of [true, false]) {
    c.save();
    if (!avatar) {
      // Narrow the stance into a passing pose before each foot swings through.
      const swing = 40 * p.stride - 25 * p.gait + 7 * p.jump;
      boot(
        c,
        28 + swing,
        3 + 21 * Math.max(0, p.step) + 16 * p.jump,
        -0.33 * p.stride - 0.4 * p.jump,
        rim,
      );
      boot(
        c,
        -31 - swing - 6 * p.kick,
        20 * Math.max(0, -p.step) + 26 * p.jump + 15 * p.kick,
        0.33 * p.stride + 0.55 * p.jump + 0.44 * p.kick,
        rim,
      );
      c.translate(0, p.bob);
      pivot(c, 0, 267, p.lean);
      tail(c, p, rim);
      streamer(c, p, rim);
      arm(c, true, p.farArm, rim);
      body(c, rim);
      arm(c, false, p.nearArm, rim);
      satchel(c, rim);
    }
    scarf(c, rim);
    head(c, p, rim);
    c.restore();
  }
  if (p.stars > 0) stars(c, p);
  c.restore();
}
function sheet(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas.getContext("2d");
}

export function portrait() {
  const c = sheet(504);
  draw(c, pose(0, 0, 0, "idle", 0), 1, true);
  return c.canvas;
}

export function createHero() {
  const group = new THREE.Group();
  group.name = "Pip";
  const c = sheet(512);
  const texture = new THREE.CanvasTexture(c.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4; // Keep the tall, narrow edge crisp during a turn.
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.01,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const sprite = new THREE.Sprite(material);
  // Sprite coordinates measure from the bottom-left of the texture.
  sprite.center.y = (SIZE - FOOT_Y) / SIZE;
  const size = (SIZE * 1.3) / 324;
  group.add(sprite);

  let phase = 0,
    walk = 0,
    side = 1,
    openness = 1,
    turned = 1,
    landed = 1,
    last = -1,
    lastFailProgress,
    lastFace,
    lastAction;
  function update({
    time = 0,
    dt = 0,
    walking = false,
    face = 1,
    action = "idle",
    progress = 0,
    stride,
    reverse = 1,
  } = {}) {
    const moving = walking || action === "walk";
    walk += (Number(moving) - walk) * (1 - Math.exp(-22 * dt));
    phase += dt * 16 * walk;
    // Keep the visible side until the edge. An interrupted turn can then
    // retrace its current angle without a jump in width.
    turned += dt;
    if (face !== side) {
      openness = Math.max(0, openness - dt / 0.075);
      if (openness === 0) {
        side = face;
        turned = 0;
      }
    } else {
      openness = Math.min(1, openness + dt / 0.09);
    }
    // Seeking a recording can skip the turn or move backwards through it.
    if (stride !== undefined) {
      walk = Number(moving);
      phase = stride;
      side = reverse < 0.5 ? -face : face;
      openness = Math.abs(reverse * 2 - 1);
      turned = 1;
      landed = 1;
    }
    // Scale around the soles every display frame, even between texture draws.
    // A turn always gets one frame on its edge, including at low frame rates.
    const spread = Math.sin((openness * Math.PI) / 2);
    const spring = 0.045 * pulse((turned - 0.045) / 0.11) ** 2;
    if (action === "jump") landed = 1;
    else landed = lastAction === "jump" ? dt : landed + dt;
    const squash = 0.075 * pulse(landed / 0.1) - 0.022 * pulse((landed - 0.1) / 0.105);
    const width = 0.05 + spread * (0.95 + spring + squash * 0.6);
    sprite.scale.set(size * width, size * (1 - squash), 1);
    if (
      stride === undefined &&
      side === lastFace &&
      action === lastAction &&
      (action === "fail" ? progress === lastFailProgress : time >= last && time - last < 1 / 40)
    )
      return;
    if (action === "fail") lastFailProgress = progress;
    sprite.center.x = footX(side) / SIZE;
    draw(c, pose(time, phase, walk, action, progress), side);
    texture.needsUpdate = true;
    last = time;
    lastFace = side;
    lastAction = action;
  }
  update();
  return { group, update };
}
