import * as T from "three";
import { random, paint, oval, gradient } from "./art.js";

// Cut layers in the distance, with different parallax at the horizon.
export function makeSky(scene) {
  const r = random(5987);
  const paper = paint(4096, 1152, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, 580);
    grad.addColorStop(0, "#33b7ee");
    grad.addColorStop(0.42, "#91e2fb");
    grad.addColorStop(0.86, "#fff9d2");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    gradient(g, 2200, 190, 500, 420, "#fffbd380");
    function poly(pts, c) {
      g.beginPath();
      pts.forEach((p) => g.lineTo(...p));
      g.closePath();
      g.fillStyle = c;
      g.fill();
    }
    function cloud(x, y, s) {
      const parts = [
        [-121, 9, 38, 13],
        [-82, 0, 41, 27],
        [-37, -23, 54, 49],
        [24, -31, 50, 64],
        [71, -8, 60, 42],
        [133, 5, 50, 21],
        [202, 14, 28, 6],
      ];
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      for (let [dx, dy, rx, ry] of parts) oval(g, dx, dy, rx, ry, "#ddf4f5");
      for (let [dx, dy, rx, ry] of parts) oval(g, dx, dy - 10, rx, ry * 0.94, "#fffef1");
      oval(g, 10, 22, 186, 7, "#dcf4f9");
      oval(g, 205, 37, 65, 5, "#f7fff6");
      g.restore();
    }
    for (let i = 0; i < 18; i++) cloud(i * 258 + r(-100, 100), r(98, 254), r(0.48, 1.1));
    for (let i = 0; i < 34; i++) oval(g, r(0, w), r(60, 230), r(20, 89), r(1, 3), "#ffffff95", -0.045);
    for (let i = 0; i < 20; i++) {
      const x = i * 248 + r(-84, 62),
        y = r(89, 232),
        s = r(0.76, 1.35);
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      poly(
        [
          [-300, 366],
          [-170, 193],
          [-131, 147],
          [-116, 143],
          [-11, 6],
          [3, 0],
          [19, 15],
          [82, 102],
          [98, 114],
          [188, 223],
          [275, 360],
        ],
        "#7cbde0",
      );
      poly(
        [
          [3, 0],
          [-14, 69],
          [-47, 99],
          [-65, 170],
          [-39, 178],
          [-151, 285],
          [-300, 366],
          [-143, 157],
          [-110, 132],
          [-11, 6],
        ],
        "#98d8eb",
      );
      poly(
        [
          [3, 0],
          [-11, 6],
          [-91, 107],
          [-51, 89],
          [-49, 104],
          [-18, 67],
          [0, 83],
          [15, 53],
          [41, 78],
          [43, 67],
          [82, 104],
          [19, 15],
        ],
        "#fffbec",
      );
      poly(
        [
          [3, 0],
          [19, 15],
          [82, 104],
          [43, 67],
          [41, 78],
          [15, 53],
          [0, 83],
          [-18, 67],
          [-5, 52],
        ],
        "#d7eff4",
      );
      poly(
        [
          [15, 75],
          [44, 107],
          [23, 99],
        ],
        "#d4f3ff",
      );
      g.restore();
    }
    for (let i = 0; i < 14; i++) cloud(i * 340, 318 + r(-45, 50), r(0.42, 1.15));
    for (let i = 0; i < 3; i++) {
      const points = [[0, h]];
      for (let x = 0; x < w + 9; x += 8) {
        const y =
          295 +
          i * 82 +
          50 * Math.sin(x * 0.008 + i * 12) +
          32 * Math.sin(x * 0.0154 - i * 8) +
          r(-8, 6);
        points.push([x, y]);
        if (i === 1) points.push([x + 3, y - r(6, 20)]);
      }
      points.push([w, h]);
      poly(points, ["#73b5c9", "#559da9", "#518b8d"][i]);
    }
  });
  scene.background = paper;
  return (camera) => {
    paper.repeat.x = Math.min(0.99, (camera.aspect * 1152) / 4096);
    paper.offset.x = 0.34 + camera.position.x * 0.0035 - paper.repeat.x * 0.35;
  };
}
