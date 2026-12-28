import { griswold, simulate, route } from "../src/world.ts";
import { initial, goals, interaction } from "./quest.js";
import { effects } from "./effects.js";
import { createScene } from "./scene.js";
import { X, Z } from "./art.js";
import { stars } from "./props.js";
import { portrait } from "./hero.js";
import { guidePortrait } from "./guide.js";

const $ = (id) => document.getElementById(id);
const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const button = (cmd, text, gold = false) =>
  '<button data-cmd="' + cmd + '" class="' + (gold ? "gold" : "") + '">' + text + "</button>";
const itemName = { wick: "Lantern wick", brass: "Brass key", medicine: "Medicine" };
const symbol = { brass: "key", pass: "gate", north: "beacon", wick: "wick", medicine: "medicine" };
const moves = {
  w: "NORTH",
  s: "SOUTH",
  a: "WEST",
  d: "EAST",
  arrowup: "NORTH",
  arrowdown: "SOUTH",
  arrowleft: "WEST",
  arrowright: "EAST",
};
const same = (p, q) => p.x === q.x && p.y === q.y;
const starAt = (p) => stars.findIndex(([x, y]) => p.x === x && p.y === y);
const sound = effects(),
  panel = $("panel"),
  canvas = $("world"),
  tape = __EXPEDITION__;
const fresh = () => ({ w: initial(), steps: 0, hearts: 3, found: new Set(), face: 1, regen: 0 });
let free = fresh(),
  game = free,
  worldTime = 0,
  snap = true,
  muted = false;
let paused = false,
  turn = -1,
  rate = 1,
  ended = false,
  toastTime = 0;
let destination = null,
  queue = [],
  jump = 0,
  pose,
  held = new Set(),
  lastTime;
const watching = () => turn >= 0;
const goal = () => goals(game.w).find((g) => !g.done);
const pending = () => queue.length || jump;
const level = () =>
  1 + Math.floor((goals(game.w).filter((g) => g.done).length * 2 + game.found.size) / 4);
let env;
try {
  env = createScene(canvas, griswold());
} catch (error) {
  $("loading").lastElementChild.textContent =
    "This trail needs WebGL 2. Enable hardware acceleration or open it in a recent browser.";
  throw error;
}
$("avatar").append(portrait());

function feedback(text) {
  $("toast").replaceChildren(
    ...Array.from(text, (ch) => {
      const letter = document.createElement("span");
      letter.textContent = ch === " " ? "\u00a0" : ch;
      return letter;
    }),
  );
  $("toast").hidden = false;
  toastTime = 1.35;
}
function hud() {
  const replay = watching(),
    here = interaction(game.w),
    objective = goal();
  $("level").textContent = "Lv. " + level();
  $("hearts").innerHTML = Array.from(
    { length: 3 },
    (_, i) => '<span class="' + (i >= game.hearts ? "empty" : "") + '">' + icon("heart") + "</span>",
  ).join("");
  $("steps").textContent = game.steps;
  $("stars").textContent = game.found.size;
  $("bagCount").textContent = game.w.actor.inventory.length;
  $("bagCount").hidden = !game.w.actor.inventory.length;
  $("interact").hidden = !!(replay || pending() || !here);
  if (here) $("interact").innerHTML = "<kbd>E</kbd>" + icon(here.icon) + here.name;
  $("questType").textContent = objective
    ? "Trail quest"
    : game.found.size === stars.length
      ? "Trail complete"
      : "Bonus quest";
  $("goal").textContent =
    objective?.name ?? (game.found.size === stars.length ? "Pass mastered!" : "Find all eight stars");
  $("film").hidden = !replay;
  document.body.classList.toggle("filming", replay);
  if (replay) {
    $("toggle").innerHTML = icon(paused ? "play" : "pause");
    $("chapter").textContent = turn + 1 + " / " + tape.length + " · " + tape[turn].title;
    $("speed").textContent = rate + "×";
    $("player").firstElementChild.disabled = !turn;
    $("player").children[2].disabled = turn === tape.length - 1;
  }
}
function stand() {
  const { x, y } = game.w.actor;
  pose = { x: X(x), z: Z(y), walking: false, action: "idle", progress: 0, air: 0 };
}
function clearMotion() {
  held.clear();
  queue = [];
  jump = 0;
  destination = null;
  stand();
  snap = true;
  env.props.hover();
  toastTime = 0;
  $("toast").hidden = true;
}
function collect() {
  const s = starAt(game.w.actor);
  if (s < 0 || watching() || game.found.has(s)) return;
  game.found.add(s);
  sound.play("star");
  env.props.burst(pose, 17);
  feedback(game.found.size === stars.length ? "All stars!" : "Star +1");
}

