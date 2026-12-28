import * as T from "three";
import { Batch, X, Z, shadow, TAU, random, paint, sprite, gradient, oval } from "./art.js";

function star() {
  const path = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (TAU * i) / 10,
      l = i % 2 ? 0.137 : 0.25;
    path[i ? "lineTo" : "moveTo"](Math.cos(a) * l, Math.sin(a) * l);
  }
  path.closePath();
  const body = new T.Mesh(
    new T.ExtrudeGeometry(path, {
      depth: 0.044,
      bevelSegments: 2,
      bevelSize: 0.03,
      bevelThickness: 0.031,
    }),
    [new T.MeshBasicMaterial({ color: 0xffee5a }), new T.MeshLambertMaterial({ color: 0xff9617 })],
  );
  return body;
}
function brassKey() {
  const b = new Batch();
  const colors = [0xa8511c, 0xffb016, 0xffed75];
  for (let d = 0; d < 3; d++) {
    const z = d * 0.036,
      w = 0.081 - d * 0.017,
      c = colors[d];
    b.block(c, 0, -0.082, z, w * 2, 0.59, 0.058);
    for (let j = 0; j < 2; j++) b.block(c, 0.075, -0.32 + j * 0.159, z, 0.185 + w, w * 1.45, 0.061);
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4,
        h = a + Math.PI / 4;
      b.branch(
        c,
        Math.sin(a) * 0.161,
        0.269 + Math.cos(a) * 0.161,
        z,
        Math.sin(h) * 0.161,
        0.269 + Math.cos(h) * 0.161,
        z,
        w,
        1,
        7,
      );
    }
  }
  const key = b.finish({ basic: true, shadow: false });
  key.rotation.z = -0.63;
  return key;
}
function wick() {
  const b = new Batch();
  b.tube(0xe49537, 0, 0, 0, 0.17, 0.4, 0.89);
  for (let i = 0; i < 7; i++)
    b.tube(i % 2 ? 0xffd36c : 0xffe193, 0, 0.049 * i - 0.15, 0, 0.195, 0.048, 0.98, 14);
  for (const h of [-0.211, 0.211]) {
    b.tube(0x924120, 0, h, 0, 0.23, 0.075, 1, 12);
    b.tube(0xd76732, 0, h + 0.017, 0, 0.237, 0.041, 1, 12);
  }
  b.branch(0x4c2f2d, 0, 0.18, 0, -0.054, 0.38, 0, 0.035);
  b.blob(0xff7133, -0.052, 0.46, 0, 0.079, 0.128, 0.07, 0, 0, -0.22);
  b.blob(0xffed5b, -0.052, 0.445, 0.043, 0.06, 0.085, 0.056);
  b.branch(0xbc7928, 0.22, 0.22, 0, 0.24, -0.08, 0.06, 0.041);
  const obj = b.finish({ shadow: false });
  obj.rotation.z = 0.21;
  return obj;
}
function parcel() {
  const b = new Batch();
  b.block(0x8f3b31, 0, -0.02, 0, 0.68, 0.5, 0.44);
  b.block(0xffedd6, 0, 0, 0, 0.65, 0.41, 0.45);
  b.block(0xe64927, 0, 0.24, 0, 0.7, 0.098, 0.49);
  b.block(0x864733, 0, 0.34, 0, 0.37, 0.154, 0.14);
  b.block(0xefbd65, 0, 0.34, 0, 0.212, 0.073, 0.147);
  for (const d of [0, 0.5 * Math.PI]) b.block(0xf54037, 0, 0, 0.232, 0.089, 0.282, 0.024, 0, 0, d);
  return b.finish({ shadow: false });
}
function gate() {
  const b = new Batch(),
    leaf = new Batch(),
    lock = new Batch();
  for (const z of [-1.1, 1.1]) {
    b.block(0x633836, 0, 1.22, z, 0.33, 2.44, 0.33);
    b.block(0xa55731, -0.03, 1.22, z, 0.34, 2.46, 0.28);
    for (let y of [0.19, 1.94, 2.44]) b.block(0x34414c, 0, y, z, 0.43, 0.145, 0.41);
    b.tube(0xf2a732, 0, 2.62, z, 0.34, 0.29, 0.22, 4, 0, Math.PI / 4);
  }
  b.block(0xac542a, 0, 2.23, 0, 0.32, 0.24, 2.95);
  b.block(0xf9b651, 0, 2.34, 0, 0.37, 0.054, 3.06);
  for (let i = 0; i < 7; i++) {
    let z = (i - 3) * 0.26;
    leaf.block(i % 2 ? 0xb46932 : 0x984221, 0, 0.83, z, 0.136, 1.65, 0.235);
    leaf.tube(0xd98c42, 0, 1.75, z, 0.17, 0.22, 0.02, 4, 0, 0.76);
  }
  for (let y of [0.42, 1.26]) leaf.block(0x394245, 0, y, 0, 0.2, 0.12, 1.85);
  for (let x of [-0.16, 0.16]) {
    lock.block(0x412632, x, 0.98, 0, 0.17, 0.61, 0.71);
    lock.block(0xffb729, x * 1.55, 1.01, 0, 0.08, 0.5, 0.6);
    lock.blob(0x402e29, x * 1.96, 1.046, 0, 0.047, 0.097, 0.097);
    lock.block(0x402e29, x * 1.95, 0.951, 0, 0.038, 0.165, 0.071);
  }
  const panels = leaf.finish({ shadow: false });
  panels.add(lock.finish({ shadow: false }));
  const main = b.finish();
  main.add(panels);
  main.position.set(X(5), 0, Z(3));
  main.rotation.y = 0.17;
  return { main, panels };
}
const glowMap = () => paint(96, 96, (c) => gradient(c, 48, 48, 48, 48, "#ffea70eb", 0.015));
const shineMap = () =>
  paint(64, 64, (c) => {
    c.fillStyle = "#fff9c3";
    c.beginPath();
    c.moveTo(32, 0);
    for (const [x, y] of [
      [64, 32],
      [32, 64],
      [0, 32],
      [32, 0],
    ])
      c.quadraticCurveTo(32, 32, x, y);
    c.fill();
  });
