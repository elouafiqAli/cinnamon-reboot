import * as T from "three";
export const TAU = Math.PI * 2,
  cellSize = 2.5;
export const X = (x) => (x - 1) * cellSize,
  Z = (y) => (y - 3) * cellSize;
export function random(seed) {
  return (lo = 0, hi = 1) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return lo + ((hi - lo) * seed) / 4294967296;
  };
}
export const R = random(1526231);
export const pick = (a) => a[Math.floor(R() * a.length)];
export const ink = 0x422c37;
export function paint(w, h, draw) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d");
  draw(c, w, h);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function sprite(tex, w, h, x, y, z) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.position.set(x, y, z);
  s.scale.set(w, h, 1);
  return s;
}
// Bake geometry into a few colored batches. No mesh per grass blade or flower.
const cache = new Map();
const prim = (id, f) => {
  if (!cache.has(id)) {
    let g = f();
    if (g.index) g = g.toNonIndexed();
    cache.set(id, g);
  }
  return cache.get(id);
};
const cyl = (n, r) => prim("c" + n + "," + r, () => new T.CylinderGeometry(r, 1, 1, n));
const stone = (d) => prim("d" + d, () => new T.DodecahedronGeometry(1, d));
const cube = () => prim("b", () => new T.BoxGeometry());
const v = new T.Vector3(),
  m = new T.Matrix4(),
  rot = new T.Quaternion(),
  euler = new T.Euler(),
  dir = new T.Vector3(),
  col = new T.Color(),
  up = new T.Vector3(0, 1, 0);
export class Batch {
  p = [];
  c = [];
  tri(a, b, d, color) {
    this.p.push(...a, ...b, ...d);
    col.set(color);
    for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b);
  }
  put(g, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    if (rx !== null) rot.setFromEuler(euler.set(rx, ry, rz, "YXZ"));
    m.makeRotationFromQuaternion(rot);
    m.scale(v.set(w, h, d));
    m.setPosition(x, y, z);
    const xyz = g.attributes.position.array;
    col.set(color);
    for (let i = 0; i < xyz.length; i += 3) {
      v.fromArray(xyz, i).applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
      this.c.push(col.r, col.g, col.b);
    }
  }
  block(c, x, y, z, w, h, d, a, b, f) {
    this.put(cube(), c, x, y, z, w, h, d, a, b, f);
  }
  blob(c, x, y, z, w, h, d = w, a = 0, b = 0, f = 0, detail = 0) {
    this.put(
      !detail && w < 0.2 ? prim("ico", () => new T.IcosahedronGeometry(1)) : stone(detail),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      a,
      b,
      f,
    );
  }
  tube(c, x, y, z, w, h, ratio = 1, n = 8, a = 0, b = 0, f = 0) {
    this.put(cyl(n, ratio), c, x, y, z, w, h, w, a, b, f);
  }
  branch(c, x, y, z, X, Y, Z, r, ratio = 0.68, n = 7) {
    const len = dir.set(X - x, Y - y, Z - z).length();
    rot.setFromUnitVectors(up, dir.normalize());
    this.put(cyl(n, ratio), c, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, r, len, r, null);
  }
  tiles(scene, opts = {}) {
    // Cull distant chunks independently, without making a mesh for every plant.
    const parts = new Map();
    for (let i = 0; i < this.p.length; i += 9) {
      const k = 100 * Math.floor(this.p[i] / 5) + Math.floor(this.p[i + 2] / 5);
      if (!parts.has(k)) parts.set(k, new Batch());
      const b = parts.get(k);
      for (let j = i; j < i + 9; j++) {
        b.c.push(this.c[j]);
        b.p.push(this.p[j]);
      }
    }
    this.p = [];
    this.c = [];
    for (const part of parts.values()) scene.add(part.finish(opts));
  }
  finish({ shadow = true, both = false, receive = true, basic = false } = {}) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    if (!basic) g.computeVertexNormals();
    g.computeBoundingSphere();
    const Mat = basic ? T.MeshBasicMaterial : T.MeshLambertMaterial;
    const mesh = new T.Mesh(
      g,
      new Mat({ vertexColors: true, side: both ? T.DoubleSide : T.FrontSide }),
    );
    mesh.castShadow = shadow;
    mesh.receiveShadow = receive;
    this.p = [];
    this.c = [];
    return mesh;
  }
}
export function oval(c, x, y, w, h, color, a = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, a, 0, TAU);
  c.fill();
}
export function gradient(c, x, y, w, h, col, opaque = 0) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, opaque, 0, 0, 1);
  g.addColorStop(0, col);
  g.addColorStop(1, col.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
export function shadow(radius, depth, alpha = 0.42) {
  const map = paint(128, 128, (c) => gradient(c, 64, 64, 64, 64, "#27162ddd", 0.37));
  const s = new T.Mesh(
    new T.PlaneGeometry(radius * 2, depth * 2),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: alpha }),
  );
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.019;
  return s;
}
