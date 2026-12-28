import * as THREE from "three";
import {
  INK,
  PAPER,
  GOLD,
  MILK,
  paint,
  edge,
  dot,
  costume,
  crest,
  accessory,
  pin,
} from "./guide-designs.js";
const SIZE = 328,
  BASE = 271;

// Two independently hinged wings fold behind each cheek. All paths are local
// to their hinge, so the paper rim follows the silhouette throughout a beat.
function wings(c, side, time, rim, d) {
  const beat = time * 25 + side * 0.13;
  const owl = d.family === "owl";
  c.save();
  c.translate(side * 59, 159);
  c.scale(side * (side > 0 ? 0.9 : 1), 1);
  if (d.kit) c.scale(0.9, 0.9);
  c.save();
  c.rotate(0.16 * Math.sin(beat - 0.65));
  edge(c, "M0 0 C47-19 82 20 56 37 C32 50 6 23 0 0Z", d.kit ? d.coat : "#97ede1", rim, 6);
  if (!rim) paint(c, "M22 9 Q50 14 51 27", null, 6, MILK);
  c.restore();
  c.rotate(-0.09 + 0.44 * Math.sin(beat));
  c.scale(1, 0.93 + 0.11 * Math.cos(beat));
  if (owl) {
    edge(c, "M0 7 Q27-12 64-59 Q80-55 66-26 Q83-32 74-10 Q68 10 42 11 Q40 20 22 20Z", d.coat, rim);
    if (!rim) {
      paint(c, "M13 6 Q38-4 61-36 Q58-8 33 0 Q42 3 56-2 Q40 12 13 6Z", d.mask);
    }
    c.restore();
    return;
  }
  edge(c, "M-3 8 C-7-29 31-88 63-70 C94-51 58 7-3 8Z", MILK, rim);
  if (!rim) {
    paint(c, "M7 2 Q45-4 69-49 Q66-11 7 2Z", d.accent);
    paint(c, "M20-12 Q37-23 46-43", null, 5, d.kit ? d.coat : "#66caca");
  }
  c.restore();
}

function feeler(c, side, time, rim) {
  c.save();
  c.translate(side * 29, 85);
  c.scale(side, 1);
  c.rotate(0.11 * Math.sin(5 * time + side * 0.5));
  paint(c, "M0 0 Q0-35 22-48", null, rim ? 15 : 8, rim ? PAPER : INK);
  edge(c, "M9-53 C9-73 38-73 38-53 C38-35 9-35 9-53Z", GOLD, rim, 6);
  if (!rim) dot(c, 20, -58, 4.5, 4, MILK);
  c.restore();
}

function lantern(c, rim, d) {
  edge(c, "M-18 235 Q-19 263 0 264 Q18 263 17 235Z", d.shadow, rim, 6);
  edge(c, "M-50 180 C-75 221-44 253 0 254 C45 254 73 218 50 177Z", d.bell, rim);
  if (rim) return;
  paint(c, "M-53 197 Q-28 247 40 234 Q27 251-5 250 Q-55 245-53 197Z", d.kit ? d.shadow : "#ff9130");
  paint(c, "M-52 183 Q0 214 53 180 L50 204 Q0 228-52 205Z", d.kit ? d.shadow : "#f59529");
  paint(c, "M-31 218 Q-25 229-15 230", null, 7, "#fff3a1");
  if (d.kit) {
    paint(c, "M8 223 L13 232 L24 235 L13 238 L8 248 L4 238 L-5 235 L4 232Z", MILK);
    return;
  }
  paint(c, "M9 201 Q13 220 29 224 Q13 228 9 246 Q5 228-11 224 Q5 220 9 201Z", MILK);
}

function eye(c, x, y, closed) {
  c.save();
  c.translate(x, y);
  if (closed > 0.72) {
    paint(c, "M-14 2 Q-1-11 14 2", null, 7);
  } else {
    c.scale(1, 1 - closed);
    dot(c, 0, 0, 16.5, 23.5, INK);
    dot(c, 2, 13, 9, 6, "#845172");
    dot(c, 5, -9, 6.6, 7.2, "#fff");
    dot(c, -5, 3, 3.1, 3.1, "#fff");
  }
  c.restore();
}