// Each clip has an explicit arrival or impact time. Rendering never changes the grid.
function clip(duration, animate, finish) {
  queue.push({ duration, animate, finish, elapsed: 0 });
}
function travel(event) {
  const { outcome, message, x, y } = event;
  const moved = outcome === "MOVED",
    bump = outcome === "COLLISION";
  if (outcome === "ARRIVED") return;
  let start,
    hit = false,
    dust = false;
  const duration = moved ? 0.316 : bump ? 0.38 : outcome === "UPDATED" ? 0.32 : 0.65;
  clip(
    duration,
    (u) => {
      if (!start) {
        start = { ...pose };
        if (moved || bump) {
          if (message.startsWith("WEST")) game.face = -1;
          if (message.startsWith("EAST")) game.face = 1;
        }
        if (moved && !jump) sound.play("step");
      }
      const arch = Math.sin(u * Math.PI);
      if (moved) {
        Object.assign(pose, {
          x: start.x + (X(x) - start.x) * u,
          z: start.z + (Z(y) - start.z) * u,
          walking: true,
          action: "walk",
          progress: u,
        });
        if (u > 0.16 && !dust && !jump) {
          env.props.burst(start, 4, false);
          dust = true;
        }
      } else if (bump) {
        const d = arch * 0.38;
        pose.x = start.x + d * (+message.startsWith("EAST") - message.startsWith("WEST"));
        pose.z = start.z + d * (+message.startsWith("SOUTH") - message.startsWith("NORTH"));
        Object.assign(pose, { action: "bump", progress: u, air: 0.11 * arch });
      } else {
        const action = outcome === "PICKED_UP" ? "pickup" : outcome === "UPDATED" ? "idle" : "cheer";
        Object.assign(pose, { action, progress: u, air: action === "cheer" ? 0.23 * arch : 0 });
      }
      if (hit || u < 0.36 || moved) return;
      hit = true;
      if (bump) {
        game.hearts = Math.max(0, game.hearts - 1);
        game.regen = game.hearts ? 2.8 : 1.6;
        held.clear();
        sound.play("bump");
        env.props.burst(pose, 10, false);
        feedback(message.includes("pass") ? "Locked!" : "Bonk!");
        hud();
      } else if (outcome !== "UPDATED") {
        sound.play({ LIT: "light", UNLOCKED: "gate", DROPPED: "done" }[outcome] ?? "pickup");
        env.props.burst(pose, 18);
        const name = Object.keys(itemName).find((id) => message.includes(id));
        feedback(
          {
            LIT: "Beacon lit!",
            UNLOCKED: "Pass open!",
            DROPPED: "Delivered!",
            CREATED: "New discovery!",
          }[outcome] ??
            (itemName[name] || "Got it!"),
        );
      }
    },
    () => {
      if (moved) game.steps++;
      pose = { x: X(x), z: Z(y), walking: false, action: "idle", progress: 0, air: 0 };
    },
  );
}
function apply(actions, next) {
  const result = simulate(game.w, game.w.revision, actions);
  for (const event of result.events) travel(event);
  clip(0, null, () => {
    game.w = result.world;
    stand();
    collect();
    hud();
    next?.();
  });
}
function nextStep() {
  if (watching() || queue.length || panel.open) return;
  const manual = Array.from(held).at(-1);
  let direction = manual;
  if (destination) {
    const target = destination;
    destination = null;
    let path;
    try {
      path = route(game.w, target);
    } catch {
      feedback("No path!");
      return;
    }
    if (!path.length) return;
    direction = path[0];
    if (path.length > 1) destination = target;
  }
  if (!direction) return;
  $("interact").hidden = true;
  apply([{ verb: "MOVE", direction }]);
}
function walk(point) {
  if (!point || watching()) return;
  if (point.person === "guide") return ask();
  if (point.person === "hero") return interaction(game.w) ? act() : summary();
  if (same(point, game.w.actor) && interaction(game.w)) return act();
  const { x, y } = point;
  if (x < 0 || y < 0 || x >= game.w.width || y >= game.w.height) return;
  held.clear();
  const gate = game.w.entities.find((e) => e.id === "pass");
  destination = same(gate, point) && !gate.active ? { x: 4, y: 3 } : { x, y };
  nextStep();
}
function press(dir) {
  if (watching() || panel.open) return;
  held.add(dir);
  destination = null;
  nextStep();
}
function hop() {
  if (watching() || jump || panel.open || (queue.length && pose.action !== "walk")) return;
  jump = 0.58;
  $("interact").hidden = true;
  sound.play("jump");
  env.props.burst(pose, 5, false);
}
function act() {
  if (pending() || watching()) return;
  const option = interaction(game.w);
  if (!option?.action) {
    ask(option?.hint);
    return;
  }
  held.clear();
  destination = null;
  $("interact").hidden = true;
  apply([option.action], () => {
    if (option.action.verb === "DROP") summary(true);
  });
}

