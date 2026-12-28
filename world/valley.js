import * as T from "three";
import { Batch, TAU, X, Z, R, pick, random, paint, oval, gradient, shadow, sprite } from "./art.js";
import { makeBeacon, makeCamp } from "./landmarks.js";

// The terrain is continuous. Grid coordinates describe the physical footprints of the obstacles.
const paths = [
  [
    [-1.2, 11],
    [-1, 7],
    [0.05, 5.55],
    [3.5, 5.1],
    [4.9, 4.8],
    [7.3, 2.45],
    [7.65, 0],
    [10, 0],
    [12.8, 0],
    [12.8, -4.8],
    [17.4, -4.9],
    [20, -5.25],
    [20.3, -9.6],
  ],
  [
    [-3.85, -0.75],
    [-2.9, -0.25],
    [-1.1, 0.02],
    [0.1, 0.07],
    [-0.25, 2.7],
    [0.05, 5.55],
  ],
  [
    [0.1, 0.07],
    [0.28, -2.31],
    [-0.22, -4.93],
    [1.32, -5.35],
    [4.7, -4.95],
    [7.1, -4.68],
    [7.65, 0],
  ],
  [
    [12.8, 0],
    [13.54, 3],
    [15.2, 5.38],
    [20, 5],
    [20.43, 2.62],
    [19.6, 0.22],
    [20, -5.25],
  ],
];
const tracks = [];
for (const path of paths) {
  const curve = new T.CatmullRomCurve3(path.map(([x, z]) => new T.Vector3(x, 0, z)));
  for (let i = 0; i <= 260; i++) {
    let p = curve.getPoint(i / 260);
    tracks.push([p.x, p.z, 0.83 + 0.13 * Math.sin(i * 0.134) + 0.07 * Math.sin(i * 0.31)]);
  }
}
function onPath(x, z, edge = 0) {
  for (let i = 0; i < tracks.length; i += 4) {
    const [a, b, w] = tracks[i];
    if ((x - a) ** 2 + (z - b) ** 2 < (w + edge) ** 2) return true;
  }
  return false;
}
function ground(ao) {
  const map = paint(3072, 2048, (c, w, h) => {
    const rand = random(19844);
    c.scale(w / 37.5, h / 25);
    c.translate(8.75, 12.5);
    c.fillStyle = "#9bd443";
    c.fillRect(-10, -13, 42, 26);
    for (let i = 0; i < 480; i++)
      gradient(
        c,
        rand(-9, 30),
        rand(-13, 13),
        rand(0.7, 3.9),
        rand(0.5, 2.5),
        pick(["#f5eb5157", "#428d3857", "#4ab23e58", "#93d83683", "#ffe86047"]),
      );
    for (let i = 0; i < 30000; i++) {
      let x = rand(-9, 30),
        z = rand(-12, 12);
      oval(
        c,
        x,
        z,
        rand(0.014, 0.17),
        rand(0.009, 0.04),
        pick(["#e9ff774f", "#5dac4048", "#53863337", "#fded624f"]),
        rand(-0.6, 0.6),
      );
    }
    for (const [pad, color] of [
      [0.22, "#c2d546"],
      [0.095, "#dbca54"],
      [0.03, "#f4c679"],
      [-0.13, "#ffd88e"],
    ]) {
      for (const [x, z, rad] of tracks) oval(c, x, z, rad + pad, rad + pad, color);
    }
    for (let i = 0; i < 12000; i++) {
      let [x, z, d] = pick(tracks);
      const r = rand(0, d + 0.24),
        a = rand(0, TAU);
      x += Math.cos(a) * r;
      z += Math.sin(a) * r;
      oval(
        c,
        x,
        z,
        rand(0.013, 0.081),
        rand(0.009, 0.044),
        pick(["#e79b4a57", "#ffe8a87a", "#fff6c972", "#b678443d"]),
        rand(-1, 1),
      );
    }
    for (let i = 0; i < 210; i++) {
      const [x, z] = pick(tracks),
        s = rand(0.04, 0.16),
        a = rand(-1.5, 1.5);
      oval(c, x, z + 0.014, s, s * 0.67, "#c88c505f", a);
      oval(c, x, z, s, s * 0.67, "#ffe8ad", a);
    }
    for (const [x, z, w, d, k] of ao) gradient(c, x, z, w, d, k ?? "#32522d99", 0.16);
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(37.5, 25), new T.MeshLambertMaterial({ map }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.x = 10;
  mesh.receiveShadow = true;
  return mesh;
}
function rock(b, x, z, r, h) {
  const color = pick([0x95909b, 0xa29087, 0x817987, 0x948a86]);
  b.blob(0x756774, x, h * 0.39, z, r, h * 0.69, r * 0.88, 0.02, R(-0.45, 0.45), 0.13);
  b.blob(color, x - r * 0.11, h * 0.59, z, r * 0.96, h * 0.56, r * 0.88, 0.13, R(-0.4, 0.4), -0.04);
  b.blob(0x53a041, x - r * 0.12, h * 0.88, z, r * 0.88, h * 0.35, r * 0.79, 0.08, 0.41, -0.08);
  b.blob(0xa1cf42, x - r * 0.12, h * 0.97, z, r * 0.86, h * 0.29, r * 0.76, 0.08, 0.41, -0.08);
  for (let i = 0; i < 5; i++) {
    const a = R(0, TAU),
      s = r * R(0.13, 0.32);
    b.blob(
      pick([0xb1a198, 0x817883, 0xaaa1a7]),
      x + Math.cos(a) * r * 0.84,
      s * 0.37,
      z + Math.sin(a) * r * 0.8,
      s,
      s * 0.68,
      s * 0.8,
      0,
      i,
    );
  }
}
function daisyTop(b, x, y, z) {
  b.branch(0x367b22, x, y - 0.21, z, x + 0.02, y + 0.14, z, 0.019);
  b.blob(0xfff2bb, x + 0.02, y + 0.13, z, 0.078, 0.059, 0.08);
}
function pine(b, x, y, z, s, dark = false) {
  b.tube(0x6f4430, x, y + 0.72 * s, z, 0.16 * s, 1.55 * s, 0.72);
  const colors = dark
    ? [0x196951, 0x258055, 0x388952, 0x78b348]
    : [0x23785d, 0x319255, 0x66b843, 0x61b448];
  for (let j = 0; j < 4; j++) {
    const w = (1.16 - 0.19 * j) * s;
    b.tube(
      colors[j],
      x,
      y + s * (1.16 + j * 0.52),
      z,
      w,
      1.4 * s,
      j === 3 ? 0.015 : 0.18,
      8,
      0.02,
      j * 0.91,
      0.04,
    );
    b.tube(0x236452, x, y + s * (0.48 + j * 0.52), z, w * 0.9, 0.13 * s, 1.06, 8, 0.02, j * 0.91, 0.04);
  }
}
function broad(b, x, z, s, hue = 0) {
  const palette = [
    [0x1e7852, 0x4caa40, 0x84c53a, 0xc8de48],
    [0x338243, 0x85b834, 0xc5d735, 0xf1eb51],
    [0x217765, 0x3ca05b, 0x6cbe49, 0xacdf5b],
    [0x9d493b, 0xdf6533, 0xff9231, 0xffce42],
  ][hue];
  b.branch(0x714032, x, 0, z, x - 0.12 * s, 2.45 * s, z, 0.35 * s, 0.5);
  for (let i = 0; i < 6; i++) {
    let a = (i * TAU) / 6;
    b.branch(
      0x754731,
      x,
      0.65 * s,
      z,
      x + 0.55 * s * Math.sin(a),
      0,
      z + 0.55 * s * Math.cos(a),
      s * 0.18,
      0.84,
      5,
    );
  }
  for (const [dx, dy, dz, sz] of [
    [-1, 2.65, -0.1, 1.18],
    [1, 2.44, 0, 1.02],
    [0.52, 3.2, -0.25, 1.24],
    [-0.25, 2.87, 0.63, 1.12],
    [-0.32, 3.64, 0, 1.22],
  ]) {
    const a = x + dx * s,
      h = dy * s,
      v = z + dz * s,
      w = sz * s;
    b.branch(0x774331, x - 0.04 * s, 1.33 * s, z, a, h, v, 0.19 * s, 0.45);
    b.blob(palette[0], a, h - w * 0.16, v, w, w * 0.73, w * 0.91, 0.1, h, 0.1, 1);
    b.blob(palette[1], a, h + 0.1 * w, v, 1.1 * w, w * 0.81, w, 0.12, v, -0.04, 1);
    b.blob(palette[2], a - w * 0.13, h + 0.28 * w, v, w * 0.99, w * 0.76, w, 0.18, x, 0.1, 1);
    for (let k = 0; k < 7; k++) {
      const t = k * 2.4,
        len = R(0.3, 0.85),
        u = w * R(0.33, 0.55);
      b.blob(
        palette[k % 3 ? 2 : 3],
        a + w * (Math.cos(t) * len - 0.18),
        h + w * (0.99 - len * 0.36),
        v + Math.sin(t) * w * len,
        u,
        u * 0.64,
        u * 0.84,
        0.04,
        t,
        0.24,
      );
    }
  }
}
function shrub(b, x, z, h, p = 0) {
  const colors = [
    [0x379f4d, 0x63b93d, 0x9bd53f],
    [0x20885a, 0x429e4d, 0x69c74b],
    [0x1e7b60, 0x2b965f, 0x53b966],
  ][p];
  for (let i = -1; i <= 1; i++) {
    const w = h * (i === 0 ? 1 : 0.71);
    b.blob(colors[0], x + i * h * 0.62, w * 0.27, z, w, w * 0.72, w * 0.86, 0.04, x, 0.15);
    b.blob(colors[1], x + i * h * 0.62, w * 0.47, z, w * 0.86, w * 0.71, w * 0.85, 0.07, z, 0.1);
    if (p !== 2)
      b.blob(
        colors[2],
        x + i * h * 0.62 - w * 0.14,
        w * 0.68,
        z,
        w * 0.72,
        w * 0.47,
        w * 0.62,
        0.08,
        z,
        0.05,
      );
  }
}
function tuft(b, x, z, s) {
  const color = pick([0x5baf3d, 0x65bd42, 0x89c436, 0xb0d533, 0x409742]);
  for (let i = 0; i < 4; i++) {
    const a = R(0, TAU),
      dx = Math.cos(a) * s,
      dz = Math.sin(a) * s,
      l = R(0.54, 1.4);
    b.tri(
      [x - dz * 0.16, 0.012, z + dx * 0.16],
      [x + dz * 0.16, 0.013, z - dx * 0.16],
      [x + dx * l, s * R(0.6, 1.35), z + dz * l],
      color,
    );
  }
}
function daisy(b, x, z, s, petal) {
  const flowerColor = petal || pick([0xfffbdb, 0xffcf18, 0xff5a47, 0xfff7d8, 0xff8eab]);
  const y = s * R(1.5, 2.8),
    a = R(-0.56, 0.56);
  const dx = Math.sin(a),
    dz = Math.cos(a);
  b.branch(0x408445, x, 0, z, x, y, z, s * 0.105, 0.73, 4);
  b.blob(0x78b620, x + s * 0.52, s * 0.82, z, s * 0.77, s * 0.29, s * 0.31, 0, 0.05, 0.52);
  const pt = (u, v, d) => [
    x + s * (u * dz + dx * d),
    y + s * (v * 0.84 + d * 0.54),
    z + s * (-dx * u - 0.54 * v + d * dz),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + x;
    const l = pt(Math.cos(a - 0.37) * 0.69, Math.sin(a - 0.37) * 0.69, 0),
      r = pt(Math.cos(a + 0.37) * 0.69, Math.sin(a + 0.37) * 0.69, 0);
    const m = pt(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0.21);
    b.tri(pt(0, 0, 0), l, r, flowerColor);
    b.tri(l, m, r, flowerColor);
  }
  b.blob(
    flowerColor === 0xffcf18 ? 0xc86521 : 0xffb312,
    x,
    y + 0.04 * s,
    z + 0.07 * s,
    s * 0.3,
    s * 0.31,
    s * 0.29,
  );
}
function fence(b, x1, z1, x2, z2, n) {
  let last;
  for (let i = 0; i <= n; i++) {
    const x = x1 + ((x2 - x1) * i) / n,
      z = z1 + ((z2 - z1) * i) / n;
    b.block(0x905027, x, 0.35, z, 0.17, R(0.7, 0.88), 0.17, 0, 0.01, R(-0.08, 0.08));
    b.block(0xffcb77, x, 0.78, z, 0.16, 0.075, 0.16, 0, 0, 0.02);
    if (last)
      for (const h of [0.28, 0.53]) {
        b.branch(0xc1813d, x, h, z - 0.01, last[0], h + 0.02, last[1] - 0.01, 0.093, 1, 5);
        b.branch(0x7b3e24, x, h, z + 0.09, x, h, z + 0.125, 0.03, 1, 7);
      }
    last = [x, z];
  }
}
function mushroom(b, x, z, s) {
  b.tube(0xffe5ac, x, s * 0.36, z, s * 0.28, s * 0.81, 0.85);
  b.tube(0xffe7bf, x, s * 0.73, z, s * 0.73, s * 0.16, 1.08);
  b.blob(0xef402b, x, s * 0.86, z, s * 0.85, s * 0.58, s * 0.85);
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    b.blob(
      0xfff4d8,
      x + Math.cos(a) * s * 0.53,
      s * 1.24,
      z + Math.sin(a) * s * 0.53,
      s * 0.135,
      s * 0.08,
      s * 0.15,
    );
  }
}
export function valley(scene, world) {
  const walls = [],
    ao = [],
    permanent = new Batch(),
    blades = new Batch(),
    flowers = new Batch();
  const tree = (x, z, s, v) => {
    broad(permanent, x, z, s, v);
    ao.push([x, z, 2.2 * s, 1.5 * s]);
  };
  for (let i = 0; i < 77; i++) {
    const x = i * 0.78 - 18,
      s = R(0.6, 1.3);
    const z = R(-18, -12.35);
    pine(permanent, x, -1.57, z, s * 0.88, true);
  }
  for (let i = 0; i < 18; i++) {
    const x = i * 2.66 - 11;
    pine(
      permanent,
      x,
      -0.22,
      R(-11.5, -10.1),
      R(0.52, 1.03) * (Math.abs(x) < 2.8 ? 0.56 : 1),
      i % 2 === 0,
    );
  }
  for (let i = 0; i < 29; i++) {
    const x = -7 + i * 1.18;
    shrub(permanent, x, -8.9 + R(-0.5, 0.3), R(0.4, 0.89), i % 3);
  }
  // Two valleys separated by the granite ridge.
  for (const o of world.entities) {
    if (o.kind !== "WALL") continue;
    const x = X(o.x),
      z = Z(o.y),
      ridge = o.id.startsWith("ridge");
    const height = ridge ? R(2.09, 2.53) : R(0.84, 1.26) * (o.y === 4 ? 0.56 : 1);
    const rocks = new Batch();
    rock(rocks, x, z, ridge ? 1.41 : o.y === 4 ? 0.8 : 1.01, height);
    if (ridge) pine(rocks, x - 0.15, height * 0.93, z - 0.2, R(0.47, 0.85), true);
    if (!ridge) {
      for (let j = 0; j < 7; j++) {
        let dx = R(-0.42, 0.44),
          dz = R(-0.5, 0.5);
        tuft(blades, x + dx, z + dz, 0.19);
        if (j < 3) daisyTop(rocks, x + dx, height * 1.1, z + dz);
      }
      for (let j = 0; j < 6; j++) tuft(blades, x + R(-0.49, 0.4), z + R(-0.31, 0.35), R(0.1, 0.21));
      if (o.id === "rock-3") shrub(permanent, x + 0.29, z + 0.47, 0.65, 0);
    }
    const face = rocks.finish();
    walls.push({ x, z, face });
    scene.add(face);
    ao.push([x, z, 2.2, 2.1]);
  }
  tree(-4.78, -4.3, 1.21, 0);
  tree(4.87, -7.8, 0.88, 1);
  tree(8.36, -8.62, 1.18, 2);
  tree(14.2, -8.5, 1.1, 0);
  tree(22.7, -7.9, 1.26, 3);
  for (let i = 0; i < 9; i++) {
    const z = (i - 4) * 2.68;
    tree(-6.66, z, R(0.79, 1.52), i % 3);
    tree(25.85, z, R(0.8, 1.36), i % 2 ? 3 : 0);
  }
  tree(5.99, 9.8, 1.11, 0);
  tree(16.1, 9.7, 1.5, 3);
  // Small islands of foreground foliage between traversable centers.
  for (const [x, z, h] of [
    [-3.65, -2.83, 0.66],
    [-3, 1.48, 0.42],
    [-2.25, 1.46, 0.38],
    [3.64, -1.63, 0.73],
    [2.67, 1.36, 0.42],
    [2.7, 3.24, 0.53],
    [1.58, -3.23, 0.35],
    [5.9, -3.28, 0.41],
    [1.45, 3.72, 0.51],
    [3.4, 3.66, 0.53],
    [6.27, 1.19, 0.37],
    [-3.65, 2.89, 0.77],
    [0.8, -7.83, 0.55],
    [13.69, 1.55, 0.54],
    [19.1, -6.09, 0.48],
    [16.8, -1.22, 0.48],
    [17.8, 1.24, 0.48],
    [16, 3.8, 0.45],
    [21.5, 3.66, 0.6],
  ]) {
    shrub(permanent, x, z, h, pick([0, 1, 2]));
    ao.push([x, z, h * 2, h * 1.42]);
  }
  for (let i = 0; i < 77; i++) {
    const x = -7 + i * 0.46;
    shrub(permanent, x, R(9.25, 10.42), R(0.36, 1.4), i % 3);
  }
  fence(permanent, -3.68, -3.14, -1.36, -3.11, 2);
  fence(permanent, 1.38, -6.48, 4.5, -6.64, 3);
  fence(permanent, 4.3, 3.58, 6.56, 3.45, 2);
  fence(permanent, 16.1, 6.1, 18.35, 6.2, 2);
  fence(permanent, 16.3, -6.3, 18.9, -6.45, 2);
  for (let i = 0; i < 4700; i++) {
    const x = R(-5, 25),
      z = R(-8.4, 9);
    if (!onPath(x, z, 0.085)) tuft(blades, x, z, R(0.048, 0.207));
  }
  for (let i = 0; i < 225; i++) {
    const x = R(-4.9, 24.6),
      z = R(-8.4, 9.1),
      p = pick([0xfffbd8, 0xffea30, 0xff6231, 0xff8a96, 0xfafcef, 0x93a3ff]);
    if (onPath(x, z, 0.12)) continue;
    for (let j = 0; j < 5; j++) {
      const a = x + R(-0.33, 0.36),
        v = z + R(-0.28, 0.28);
      daisy(flowers, a, v, R(0.081, 0.167), p);
    }
  }
  for (const [x, z] of [
    [-1.8, 1.72],
    [1.67, 0.89],
    [2.03, -2.99],
    [6.46, -0.35],
    [11.78, -2.5],
    [16.36, -3.63],
    [21, -4.4],
  ]) {
    mushroom(permanent, x, z, 0.32);
    mushroom(permanent, x - 0.22, z + 0.11, 0.18);
  }
  const camp = makeCamp();
  camp.group.position.set(-3.58, 0, -1.23);
  camp.group.rotation.y = 0.66;
  camp.group.scale.setScalar(1.16);
  scene.add(camp.group);
  ao.push([-3.85, -0.97, 2.27, 1.78], [10, 0, 1.4, 1.95]);
  const beacon = makeBeacon();
  beacon.group.position.set(X(9), 0, Z(1) - 1.09);
  scene.add(beacon.group);
  ao.push([X(9), Z(1) - 1.09, 1.36, 1.07]);
  for (let i = 0; i < 17; i++) {
    const x = R(-3, 23),
      z = R(-7.6, 7.35);
    if (!onPath(x, z, 0.23)) {
      const s = R(0.08, 0.22);
      permanent.blob(0xaaa09a, x, s * 0.44, z, s * 1.35, s, s);
      ao.push([x, z, s * 2, s * 1.6]);
    }
  }
  // Direction sign in the grass by the ridge and locator flag by the camp.
  for (const [x, z] of [
    [1.3, 0.47],
    [6.29, -0.84],
    [13.92, -4.29],
    [20.97, 4.11],
  ]) {
    const post = new Batch();
    post.block(0x854424, 0, 0.59, 0, 0.13, 1.18, 0.115);
    post.block(0x592c1c, 0, 0.98, 0, 0.46, 0.1, 0.14);
    post.block(0x904827, 0.03, 0.97, 0.08, 0.89, 0.34, 0.11, 0, 0, 0.06);
    post.block(0xffc45e, 0.03, 0.988, 0.099, 0.875, 0.29, 0.12, 0, 0, 0.06);
    post.block(0x854424, 0.038, 1, 0.171, 0.42, 0.045, 0.02, 0, 0, 0.06);
    post.block(0x854424, 0.18, 1.06, 0.175, 0.17, 0.046, 0.02, 0, 0, -0.61);
    post.block(0x854424, 0.18, 0.955, 0.175, 0.17, 0.046, 0.02, 0, 0, 0.77);
    const mesh = post.finish();
    mesh.position.set(x, 0, z);
    mesh.rotation.y = -0.28;
    scene.add(mesh);
    ao.push([x, z, 0.48, 0.32]);
  }
  const plinth = new Batch();
  rock(plinth, X(8), Z(4), 1.02, 1.1);
  const fallen = plinth.finish();
  scene.add(fallen);
  permanent.tiles(scene);
  blades.tiles(scene, { shadow: false, both: true, basic: true, receive: false });
  flowers.tiles(scene, { shadow: false, both: true });
  scene.add(ground(ao));
  walls.push({ x: X(8), z: Z(4), face: fallen });
  return (time, w, camera, target) => {
    for (const { x, z, face } of walls) {
      const t = (z - target.z) / (camera.position.z - target.z);
      const d = Math.abs(x - target.x - t * (camera.position.x - target.x));
      const behind = Math.min(1, Math.max(0, (t - 0.04) * 7));
      const center = 1 - Math.min(1, Math.max(0, (d - (x === 10 ? 2.96 : 1.25)) * 1.24));
      face.scale.y = 1 - behind * center * 0.88;
    }
    fallen.visible = w.entities.some((e) => e.x === 8 && e.y === 4 && e.kind === "WALL");
    camp.update(time);
    beacon.update(time, w.entities.find((e) => e.id === "north")?.active);
  };
}