function mask(c, d, time, rim) {
  const outline =
    "M-86 145 C-86 95-52 66 0 66 C55 66 87 93 87 143 C92 189 54 207 6 208 C-46 209-90 194-86 145Z";
  edge(c, outline, d.coat, rim, 8);
  if (!rim) {
    paint(c, "M-82 128 Q-70 181 3 184 Q69 185 83 148 Q78 206 0 203 Q-89 203-82 128Z", d.shadow);
    const face =
      d.family === "owl"
        ? "M-71 147 C-71 91-8 97 8 119 C35 91 79 100 79 144 C79 183 36 197 8 197 Q-73 190-71 147Z"
        : "M-66 161 Q-59 102-25 109 Q7 119 27 110 Q66 92 74 145 C85 178 58 195 9 196 Q-56 196-66 161Z";
    paint(c, face, d.mask);
    if (!d.kit || d.kit === "sprout") {
      paint(c, "M-58 99 Q-48 87-29 83 M-19 81 L-15 80", null, 7, d.kit ? "#ceffeb" : "#a5ffed");
      paint(c, "M8 73 Q11 86 24 90 Q11 94 8 106 Q5 94-8 90 Q5 86 8 73Z", MILK);
    }
  }
  accessory(c, d, time, rim);
}
function specs(c, d) {
  if (d.specs === "round") {
    paint(c, "M2 141 Q8 136 16 141 M-55 141 L-75 130 M72 139 L82 132", null, 6);
  }
  for (const x of d.specs === "mono" ? [-25] : [-25, 44]) {
    const y = x < 0 ? 143 : 141;
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.arc(0, 0, 29, 0, Math.PI * 2);
    c.lineWidth = 7;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 2.5;
    c.strokeStyle = d.kit === "scientist" ? "#58daff" : GOLD;
    c.stroke();
    paint(c, "M-19-11 L-12-19", null, 5, MILK);
    c.restore();
  }
}
function expression(c, d, time, mood) {
  const win = mood === "win",
    miss = mood === "miss";
  const t = time % 7.3;
  const blink = Math.max(
    0,
    1 - Math.min(Math.abs(t - 2.1), Math.abs(t - 5.65), Math.abs(t - 5.92)) / 0.128,
  );
  dot(c, -49, 164, 12, 7, "#ff8977");
  dot(c, 66, 162, 10, 7, "#ff8977");
  for (const x of [-25, 44]) {
    const y = x < 0 ? 143 : 141;
    if (miss) {
      c.save();
      c.translate(x, y);
      c.scale(x < 0 ? 1 : -1, 1);
      paint(c, "M-15-12 L10 2 L-13 11", null, 7);
      c.restore();
    } else eye(c, x, y, win ? 1 : blink);
  }
  if (d.specs) specs(c, d);
  if (miss) {
    paint(c, "M-68 142 Q-90 165-70 168 Q-53 166-68 142Z", "#55d9ff", 4.5);
    dot(c, -72, 160, 2.5, 3, MILK);
    paint(c, "M-2 180 Q10 166 22 180", null, 6);
  } else if (win) {
    paint(c, "M-9 163 Q10 170 28 162 Q26 189 9 188 Q-7 186-9 163Z", INK, 3);
    paint(c, "M-1 178 Q9 172 20 178 Q11 194-1 178Z", "#ff847d");
    paint(c, "M-67 112 L-62 123 L-51 127 L-62 130 L-67 142 L-71 130 L-82 127 L-71 123Z", GOLD, 3.5);
  } else if (d.family === "owl") {
    paint(c, "M-2 166 Q10 153 22 166 Q19 178 10 182 Q0 177-2 166Z", "#ff8e22", 4.5);
    paint(c, "M3 166 Q8 161 17 165 L11 170Z", "#fff5a5");
  } else if (d.family === "hare") {
    paint(c, "M4 161 Q9 157 16 161 L10 168Z", INK, 3);
    paint(c, "M-8 170 Q-3 181 10 168 Q21 180 27 170", null, 4.5);
  } else {
    paint(c, "M0 161 Q10 165 21 160 Q19 177 11 177 Q1 177 0 161Z", INK, 4);
    paint(c, "M5 171 Q11 166 17 170 Q10 180 5 171Z", "#ff8d80");
    if (d.family === "dragon") {
      paint(c, "M-7 161 L-1 172 L4 161 M18 161 L25 172 L30 161", MILK, 3);
    }
  }
}
function paw(c, side, time, rim, d, mood) {
  c.save();
  c.translate(side * 51, 196);
  c.scale(side, 1);
  const swing = mood === "win" ? -1.55 + 0.26 * Math.sin(14 * time) : mood === "miss" ? 0.95 : 0;
  c.rotate(swing + 0.11 * Math.sin(4.8 * time + side));
  edge(c, "M-14 4 C-14-12 2-16 10-7 C31 17 10 36-6 22 Q-13 14-14 4Z", d.coat, rim, 6);
  if (!rim) paint(c, "M0-2 L4 2", null, 5, d.kit ? MILK : "#b1fff5");
  c.restore();
}

