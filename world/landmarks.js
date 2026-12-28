import * as THREE from "three";

const tau = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

// Each rigid part is a single triangle soup, including its seams, struts and fittings.
function craft() {
  const positions = [],
    colors = [];
  const tint = new THREE.Color();

  function face(color, ...corners) {
    tint.set(color);
    for (let i = 2; i < corners.length; i++) {
      positions.push(...corners[0], ...corners[i - 1], ...corners[i]);
      for (let n = 0; n < 3; n++) colors.push(tint.r, tint.g, tint.b);
    }
  }

  function rod(a, b, radius, color, endRadius = radius, sides = 8) {
    const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, axis);
    const base = [],
      top = [];
    for (let i = 0; i < sides; i++) {
      const angle = (tau * i) / sides;
      const d = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).applyQuaternion(rotation);
      const at = (p, r) => [p[0] + r * d.x, p[1] + r * d.y, p[2] + r * d.z];
      base.push(at(a, radius));
      top.push(at(b, endRadius));
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      face(color, base[i], base[j], top[j], top[i]);
    }
    face(color, ...base.reverse());
    face(color, ...top);
  }

  function band(y, y2, radius, radius2, color, sides = 12) {
    rod([0, y, 0], [0, y2, 0], radius, color, radius2, sides);
  }

  function mesh(parent, name, bright = false) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const Material = bright ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
    const part = new THREE.Mesh(geometry, new Material({ vertexColors: true, side: THREE.DoubleSide }));
    part.castShadow = part.receiveShadow = !bright;
    part.name = name;
    parent.add(part);
    return part;
  }
  return { face, rod, band, mesh };
}

const cream = 0xffedbb,
  cord = 0xf4bf74,
  bark = 0x753c28,
  wood = 0xad5c31;
const brass = 0xcd8037,
  gilt = 0xffc568,
  iron = 0x283a40,
  teal = 0x176e71;