// Replay from the prior accepted state, including inquiry turns with no world changes.
const frames = [];
let seed = { ...fresh(), w: griswold() };
for (const entry of tape) {
  frames.push(seed);
  if (!entry.actions.length) continue;
  const result = simulate(seed.w, seed.w.revision, entry.actions);
  seed = {
    ...seed,
    w: result.world,
    steps: seed.steps + result.events.filter((e) => e.outcome === "MOVED").length,
  };
}
function speak(name, text) {
  $("who").textContent = name;
  $("speech").textContent = text;
  $("speech").scrollTop = 0;
}
function runTurn(index, seek = true) {
  if (index < 0 || index >= tape.length) return;
  if (seek) {
    game = { ...frames[index] };
    clearMotion();
  }
  turn = index;
  paused = false;
  ended = false;
  const t = tape[index];
  speak("Player", t.question);
  clip(0.96 + t.question.length * 0.021, null, () => {
    const report = () => {
      speak("Nooa", t.answer);
      clip(1.3 + t.answer.length * 0.025, null, () => {
        if (index < tape.length - 1) runTurn(index + 1, false);
        else {
          paused = true;
          ended = true;
          hud();
          feedback("Run complete!");
        }
      });
    };
    if (t.actions.length) apply(t.actions, report);
    else report();
  });
  hud();
}
function exit() {
  game = free;
  turn = -1;
  paused = false;
  ended = false;
  clearMotion();
  hud();
}
function advance(dt) {
  worldTime += dt;
  if (toastTime > 0 && (toastTime -= dt) <= 0) $("toast").hidden = true;
  if (game.hearts < 3 && (game.regen -= dt) <= 0) {
    game.hearts++;
    game.regen = 1.6;
    hud();
  }
  if (jump > 0) {
    jump = Math.max(0, jump - dt);
    if (!jump) {
      env.props.burst(pose, 10, false);
      sound.play("step");
      const trigger = interaction(game.w);
      if (!pending() && trigger?.action?.verb === "PICKUP") act();
      else hud();
    }
  }
  let left = dt;
  while (queue.length) {
    const c = queue[0];
    const take = Math.min(left, c.duration - c.elapsed);
    left -= take;
    c.elapsed += take;
    c.animate?.(c.elapsed / c.duration);
    if (c.elapsed < c.duration) break;
    queue.shift();
    c.finish?.();
    if (!queue.length) nextStep();
    if (left <= 0 && queue[0]?.duration) break;
  }
}
function tick(ms) {
  requestAnimationFrame(tick);
  let dt = Math.max(0, Math.min(0.1, (ms - (lastTime ?? ms)) / 1000));
  lastTime = ms;
  if (paused || panel.open) dt = 0;
  if (
    !dt &&
    !snap &&
    canvas.width &&
    canvas.clientWidth === lastWidth &&
    canvas.clientHeight === lastHeight
  )
    return;
  lastWidth = canvas.clientWidth;
  lastHeight = canvas.clientHeight;
  dt *= watching() ? rate : 1;
  if (dt) advance(dt);
  const renderPose = { ...pose };
  if (jump) {
    const progress = 1 - jump / 0.58;
    Object.assign(renderPose, { progress, air: 4 * 1.14 * progress * (1 - progress), action: "jump" });
  }
  env.draw(
    { ...renderPose, time: worldTime, dt, face: game.face, snap, found: game.found, watch: watching() },
    game.w,
  );
  snap = false;
  $("loading").hidden = true;
  $("hud").hidden = false;
}
let lastWidth, lastHeight;