export const stars = [
  [0, 2],
  [0, 5],
  [3, 0],
  [4, 3],
  [6, 5],
  [7, 1],
  [8, 6],
  [10, 3],
];
export function makeProps(scene) {
  const R = random(794982),
    g = glowMap(),
    spark = shineMap();
  const doors = gate();
  scene.add(doors.main);
  const trinkets = [];
  const coin = star();
  for (const [id, mesh] of [
    ["brass", brassKey()],
    ["wick", wick()],
    ["medicine", parcel()],
    ...stars.map((_, i) => [i, coin.clone()]),
  ]) {
    const group = new T.Group(),
      light = sprite(g, 1.22, 1.22, 0, 0, 0),
      shine = sprite(spark, 0.2, 0.2, -0.2, 0.18, 0.15);
    light.material.blending = T.AdditiveBlending;
    light.material.opacity = 0.56;
    group.add(light, mesh, shine);
    const proj = shadow(0.37, 0.23, 0.37);
    trinkets.push({ id, mesh, group, proj, shine });
    scene.add(group, proj);
  }
  const mouse = new T.Mesh(
    new T.RingGeometry(0.435, 0.48, 36),
    new T.MeshBasicMaterial({ color: 0xffffdf, transparent: true, opacity: 0.94, depthWrite: false }),
  );
  mouse.rotation.x = -Math.PI * 0.5;
  mouse.visible = false;
  scene.add(mouse);
  const particles = [];
  const cloud = paint(64, 64, (c) => gradient(c, 32, 32, 31, 31, "#fff3cae8", 0.49));
  function burst(pos, n = 7, shiny = true) {
    for (let i = 0; i < n; i++) {
      const s = sprite(
        shiny ? spark : cloud,
        0.22,
        0.22,
        pos.x + R(-0.14, 0.14),
        shiny ? 0.76 : 0.12,
        pos.z + 0.14,
      );
      const a = R(0, TAU),
        v = R(0.6, 2.3);
      s.material.color.setHex(shiny ? (i % 3 ? 0xffee43 : 0xffffff) : 0xf7e6c2);
      particles.push({
        s,
        dx: Math.cos(a) * v,
        dy: shiny ? R(0.9, 3.4) : 0.43,
        dz: Math.sin(a) * v,
        t: 0,
        len: shiny ? 0.69 : 0.33,
      });
      s.renderOrder = 11;
      scene.add(s);
    }
  }
  // Fluttering pairs of folded paper wings.
  const wing = paint(96, 132, (c) => {
    for (const [x, y, w, h, a] of [
      [43, 48, 32, 51, 0.71],
      [34, 94, 26, 30, -0.41],
    ]) {
      oval(c, x, y, w, h, "#43324a", a);
      oval(c, x - 2, y + 2, w * 0.79, h * 0.77, "#fff", a);
      oval(c, x + w * 0.5, y - h * 0.45, 4, 5, "#49364d");
    }
  });
  const butterflies = Array.from({ length: 17 }, (_, i) => {
    const group = new T.Group();
    const mat = new T.MeshBasicMaterial({
      color: [0xffb206, 0x61f9f8, 0xff695c][i % 3],
      map: wing,
      side: T.DoubleSide,
      alphaTest: 0.44,
    });
    for (let k of [-1, 1]) {
      const w = new T.Mesh(new T.PlaneGeometry(0.176, 0.236).translate(0.088, 0, 0), mat);
      w.scale.x = k;
      group.add(w);
    }
    scene.add(group);
    return {
      group,
      x: i === 0 ? -1.85 : i === 1 ? 2.11 : R(-3, 23),
      z: i === 0 ? 0.34 : i === 1 ? -1.29 : R(-8, 7),
      phase: R(0, TAU),
    };
  });
  const seeds = Array.from({ length: 133 }, () => [R(-6, 26), R(0.26, 4.1), R(-9, 8), R(0, 5)]);
  const pts = new T.BufferGeometry(),
    arr = new Float32Array(seeds.length * 3);
  pts.setAttribute("position", new T.BufferAttribute(arr, 3));
  const flecks = new T.Points(
    pts,
    new T.PointsMaterial({
      map: spark,
      size: 0.083,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
      color: 0xfff6bb,
    }),
  );
  flecks.frustumCulled = false;
  scene.add(flecks);
  const hover = (x, y) => {
    mouse.visible = Number.isInteger(x);
    if (mouse.visible) mouse.position.set(X(x), 0.028, Z(y));
  };
  function update(time, dt, w, found, isWatch, snap, door) {
    const opened = w.entities.find((e) => e.kind === "GATE")?.active;
    doors.panels.position.y +=
      ((opened ? -2.2 : 0) - doors.panels.position.y) * (snap ? 1 : 1 - Math.exp(-dt * 6));
    if (door !== undefined) doors.panels.position.y = door;
    for (const { id, mesh, group, proj, shine } of trinkets) {
      const bonus = typeof id === "number";
      const obj = bonus
        ? !found.has(id) && !isWatch && { x: stars[id][0], y: stars[id][1] }
        : w.entities.find((e) => e.id === id);
      proj.visible = group.visible = Boolean(obj);
      group.userData.tile = obj;
      if (!obj) continue;
      const t = time * 2.45 + obj.x * 0.55;
      group.position.set(
        X(obj.x) + (bonus ? (id === 0 ? -0.39 : 0) : 0.8),
        0.78 + 0.098 * Math.sin(t),
        Z(obj.y),
      );
      proj.position.set(group.position.x, 0.018, Z(obj.y));
      mesh.rotation.y = 0.55 * Math.cos(t * 0.81);
      shine.position.set(0.32 * Math.sin(t * 0.8), 0.38 * Math.cos(t * 0.8), 0.14);
      shine.scale.setScalar(0.23 * (0.5 + 0.5 * Math.sin(t * 2)));
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.t += dt;
      if (p.t > p.len || snap) {
        scene.remove(p.s);
        p.s.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      p.dy -= dt * 5;
      p.s.position.x += p.dx * dt;
      p.s.position.y += p.dy * dt;
      p.s.position.z += p.dz * dt;
      p.s.scale.setScalar(0.31 * (1 - p.t / p.len));
      p.s.material.opacity = 1 - p.t / p.len;
    }
    for (const { group, x, z, phase } of butterflies) {
      const a = phase + time;
      group.position.set(
        x + 0.66 * Math.sin(a),
        1 + 0.42 * Math.cos(a * 0.89) + 0.112 * Math.sin(4 * a),
        z + 0.44 * Math.cos(0.9 * a),
      );
      group.rotation.set(-0.55 + 0.24 * Math.sin(a), 0.73 * Math.sin(a * 2), 0.41 * Math.cos(a * 2));
      group.children.forEach(
        (o, i) => (o.rotation.y = (i ? 1 : -1) * (0.68 + 0.69 * Math.sin(a * 18))),
      );
    }
    seeds.forEach(([x, y, z, k], i) =>
      arr.set(
        [
          x + 0.77 * Math.sin(time * 0.53 + k),
          y + 0.56 * Math.cos(time * 0.86 + k),
          z + 0.44 * Math.cos(k + time * 0.62),
        ],
        3 * i,
      ),
    );
    pts.attributes.position.needsUpdate = true;
  }
  function pick(ray) {
    // Test the glow as well as the mesh, so the small objects have generous touch targets.
    let best = Infinity,
      selected;
    for (const { group } of trinkets) {
      if (!group.visible) continue;
      const hit = ray.intersectObject(group)[0];
      if (hit && hit.distance < best) {
        best = hit.distance;
        selected = group.userData.tile;
      }
    }
    if (selected) return selected;
    if (ray.intersectObject(doors.main).length) return { x: 5, y: 3 };
  }
  const targetRing = new T.Mesh(
    new T.RingGeometry(0.72, 0.78, 48),
    new T.MeshBasicMaterial({ color: 0xffe047, transparent: true, opacity: 0.95, depthWrite: false }),
  );
  targetRing.rotation.x = -Math.PI / 2;
  const edge = new T.Mesh(
    new T.RingGeometry(0.79, 0.82, 48),
    new T.MeshBasicMaterial({ color: 0x4c2e36, transparent: true, opacity: 0.79, depthWrite: false }),
  );
  targetRing.add(edge);
  scene.add(targetRing);
  function marker(tile, time, mood) {
    targetRing.visible = !!tile;
    if (!tile) return;
    targetRing.position.set(X(tile[0]), 0.04, Z(tile[1]));
    targetRing.scale.setScalar(1 + 0.08 * Math.sin(time * 5));
    targetRing.material.color.setHex(mood === "miss" ? 0xff4f4c : mood === "win" ? 0x53f7c0 : 0xffda29);
  }
  return { hover, update, burst, pick, marker };
}