function draw(c, time, direction, d, mood, avatar = false) {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.save();
  const scale = c.canvas.width / (avatar ? 280 : SIZE);
  c.translate(c.canvas.width / 2, 0);
  c.scale(direction * scale, scale);
  c.lineCap = c.lineJoin = "round";
  for (const rim of [true, false]) {
    wings(c, -1, time, rim, d);
    wings(c, 1, time, rim, d);
    lantern(c, rim, d);
    c.save();
    c.translate(0, 145);
    const reaction = mood === "miss" ? 0.085 : mood === "win" ? 0.055 * Math.sin(10 * time) : 0;
    c.rotate(-0.045 + 0.04 * Math.sin(time * 2.6) + reaction);
    c.translate(0, -145);
    if (d.kit) crest(c, d, time, rim);
    else {
      feeler(c, -1, time, rim);
      feeler(c, 1, time, rim);
    }
    mask(c, d, time, rim);
    if (!rim) expression(c, d, time, mood);
    c.restore();
    pin(c, d, rim);
    paw(c, -1, time, rim, d, mood);
    paw(c, 1, time, rim, d, mood);
  }
  c.restore();
}
function sheet(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas.getContext("2d");
}

export function guidePortrait(id) {
  const c = sheet(504);
  draw(c, 0, 1, costume(id), "idle", true);
  return c.canvas;
}

export function createGuide(id) {
  const group = new THREE.Group();
  group.name = "Nooa";
  const c = sheet(SIZE);
  const texture = new THREE.CanvasTexture(c.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.01,
      depthWrite: false,
      depthTest: false,
      fog: false,
      toneMapped: false,
    }),
  );
  sprite.renderOrder = 9;
  sprite.center.y = (SIZE - BASE) / SIZE;
  sprite.scale.setScalar((0.82 * SIZE) / 264);
  group.add(sprite);

  let last = -1,
    direction = 1,
    clock = 0,
    current = costume(id),
    currentMood = "idle";
  function render() {
    last = clock;
    draw(c, clock, direction, current, currentMood);
    texture.needsUpdate = true;
  }
  // The same sprite and texture stay in the scene while the player swaps guides.
  function setAgent(nextId) {
    const next = costume(nextId);
    if (current === next) return;
    current = next;
    currentMood = "idle";
    render();
  }
  function update({ time, dt = 0, face = 1, mood = "idle" } = {}) {
    clock = time ?? clock + dt;
    const sign = face < 0 ? -1 : 1;
    if (clock >= last && clock - last < 1 / 30 && direction === sign && mood === currentMood) return;
    direction = sign;
    currentMood = mood;
    render();
  }
  render();
  return { group, update, setAgent };
}