// Trail book, satchel and Nooa's dialogue share one modal. Pausing freezes the clock.
function show(title, html) {
  held.clear();
  destination = null;
  env.props.hover();
  $("head").textContent = title;
  $("body").innerHTML = html;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
function say(text) {
  const row = document.createElement("div"),
    p = document.createElement("p");
  row.className = "row";
  p.textContent = text;
  row.append(guidePortrait(), p);
  $("body").prepend(row);
}
function ask(hint) {
  const next = goal(),
    count = stars.length - game.found.size;
  const objective = interaction(game.w);
  const atGoal = next && same(game.w.actor, next);
  show(
    "Nooa",
    [
      next && !atGoal ? button("lead", "Lead me there!", true) : "",
      atGoal && objective?.action ? button("act", objective.name, true) : "",
      button("log", "Show my quest log"),
      button("close", "I’ll explore on my own"),
    ].join(""),
  );
  say(
    hint ||
      next?.hint ||
      (count
        ? "We have " +
          count +
          " more " +
          (count === 1 ? "star" : "stars") +
          " to find, Pip. Check the trail map!"
        : "Every star is ours! How about a victory lap?"),
  );
}
function questLog() {
  show(
    "The Lantern Run",
    '<div class="list">' +
      goals(game.w)
        .map(
          (g) =>
            '<div class="row ' +
            (g.done ? "complete" : "") +
            '">' +
            icon(g.icon) +
            "<b>" +
            g.name +
            "</b>" +
            (g.done ? "✓" : "") +
            "</div>",
        )
        .join("") +
      "</div>" +
      button("map", "Open trail map", true) +
      button("quest", "Ask Nooa"),
  );
}
function summary(win = false) {
  const a = game.w.actor;
  show(
    win ? "Delivery complete!" : "Pip · Level " + level(),
    '<div class="list">' +
      [
        [
          "star",
          watching() ? "Recorded turn " + (turn + 1) + " of 20" : game.found.size + " of 8 trail stars",
        ],
        ["step", game.steps + " steps · Tile (" + a.x + ", " + a.y + ")"],
        ["heart", game.hearts + " of 3 hearts"],
        ["bag", a.inventory.length + " items in satchel"],
      ]
        .map(([key, text]) => '<div class="row">' + icon(key) + text + "</div>")
        .join("") +
      "</div>" +
      "<p>A bump costs a heart. Take a breather and they’ll fill back up.</p>" +
      button("close", watching() ? "Back to replay" : "Keep exploring", true),
  );
  if (win)
    say(
      "You lit the beacon and brought the medicine home! Thanks to you, the ranger can rest easy tonight.",
    );
}
function satchel() {
  const items = game.w.actor.inventory;
  show(
    "Pip’s satchel",
    (items.length
      ? '<div class="list">' +
        items
          .map((e) => '<div class="row">' + icon(symbol[e.id]) + itemName[e.id] + "</div>")
          .join("") +
        "</div>"
      : "<p>No parcels right now.</p>") +
      (watching() ? "" : button("quest", "Ask Nooa", true)) +
      button("close", "Close satchel"),
  );
}
function map() {
  const w = game.w;
  let html = "";
  for (let y = 0; y < w.height; y++)
    for (let x = 0; x < w.width; x++) {
      const p = { x, y },
        here = same(p, w.actor),
        entity = w.entities.find((e) => same(p, e));
      const block = entity?.kind === "WALL",
        s = starAt(p);
      const token = entity
        ? symbol[entity.id]
        : x === 1 && y === 3
          ? "camp"
          : s >= 0 && !game.found.has(s) && !watching()
            ? "star"
            : null;
      const label =
        (here ? "Pip · " : "") +
        (block
          ? "Rock"
          : entity?.active
            ? token === "gate"
              ? "Open gate"
              : "Lit beacon"
            : token || "Trail") +
        " (" +
        x +
        ", " +
        y +
        ")";
      html +=
        '<button title="' +
        label +
        '" aria-label="' +
        label +
        '" data-cmd="tile" data-x="' +
        x +
        '" data-y="' +
        y +
        '" class="tile ' +
        (here ? "here " : entity?.active ? "active " : "") +
        (block ? "block" : "") +
        '" ' +
        (block || watching() ? "disabled" : "") +
        ">" +
        (token ? icon(token) : "") +
        "</button>";
    }
  show(
    "Griswold Pass",
    '<div id="grid">' +
      html +
      "</div><p>North is up. The orange ring marks Pip." +
      (watching() ? "" : " Choose a tile to walk there.") +
      "</p>" +
      (watching() ? "" : button("quest", "Ask Nooa for directions")),
  );
}
function menu() {
  show(
    "Gridworld · The Lantern Run",
    button("close", "Resume", true) +
      '<div class="row">' +
      button("camera", icon("camera") + (env.options.zoom ? "Close view" : "Wide view")) +
      button("mute", muted ? "Sound off" : "Sound on") +
      "</div>" +
      "<p>Tap Nooa for a clue. Walk with WASD or the arrow keys. Tap the ground to follow a path, or choose a tile on the map (M).</p>" +
      "<p>Press Space to jump. Land on an item to take it, or use E to interact. Press E on an empty tile to talk to Nooa.</p>" +
      "<p>B opens your satchel. C changes the camera. Drag the scenery to look around.</p>" +
      (watching() ? button("exit", "Return to Pip") : button("confirm", "Restart trail")),
  );
}
function chapters() {
  const t = tape[turn];
  show(
    "Nooa · Recorded run",
    '<div class="label">Inkling Small v4 · Turn ' +
      (turn + 1) +
      ' of 20</div><b id="q"></b><p id="a"></p><details><summary>Plan and TypeScript</summary><p id="advice"></p><pre id="code"></pre></details><div class="list">' +
      tape
        .map((t) =>
          button(
            "seek-" + (t.number - 1),
            t.number + " · " + t.title + "<span>" + (t.passed ? "✓" : "×") + "</span>",
            t.number === turn,
          ),
        )
        .join("") +
      "</div>",
  );
  $("q").textContent = t.question;
  $("a").textContent = t.answer;
  $("advice").textContent = t.advice;
  $("code").textContent = t.code || "No code on this turn.";
}
function command(cmd, source) {
  sound.play("click");
  if (cmd === "camera") {
    env.options.zoom = 1 - env.options.zoom;
    env.options.yaw = 0;
    panel.close();
    snap = paused;
    return;
  }
  if (cmd === "mute") {
    muted = !muted;
    sound.mute(muted);
    menu();
    return;
  }
  if (cmd === "confirm") {
    show(
      "Start again?",
      "<p>Pip will leave the stars and supplies behind and go back to camp.</p>" +
        button("close", "Keep playing", true) +
        button("restart", "Start over"),
    );
    return;
  }
  const screens = {
    pause: menu,
    map,
    bag: satchel,
    stats: () => summary(),
    quest: () => ask(),
    log: questLog,
    chapters,
  };
  if (screens[cmd]) {
    screens[cmd]();
    return;
  }
  panel.close();
  switch (cmd) {
    case "close":
      break;
    case "watch":
      runTurn(0);
      break;
    case "jump":
      hop();
      break;
    case "act":
      act();
      break;
    case "lead":
      walk(goal());
      break;
    case "tile":
      walk({ x: Number(source.dataset.x), y: Number(source.dataset.y) });
      break;
    case "restart":
      free = fresh();
      exit();
      break;
    case "exit":
      exit();
      break;
    case "prev":
      runTurn(turn - 1);
      break;
    case "next":
      runTurn(turn + 1);
      break;
    case "speed":
      rate = rate === 1 ? 2 : rate === 2 ? 4 : 1;
      hud();
      break;
    case "play":
      if (ended) runTurn(0);
      else {
        paused = !paused;
        hud();
      }
      break;
    default:
      if (cmd.startsWith("seek-")) runTurn(Number(cmd.slice(5)));
  }
}
document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-cmd]");
  if (target) command(target.dataset.cmd, target);
});
document.addEventListener("pointerdown", sound.unlock, { once: true });
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || panel.open) return;
  const key = e.key.toLowerCase();
  if (key === " " && keyboardFocus && e.target.matches("button")) return;
  const cmd = {
    m: "map",
    b: "bag",
    escape: "pause",
    c: "camera",
    " ": watching() ? "play" : "jump",
    e: "act",
  }[key];
  if (!cmd && !moves[key]) return;
  e.preventDefault();
  if (e.repeat) return;
  sound.unlock();
  if (cmd) command(cmd);
  else if (watching()) {
    if (key === "arrowleft") command("prev");
    if (key === "arrowright") command("next");
  } else press(moves[key]);
});
let keyboardFocus = false;
document.addEventListener("keydown", (e) => {
  keyboardFocus = e.key === "Tab";
});
document.addEventListener("pointerdown", () => (keyboardFocus = false));
document.addEventListener("keyup", (e) => held.delete(moves[e.key.toLowerCase()]));
window.addEventListener("blur", () => held.clear());
for (const arrow of document.querySelectorAll("[data-dir]")) {
  const dir = arrow.dataset.dir;
  arrow.addEventListener("pointerdown", (e) => {
    arrow.setPointerCapture(e.pointerId);
    press(dir);
  });
  arrow.addEventListener("lostpointercapture", () => held.delete(dir));
}
let drag;
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, yaw: env.options.yaw, moved: false };
  env.props.hover();
});
canvas.addEventListener("pointermove", (e) => {
  if (drag) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) drag.moved = true;
    if (drag.moved) {
      env.options.yaw = Math.min(0.72, Math.max(-0.72, drag.yaw + (e.clientX - drag.x) * 0.004));
      if (paused) snap = true;
    }
  } else if (!watching() && e.pointerType === "mouse") {
    const p = env.tileAt(e.clientX, e.clientY);
    canvas.style.cursor = p?.person || p?.id ? "pointer" : "crosshair";
    if (p && p.x >= 0 && p.x < game.w.width && p.y >= 0 && p.y < game.w.height)
      env.props.hover(p.x, p.y);
    else env.props.hover();
  }
});
canvas.addEventListener("pointerleave", () => env.props.hover());
canvas.addEventListener("pointercancel", () => (drag = null));
canvas.addEventListener("pointerup", (e) => {
  if (drag && !drag.moved && !watching()) walk(env.tileAt(e.clientX, e.clientY));
  drag = null;
});

stand();
hud();
requestAnimationFrame(tick);
