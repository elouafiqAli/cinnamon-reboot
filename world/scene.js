import * as T from "three";
import { makeProps } from "./props.js";
import { valley } from "./valley.js";
import { makeSky } from "./sky.js";
import { shadow } from "./art.js";
import { createGuide } from "./guide.js";
import { createHero } from "./hero.js";

export function createScene(canvas, initial) {
  const render = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
    alpha: false,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(39, 1, 0.085, 105);
  scene.fog = new T.Fog(0xb8e7de, 10, 29);
  const hemi = new T.HemisphereLight(0xfff9e7, 0xecd5ff, 2.02);
  const sun = new T.DirectionalLight(0xfff3d7, 2.22);
  sun.position.set(-4, 21, 6);
  sun.target.position.set(10, 0, -1);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, bottom: -16, top: 16, near: 0.5, far: 56 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00032;
  sun.shadow.normalBias = 0.023;
  sun.shadow.radius = 3;
  render.shadowMap.enabled = true;
  render.shadowMap.type = T.PCFSoftShadowMap;
  render.shadowMap.autoUpdate = false;
  render.shadowMap.needsUpdate = true;
  scene.add(sun, sun.target, hemi);
  const sky = makeSky(scene);
  const terrain = valley(scene, initial);
  const props = makeProps(scene);
  const hero = createHero();
  hero.group.scale.setScalar(1.09);
  const shade = shadow(0.74, 0.48, 0.63);
  shade.renderOrder = 2;
  // Like a cut-paper actor on a stage, Pip reads clearly even under foliage.
  hero.group.children[0].renderOrder = 10;
  hero.group.children[0].material.depthTest = false;
  const guide = createGuide();
  scene.add(hero.group, shade, guide.group);
  const target = new T.Vector3(),
    ray = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  let height = 0,
    width = 0;
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    camera.aspect = width / height;
    camera.fov = 39 + Math.max(0, 1.22 - camera.aspect) * 14;
    camera.updateProjectionMatrix();
    render.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.8, Math.sqrt(2950000 / (width * height))),
    );
    render.setSize(width, height, false);
  }
  resize();
  let fx = 0,
    fz = 0,
    fog = 0,
    far = 0,
    gx = 0,
    gz = 0;
  const options = { zoom: 0, yaw: 0 };
  function tileAt(x, y) {
    const pos = new T.Vector3();
    ray.setFromCamera({ x: (x / width) * 2 - 1, y: 1 - (y / height) * 2 }, camera);
    if (ray.intersectObject(guide.group).length) return { person: "guide" };
    if (ray.intersectObject(hero.group).length) return { person: "hero" };
    const tile = props.pick(ray);
    if (tile) return tile;
    if (ray.ray.intersectPlane(floor, pos))
      return { x: Math.round(pos.x / 2.5) + 1, y: Math.round(pos.z / 2.5) + 3 };
  }
  function draw(
    {
      time,
      dt,
      x,
      z,
      air = 0,
      walking = false,
      face = 1,
      action = "idle",
      progress = 0,
      snap = false,
      found = new Set(),
      watch = false,
    },
    world,
  ) {
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) resize();
    const a = snap ? 1 : 1 - Math.exp(-dt * 9);
    fx += (x - fx) * a;
    fz += (z - fz) * a;
    fog += ((world.weather === "FOG" ? 1 : 0) - fog) * (snap ? 1 : Math.min(dt * 2, 1));
    far += (options.zoom - far) * (snap ? 1 : 1 - Math.exp(-dt * 6));
    // Swing behind Pip on the approach so the keyhole and both posts stay in view.
    const gateView = Math.exp(-((fx - 7.75) ** 2 / 9 + (fz * fz) / 14));
    const phi = 0.105 + options.yaw - 0.68 * gateView,
      depth = 7.45 + far * 3.2 + 0.73 * gateView;
    const lookAhead = camera.aspect < 1 ? 1.04 : 0.26;
    camera.position.set(fx + Math.sin(phi) * depth, 2.63 + far * 6.3, fz + Math.cos(phi) * depth);
    target.set(fx + lookAhead * gateView, 1.22 + far * 0.18 - (watch ? 0.34 : 0) + air * 0.19, fz);
    camera.lookAt(target);
    scene.fog.near = 9.5 - fog * 2 + far * 6;
    scene.fog.far = 27 - fog * 10 + far * 6;
    sky(camera);
    hero.group.position.set(x, air + 0.022, z);
    hero.update({ time, dt, walking, face, action, progress });
    const follow = snap ? 1 : 1 - Math.exp(-dt * 5.5);
    const narrow = Math.max(0, Math.min(1, (0.86 - camera.aspect) * 2.6));
    const offset = 1.36 - 0.26 * narrow;
    gx += (x - offset * face + gateView * 0.72 * narrow - gx) * follow;
    gz += (z - 0.22 - gz) * follow;
    guide.group.position.set(
      gx,
      1 +
        narrow * (0.25 + 0.48 * gateView) +
        0.11 * Math.sin(time * 4) +
        0.17 * air +
        0.33 * Math.max(0, 1 - Math.abs(gx - x)),
      gz,
    );
    guide.update({ time, dt, face });
    shade.position.set(x, 0.022, z);
    shade.scale.setScalar(1 - air * 0.3);
    terrain(time, world, camera, target);
    props.update(time, dt, world, found, watch, snap);
    render.render(scene, camera);
  }
  return { draw, props, options, tileAt };
}
