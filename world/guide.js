import * as THREE from "three";

const INK = "#3a1d33",
  PAPER = "#fff8de",
  GOLD = "#ffcf38";
const MINT = "#17dfbb",
  TEAL = "#009e96",
  MILK = "#fcffed";
const SIZE = 328,
  BASE = 271;
const paths = new Map();

function paint(c, d, fill, width = 0, ink = INK) {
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

function edge(c, path, fill, rim, width = 7) {
  paint(c, path, rim ? PAPER : fill, rim ? width + 7 : width, rim ? PAPER : INK);
}

function dot(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

// Two independently hinged wings fold behind each cheek. All paths are local
// to their hinge, so the paper rim follows the silhouette throughout a beat.
function wings(c, side, time, rim) {
  const beat = time * 25 + side * 0.13;
  c.save();
  c.translate(side * 59, 159);
  c.scale(side * (side > 0 ? 0.9 : 1), 1);
  c.save();
  c.rotate(0.16 * Math.sin(beat - 0.65));
  edge(c, "M0 0 C47-19 82 20 56 37 C32 50 6 23 0 0Z", "#97ede1", rim, 6);
  if (!rim) paint(c, "M22 9 Q50 14 51 27", null, 6, MILK);
  c.restore();
  c.rotate(-0.09 + 0.44 * Math.sin(beat));
  c.scale(1, 0.93 + 0.11 * Math.cos(beat));
  edge(c, "M-3 8 C-7-29 31-88 63-70 C94-51 58 7-3 8Z", MILK, rim);
  if (!rim) {
    paint(c, "M7 2 Q45-4 69-49 Q66-11 7 2Z", "#7ee6de");
    paint(c, "M20-12 Q37-23 46-43", null, 5, "#66caca");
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

function lantern(c, rim) {
  edge(c, "M-18 235 Q-19 263 0 264 Q18 263 17 235Z", TEAL, rim, 6);
  edge(c, "M-50 180 C-75 221-44 253 0 254 C45 254 73 218 50 177Z", GOLD, rim);
  if (rim) return;
  paint(c, "M-53 197 Q-28 247 40 234 Q27 251-5 250 Q-55 245-53 197Z", "#ff9130");
  paint(c, "M-52 183 Q0 214 53 180 L50 204 Q0 228-52 205Z", "#f59529");
  paint(c, "M-31 218 Q-25 229-15 230", null, 7, "#fff3a1");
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

function face(c, time, rim) {
  const outline =
    "M-86 145 C-86 95-52 66 0 66 C55 66 87 93 87 143 C92 189 54 207 6 208 C-46 209-90 194-86 145Z";
  edge(c, outline, MINT, rim, 8);
  if (rim) return;
  paint(c, "M-82 128 Q-70 181 3 184 Q69 185 83 148 Q78 206 0 203 Q-89 203-82 128Z", TEAL);
  paint(
    c,
    "M-66 161 Q-59 102-25 109 Q7 119 27 110 Q66 92 74 145 C85 178 58 195 9 196 Q-56 196-66 161Z",
    "#aaffdc",
  );
  paint(c, "M-58 99 Q-48 87-29 83 M-19 81 L-15 80", null, 7, "#a5ffed");
  paint(c, "M8 73 Q11 86 24 90 Q11 94 8 106 Q5 94-8 90 Q5 86 8 73Z", MILK);
  dot(c, -49, 164, 12, 7, "#ff8977");
  dot(c, 66, 162, 10, 7, "#ff8977");
  const t = time % 7.3;
  const closed = Math.max(
    0,
    1 - Math.min(Math.abs(t - 2.1), Math.abs(t - 5.65), Math.abs(t - 5.92)) / 0.128,
  );
  eye(c, -25, 143, closed);
  eye(c, 44, 141, closed);
  paint(c, "M0 161 Q10 165 21 160 Q19 177 11 177 Q1 177 0 161Z", INK, 4);
  paint(c, "M5 171 Q11 166 17 170 Q10 180 5 171Z", "#ff8d80");
}

function paw(c, side, time, rim) {
  c.save();
  c.translate(side * 51, 196);
  c.scale(side, 1);
  c.rotate(0.11 * Math.sin(4.8 * time + side));
  edge(c, "M-14 4 C-14-12 2-16 10-7 C31 17 10 36-6 22 Q-13 14-14 4Z", MINT, rim, 6);
  if (!rim) paint(c, "M0-2 L4 2", null, 5, "#b1fff5");
  c.restore();
}

function draw(c, time, direction, avatar = false) {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  c.save();
  const scale = c.canvas.width / (avatar ? 280 : SIZE);
  c.translate(c.canvas.width / 2, 0);
  c.scale(direction * scale, scale);
  c.lineCap = c.lineJoin = "round";
  for (let pass = 0; pass < 2; pass++) {
    const rim = pass === 0;
    wings(c, -1, time, rim);
    wings(c, 1, time, rim);
    lantern(c, rim);
    c.save();
    c.translate(0, 145);
    c.rotate(-0.045 + 0.04 * Math.sin(time * 2.6));
    c.translate(0, -145);
    feeler(c, -1, time, rim);
    feeler(c, 1, time, rim);
    face(c, time, rim);
    c.restore();
    paw(c, -1, time, rim);
    paw(c, 1, time, rim);
  }
  c.restore();
}

function sheet(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas.getContext("2d");
}

export function guidePortrait() {
  const c = sheet(504);
  draw(c, 0, 1, true);
  return c.canvas;
}

export function createGuide() {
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
    clock = 0;
  function update({ time, dt = 0, face = 1 } = {}) {
    clock = time ?? clock + dt;
    const sign = face < 0 ? -1 : 1;
    if (clock >= last && clock - last < 1 / 30 && direction === sign) return;
    last = clock;
    direction = sign;
    draw(c, clock, direction);
    texture.needsUpdate = true;
  }
  update();
  return { group, update };
}