export function makeCamp() {
  const group = new THREE.Group();
  group.name = "Ranger camp";
  const tent = new THREE.Group();
  group.add(tent);
  tent.rotation.y = 0.34;
  tent.scale.z = 0.87;
  tent.position.set(-0.055, 0, -0.045);
  const canvas = craft();
  const { face, rod } = canvas;
  const ridge = (z) => 1.46 + 0.092 * (z / 0.82) ** 2;

  // Recessed liner, groundsheet and a dark fold inside the open doorway.
  face(0x4c2833, [-0.94, 0.045, 0.86], [0.94, 0.045, 0.86], [0.94, 0.045, -0.8], [-0.94, 0.045, -0.8]);
  face(0x322538, [-0.94, 0.04, 0.36], [0.94, 0.04, 0.36], [0, 1.48, 0.36]);
  face(0x422437, [-0.82, 0.05, 0.37], [0, 1.41, 0.37], [0.12, 0.05, 0.37]);
  rod([0, 1.47, -0.95], [0, 1.5, 0.97], 0.047, bark);
  const panels = [-0.82, -0.51, -0.18, 0.18, 0.51, 0.82];
  for (const side of [-1, 1]) {
    // The canvas sags between supports. A broad turnover at the bottom catches light.
    const surface = (z, t) => [
      side * (1.022 * t - 0.042 * Math.sin(Math.PI * t)),
      ridge(z) * (1 - t) + 0.086 * t,
      z,
    ];
    for (let i = 1; i < panels.length; i++) {
      const a = panels[i - 1],
        b = panels[i];
      for (const [u, v, color] of [
        [0, 0.07, 0xffa145],
        [0.07, 0.56, 0xf96632],
        [0.56, 0.92, 0xf0522d],
        [0.92, 1, 0xc83225],
      ]) {
        face(color, surface(a, u), surface(a, v), surface(b, v), surface(b, u));
      }
      rod(surface(a, 0.95), surface(b, 0.95), 0.012, cord);
    }
    for (const z of [-0.51, 0.51]) {
      for (const [a, b] of [
        [0, 0.56],
        [0.56, 0.92],
      ])
        rod(surface(z, a), surface(z, b), 0.011, 0xdf482c);
    }

    // Turned-back door panels with golden folds gathered at the lashings.
    const peak = [0, 1.535, 0.826],
      hem = [side * 1.03, 0.063, 0.828];
    const tie = [side * 0.684, 0.46, 0.89],
      lip = [side * 0.59, 0.067, 0.905];
    face(0xbd3227, peak, hem, tie);
    face(0xf64b2e, peak, tie, [side * 0.42, 0.69, 0.907]);
    face(0xff8c43, peak, [side * 0.42, 0.69, 0.907], [side * 0.42, 0.91, 0.93]);
    face(0xff7137, hem, lip, tie);
    face(0xc43c2c, lip, [side * 0.715, 0.085, 0.94], tie);
    rod(peak, hem, 0.037, cream);
    rod(peak, [side * 0.42, 0.69, 0.91], 0.018, cord);
    rod([side * 0.586, 0.492, 0.915], [side * 0.766, 0.465, 0.904], 0.032, cream);
    for (let i = 1; i < 12; i++) {
      const stitch = (t) => mix([0, 1.512, 0.873], [side * 1.01, 0.053, 0.873], t);
      rod(stitch(i / 12), stitch(i / 12 + 0.037), 0.01, 0xffedc6, 0.01, 5);
    }
    const foot = [side * 0.871, 0.018, 0.793],
      tip = [-side * 0.126, 1.722, 0.862];
    rod(foot, tip, 0.049, wood, 0.038);
    rod(mix(foot, tip, 0.974), tip, 0.042, bark);
    rod([side * 0.91, 0.012, -0.79], [0, 1.53, -0.79], 0.043, bark);
    for (const z of [-0.58, 0.56]) {
      const stake = [side * 1.147, 0.18, z],
        start = surface(z, 0.61);
      rod([side * 1.1, 0.008, z], stake, 0.034, wood);
      const knot = [side * 1.14, 0.152, z];
      rod(start, knot, 0.012, cream, 0.012, 5);
      rod([side * 1.134, 0.124, z], knot, 0.043, cord);
    }
  }
  for (let n = 0; n < 3; n++)
    rod([-0.088, 1.477 + 0.036 * n, 0.908], [0.088, 1.492 + 0.036 * n, 0.908], 0.022, cord);

  // Rolled spruce blanket with canvas straps and a visible coiled end.
  face(
    0x955042,
    [-0.54, 0.052, 0.841],
    [0.55, 0.052, 0.841],
    [0.53, 0.052, 0.34],
    [-0.52, 0.052, 0.34],
  );
  face(
    0xfcad62,
    [-0.54, 0.055, 0.838],
    [0.55, 0.055, 0.838],
    [0.55, 0.055, 0.793],
    [-0.54, 0.055, 0.793],
  );
  rod([-0.5, 0.166, 0.731], [0.185, 0.166, 0.731], 0.117, 0x227377, 0.122, 10);
  for (const x of [-0.386, 0.011])
    rod([x, 0.166, 0.731], [x + 0.052, 0.166, 0.731], 0.127, cream, 0.127, 10);
  rod([0.183, 0.166, 0.731], [0.19, 0.166, 0.731], 0.085, 0x80b9a1);
  rod([0.19, 0.166, 0.731], [0.196, 0.166, 0.731], 0.052, 0x215859);
  for (const [x, y] of [
    [-0.95, 0.08],
    [-0.793, 0.08],
    [-0.871, 0.211],
  ]) {
    rod([x, y, 0.646], [x, y, 0.994], 0.078, bark, 0.072);
    rod([x, y, 0.995], [x, y, 1.004], 0.056, 0xf1b16b);
    rod([x, y, 1.005], [x, y, 1.009], 0.022, 0xc7743c);
  }

  const flag = craft();
  rod([0, 1.5, -0.72], [0, 1.989, -0.72], 0.019, bark);
  rod([0, 1.967, -0.72], [0, 2.012, -0.72], 0.04, gilt, 0.021);
  flag.face(teal, [0, 0, 0], [-0.32, 0.012, 0.04], [-0.3, -0.178, 0.04], [0, -0.193, 0]);
  flag.face(
    0x135c69,
    [-0.32, 0.012, 0.04],
    [-0.548, 0.051, 0.018],
    [-0.433, -0.066, 0.025],
    [-0.3, -0.178, 0.04],
  );
  flag.face(0x135c69, [-0.3, -0.178, 0.04], [-0.433, -0.066, 0.025], [-0.545, -0.147, 0.018]);
  flag.face(
    cream,
    [-0.148, -0.027, 0.028],
    [-0.211, -0.085, 0.036],
    [-0.148, -0.15, 0.028],
    [-0.086, -0.085, 0.018],
  );
  const pennant = flag.mesh(tent, "Swallowtail");
  pennant.position.set(0, 1.94, -0.72);

  rod([0.321, 0.945, 0.854], [0.321, 0.945, 1.056], 0.022, bark);
  const frame = craft(),
    glow = craft();
  frame.band(-0.11, 0, 0.012, 0.012, brass);
  frame.band(-0.154, -0.099, 0.096, 0.045, iron);
  frame.band(-0.299, -0.266, 0.079, 0.094, iron);
  glow.band(-0.27, -0.147, 0.074, 0.074, 0xffdb69);
  const lantern = frame.mesh(tent, "Porch lantern");
  glow.mesh(lantern, "Warm glass", true);
  lantern.position.set(0.321, 0.944, 1.017);
  canvas.mesh(tent, "Stitched canvas and gear");
  return {
    group,
    update(time) {
      pennant.rotation.y = 0.14 * Math.sin(time * 2.1) + 0.056 * Math.sin(time * 3.7);
      pennant.rotation.z = 0.048 * Math.sin(time * 2.8);
      lantern.rotation.z = 0.075 * Math.sin(time * 1.8);
    },
  };
}

function halo() {
  const size = 64,
    pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
      pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - d) ** 2)], (y * size + x) * 4);
    }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.needsUpdate = true;
  texture.magFilter = THREE.LinearFilter;
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      color: 0xffac3a,
      map: texture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  glow.name = "Beacon aura";
  glow.position.set(0, 1.86, 0);
  glow.scale.setScalar(2.4);
  return glow;
}

export function makeBeacon() {
  const group = new THREE.Group();
  group.name = "North beacon";
  const shell = craft(),
    glass = craft(),
    flame = craft(),
    sparks = craft();
  const { face, rod, band } = shell;
  const polar = (a, y, r) => [Math.sin(a) * r, y, Math.cos(a) * r];
  // Staggered, tapering ashlar courses. Recessed mortar keeps the joints readable.
  const stones = [0xb4aaa0, 0xe4cda6, 0xc2b598, 0xdbbb90, 0xb1a99a, 0xefd5a7, 0xcab99d, 0xe7cba1];
  band(0.008, 0.136, 0.643, 0.63, 0x596066, 10);
  band(0.1, 1.07, 0.562, 0.39, 0x6e6660, 10);
  for (let row = 0; row < 3; row++) {
    const lo = 0.125 + row * 0.308,
      hi = lo + 0.292,
      radius = 0.62 - row * 0.061;
    for (let j = 0; j < 8; j++) {
      const a = (tau * (j + row * 0.5)) / 8 + 0.017,
        b = a + tau / 8 - 0.034;
      const l = polar(a, lo, radius),
        r = polar(b, lo, radius);
      const tl = polar(a, hi, radius - 0.052),
        tr = polar(b, hi, radius - 0.052);
      const stone = stones[(j + row * 3) % 8];
      face(stone, l, r, tr, tl);
      face(stone, tl, tr, polar(b, hi, 0.32), polar(a, hi, 0.32));
      face(0xa79885, l, tl, polar(a, hi, 0.32), polar(a, lo, 0.32));
      face(0xa79885, r, tr, polar(b, hi, 0.32), polar(b, lo, 0.32));
    }
  }
  band(1.022, 1.123, 0.466, 0.542, 0x31464a);
  band(1.12, 1.179, 0.56, 0.56, gilt);
  band(1.177, 1.304, 0.562, 0.465, teal);
  band(1.288, 1.362, 0.501, 0.501, brass);
  band(1.352, 1.402, 0.495, 0.45, gilt);
  // A projecting enamel escutcheon with a four-point wayfinding star.
  const plate = (x, y, z) => [x, y, z - 0.18 * (y - 0.612)];
  face(
    iron,
    plate(0, 0.958, 0.574),
    plate(-0.235, 0.654, 0.574),
    plate(0, 0.345, 0.574),
    plate(0.235, 0.654, 0.574),
  );
  for (let i = 0; i < 4; i++) {
    const star = (angle, size) =>
      plate(size * Math.cos(angle), 0.654 + size * 1.27 * Math.sin(angle), 0.59);
    const a = (i * Math.PI) / 2;
    face(gilt, star(a, 0), star(a - 0.785, 0.06), star(a, 0.157), star(a + 0.785, 0.06));
  }

  // Leave the broadest pane facing the player. The unlit blue glass stays
  // readable even at noon, while the lit panes emit their own amber light.
  for (let i = 0; i < 6; i++) {
    const a = ((i - 0.5) * tau) / 6 + 0.095,
      b = a + tau / 6;
    const edge = (angle, y) => polar(angle, y, 0.426);
    const l = edge(a, 1.385),
      r = edge(b, 1.385),
      tl = edge(a, 2.089),
      tr = edge(b, 2.089);
    glass.face(i % 2 ? 0x73a2af : 0xc2edeb, l, r, tr, tl);
    flame.face(0xffbc43, l, r, tr, tl);
    const pane = (u, v) => {
      const p = mix(mix(l, r, u), mix(tl, tr, u), v);
      return [p[0] * 1.014, p[1], p[2] * 1.014];
    };
    flame.face(0xfff7d3, pane(0.5, 0.08), pane(0.836, 0.42), pane(0.5, 0.918), pane(0.174, 0.42));
    face(0xd1f6ef, pane(0.11, 0.64), pane(0.115, 0.82), pane(0.34, 0.943), pane(0.39, 0.943));
    const post = (y) => polar(a, y, 0.431);
    rod(post(1.352), post(2.117), 0.033, iron);
    rod(post(1.372), post(1.482), 0.056, brass, 0.042);
    rod(post(1.99), post(2.099), 0.042, gilt, 0.054);
  }
  band(2.054, 2.128, 0.473, 0.515, brass);
  band(2.121, 2.18, 0.511, 0.633, iron);
  band(2.177, 2.223, 0.642, 0.646, gilt);
  band(2.222, 2.286, 0.647, 0.508, 0x177675);
  band(2.277, 2.685, 0.519, 0.124, 0x17515a);
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6;
    rod(polar(a, 2.277, 0.52), polar(a, 2.686, 0.125), 0.017, brass, 0.012, 5);
  }
  band(2.675, 2.728, 0.17, 0.14, gilt);
  band(2.723, 2.793, 0.112, 0.078, iron);
  band(2.785, 2.856, 0.065, 0.108, gilt, 8);
  band(2.856, 3.017, 0.108, 0.01, brass, 8);
  shell.mesh(group, "Masonry, brass and teal enamel");
  const panes = glass.mesh(group, "Beacon glass");
  panes.castShadow = false;
  const light = flame.mesh(group, "Amber lozenges", true);
  const aura = halo();
  group.add(aura);
  for (let i = 0; i < 7; i++) {
    const x = Math.cos(i * 2.4) * 0.59,
      y = 0.31 * i,
      z = Math.sin(i * 2.4) * 0.58;
    sparks.rod([x, y, z], [x, y + 0.057, z], 0.018, 0xffe493, 0.005, 4);
  }
  const motes = sparks.mesh(group, "Embers", true);
  function update(time, lit) {
    panes.visible = !lit;
    light.visible = aura.visible = motes.visible = Boolean(lit);
    if (!lit) return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.5);
    light.material.color.setRGB(1, 0.79 + 0.13 * pulse, 0.43 + 0.08 * pulse);
    aura.material.opacity = 0.68 + 0.19 * pulse;
    motes.rotation.y = time * 0.62;
    motes.position.y = 0.99 + 0.098 * Math.sin(time * 2.62);
  }
  update(0, false);
  return { group, update };
}
