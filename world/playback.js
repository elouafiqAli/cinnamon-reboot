import { guidePortrait } from "./guide.js";
import { makeTimeline, sample, FPS, marker } from "./timeline.js";

const $ = (id) => document.getElementById(id);
const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const cards = {
  "small-v4": ["Sun Scout", "A warm navigator with a compass crown.", "#ffda65"],
  mini: ["Sprout", "A curious leaf sprite who loves shortcuts.", "#a4e788"],
  "dory-4L-on": ["Moon Mage", "A patient owl who reads the night sky.", "#bdacff"],
  "dory-4L-off": ["Sky Ace", "A daring pilot who flies by instinct.", "#ffa769"],
  "dory-3L-on": ["Scholar", "A bookish owl who studies every fork.", "#b0c1fd"],
  "dory-3L-off": ["Sprinter", "A headband, a running start and no brakes.", "#ff9f93"],
  "dory-2L-off": ["Skater", "An adventurous owl who rolls into trouble.", "#96defd"],
  "dory-1L-on": ["Lookout", "A watchful owl in a woolly hat.", "#ffbd91"],
  "dory-1L-off": ["Spark", "A little owl with a lightning crest.", "#ffe16b"],
  "neutrino-2-on": ["Scientist", "A star hare chasing a tiny electron.", "#95e5df"],
  "neutrino-2-off": ["Comet", "A long-eared blur racing through the valley.", "#a0c9ff"],
  "cascade-3-v3": ["Tidekeeper", "A little sea dragon guarding a pearl.", "#85e6f4"],
};
const agents = __ROSTER__.sort((a, b) => b.passed - a.passed || a.seconds - b.seconds);
const mode = (a) =>
  (a.loops ? a.loops + " loop" + (a.loops === 1 ? "" : "s") + " · " : "") +
  (a.thinking ? "Thinking " + a.thinking : cards[a.id][0]);
const full = (a) => a.name + (a.thinking ? " · " + mode(a) : "");
function node(tag, name, text) {
  const el = document.createElement(tag);
  if (name) el.className = name;
  if (text != null) el.textContent = text;
  return el;
}
function control(cmd, name, text) {
  const b = node("button", name, text);
  b.dataset.cmd = cmd;
  return b;
}
const clock = (seconds) =>
  Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
const verdictName = (t) => (t.passed ? "Goal met" : "Goal missed");
const pts = (a) => a.passed + " / " + a.turns.length;
const safeMotion = matchMedia("(prefers-reduced-motion: reduce)");

export function createPlayback({ env, show, sound }) {
  let movie,
    state,
    playing = false,
    position = 0,
    rate = 1,
    snap = false,
    last = null,
    ended = false,
    painted = -1,
    compareGoal = false;
  const deck = $("film"),
    panel = $("panel"),
    journal = $("log");
  const wide = matchMedia("(min-width: 1080px) and (min-height: 600px)");
  const data = () => movie.agent;
  const steps = () => movie.clips;
  function select(a, goal = 0) {
    movie = makeTimeline(a);
    $("agentFace").replaceChildren(guidePortrait(a.id));
    $("agentName").textContent = a.name;
    $("agentMode").textContent = mode(a);
    $("choose").style.setProperty("--accent", cards[a.id][2]);
    $("choose").setAttribute("aria-label", "Switch agent · " + full(a));
    $("scrub").max = movie.length - 1;
    $("miss").disabled = !a.failed;
    $("miss").textContent = a.failed ? "Next miss" : "No misses";
    $("marks").replaceChildren(
      ...a.turns.map((t, i) => {
        const b = control("turn-" + i, "mark");
        b.title = t.number + " · " + t.title;
        b.setAttribute("aria-label", b.title);
        return b;
      }),
    );
    env.setAgent(a.id);
    last = null;
    jump(movie.chapters[goal].start, true);
  }
  function reset() {
    compareGoal = false;
    env.setAgent(null);
    last = null;
    playing = false;
    snap = false;
    movie = null;
    state = null;
  }
  function jump(frame, play = false) {
    position = Math.max(0, Math.min(frame, movie.length - 1));
    ended = position >= movie.length - 1;
    playing = play && !ended;
    snap = true;
    state = sample(movie, position);
    update(true);
  }
  function play() {
    if (ended) {
      jump(0, true);
      return;
    }
    playing = !playing;
    transport();
  }
  function updateTime() {
    $("frameTime").textContent =
      playing || ended
        ? clock(position / FPS) + " / " + clock(movie.length / FPS)
        : "Frame " + (state.frame + 1) + " / " + movie.length;
    $("frameTime").title = "Frame " + (state.frame + 1) + " of " + movie.length;
    $("scrub").value = state.frame;
    $("scrub").style.setProperty("--width", (position / (movie.length - 1)) * 100 + "%");
    $("scrub").setAttribute("aria-valuetext", $("frameTime").title);
  }
  function transport() {
    $("toggle").innerHTML = ended ? "↻" : icon(playing ? "pause" : "play");
    $("toggle").setAttribute("aria-label", ended ? "Play again" : playing ? "Pause" : "Play");
    $("speed").textContent = rate + "×";
    deck.classList.toggle("stepping", !playing && !ended);
    $("glabel").dataset.frame = " · Frame " + (state.frame + 1);
    updateTime();
    deck.querySelector('[data-cmd="prev"]').disabled = state.frame === 0;
    deck.querySelector('[data-cmd="frameBack"]').disabled = state.frame === 0;
    deck.querySelector('[data-cmd="frameNext"]').disabled = ended;
    deck.querySelector('#buttons [data-cmd="next"]').disabled = ended;
  }
  function logLine(c) {
    const t = data().turns[c.turn];
    if (c.page || c.kind === "event") return [];
    const list = [];
    if (c.kind === "question")
      list.push(node("h3", "", String(t.number).padStart(2, "0") + "  ·  " + t.title));
    const b = control("line-" + c.index, "line " + c.kind);
    b.title = "Replay this moment";
    if (c.kind === "verdict") {
      b.classList.add(t.passed ? "hit" : "missed");
      b.append(
        node("b", "", (t.passed ? "✓  " : "×  ") + verdictName(t)),
        node("span", "", t.passed ? "" : t.reason),
      );
    } else {
      b.append(
        node(
          "b",
          "",
          c.kind === "question" ? "Pip" : data().name + (c.kind === "plan" ? " · Plan" : ""),
        ),
        node(
          "span",
          "",
          c.kind === "question" ? c.full.replace(/^Nooa, /, data().name + ", ") : c.full,
        ),
      );
    }
    list.push(b);
    return list;
  }
  function history(rebuild) {
    if (!wide.matches) {
      journal.replaceChildren();
      painted = -1;
      return;
    }
    const idx = state.clip.index;
    const follow = journal.scrollHeight - journal.clientHeight - journal.scrollTop < 42;
    if (rebuild || painted > idx) {
      journal.replaceChildren();
      painted = -1;
    }
    for (let i = painted + 1; i <= idx; i++) journal.append(...logLine(steps()[i]));
    painted = idx;
    if (follow || rebuild) journal.scrollTop = journal.scrollHeight;
  }
  wide.addEventListener("change", () => {
    if (movie) history(true);
  });
  function update(rebuild = false) {
    const { clip: c, entry: t, met, missed } = state;
    const result = c.kind === "verdict",
      miss = result && !t.passed;
    const type = result ? (miss ? "lost" : "won") : c.kind;
    const a = data();
    deck.dataset.phase = type;
    deck.classList.toggle("ended", ended);
    $("gicon").innerHTML = icon(marker(t.number).icon);
    $("glabel").textContent = "Goal " + t.number + " / " + a.turns.length + "  ·  " + t.title;
    $("gtext").textContent = t.goal;
    $("score").innerHTML = "<span>✓ " + met + "</span><span>× " + missed + "</span>";
    $("pack").textContent = state.w.actor.inventory.length;
    $("odometer").textContent = state.steps;
    for (let i = 0; i < a.turns.length; i++) {
      const m = $("marks").children[i];
      const graded = i < c.turn || (i === c.turn && result);
      m.className =
        "mark" +
        (graded ? (a.turns[i].passed ? " good" : " bad") : "") +
        (i === c.turn ? " current" : "");
      m.setAttribute("aria-current", i === c.turn ? "step" : "false");
    }
    const actor = c.kind === "question",
      event = c.kind === "event";
    $("who").textContent = ended
      ? "Expedition complete"
      : result
        ? verdictName(t)
        : actor
          ? "Pip"
          : event
            ? "Griswold"
            : a.name + (c.kind === "plan" ? " · Plan" : "");
    // Preserve the original wording in the inspector, including the original salutation.
    $("speech").textContent = ended
      ? full(a) + " met " + pts(a) + " goals. Choose another agent or replay this run."
      : actor
        ? c.text.replace(/^Nooa, /, a.name + ", ")
        : c.text;
    $("speech").scrollTop = 0;
    $("pageNo").textContent = ended ? "↻" : c.pages > 1 ? c.page + 1 + " / " + c.pages : "▼";
    $("stamp").hidden = !result;
    $("stamp").textContent = miss ? "Missed!" : "Got it!";
    $("impact").hidden = !miss;
    $("speaking").style.setProperty(
      "--pointer",
      actor || event || result ? "48%" : state.face === 1 ? "28%" : "72%",
    );
    $("speaking").setAttribute(
      "aria-label",
      ended ? "Choose another agent" : $("who").textContent + " · Next",
    );
    $("speaking").dataset.cmd = ended ? "agents" : "continue";
    if (rebuild && playing && result) sound.play(miss ? "bump" : "star");
    if (!safeMotion.matches && last !== c) {
      $("speaking").animate([{ transform: "scale(.94) translateY(8px)" }, { transform: "scale(1)" }], {
        duration: 170,
      });
      if (result)
        $("stamp").animate(
          [
            { transform: "scale(1.6) rotate(-11deg)", opacity: 0 },
            { transform: "scale(.94)" },
            { transform: "scale(1)" },
          ],
          { duration: 255 },
        );
    }
    if (!rebuild || !last || last.index !== c.index) history(rebuild);
    last = c;
    transport();
  }
  function animate(dt) {
    if (playing && dt) {
      const from = position;
      position = Math.min(movie.length - 1, position + dt * FPS * rate);
      state = sample(movie, position);
      if (position >= movie.length - 1) {
        playing = false;
        ended = true;
      }
      const { clip: c, entry: t, pose: p } = state;
      if (c !== last || ended) {
        if (c.kind === "verdict" && !ended) {
          sound.play(t.passed ? "star" : "bump");
          env.props.burst(p, t.passed ? 12 : 16, t.passed);
        } else if (c.event) {
          const k = c.event.outcome;
          sound.play(
            { MOVED: "step", COLLISION: "bump", UNLOCKED: "gate", LIT: "light", UPDATED: "click" }[k] ||
              "pickup",
          );
          if (k !== "UPDATED")
            env.props.burst(p, k === "MOVED" ? 4 : 12, !["MOVED", "COLLISION"].includes(k));
        }
        update();
      } else if (Math.floor(from) !== state.frame) {
        updateTime();
        if (from < 1) transport();
      }
    }
    const needSnap = snap;
    snap = false;
    const p = state.pose,
      c = state.clip;
    const elapsed = (state.frame - c.start) / FPS;
    const shake = p.action === "fail" && !safeMotion.matches ? Math.max(0, 1 - elapsed / 0.36) : 0;
    const amount = Math.sin(elapsed * 79) * shake;
    $("world").style.transform = shake
      ? "scale(1.025) translate(" + amount * 8 + "px," + Math.cos(elapsed * 50) * shake * 4 + "px)"
      : "";
    $("impact").style.opacity = String(0.43 + shake * 0.55);
    return {
      ...p,
      speaking: c.kind,
      elapsed,
      face: state.face,
      time: state.frame / FPS,
      dt: playing ? dt * rate : 0,
      snap: needSnap,
      watch: true,
    };
  }
  function showAgents(stats = false) {
    show(stats ? "Agent stats" : "Choose your agent", "");
    panel.classList.add("roster");
    const box = $("body");
    const nav = node("div", "selector");
    nav.append(
      control("agents", stats ? "" : "active", "Agents"),
      control("ratings", stats ? "active" : "", "Stats"),
    );
    const count = agents.length;
    box.append(
      nav,
      node(
        "p",
        "intro",
        stats
          ? count +
              " recordings · 15 action goals and 5 questions each. Times include model inference on different hardware."
          : "Choose a companion to play all 20 goals automatically. Each card uses the best complete run for those settings.",
      ),
    );
    if (state.clip.turn > 0) {
      const scope = node("label", "scope"),
        check = node("input");
      check.type = "checkbox";
      check.checked = compareGoal;
      check.addEventListener("change", () => (compareGoal = check.checked));
      scope.append(
        check,
        node("span", "", "Start the next agent at this goal · " + state.entry.number + " / 20"),
      );
      box.append(scope);
    }
    const grid = node("div", "cards");
    for (const a of agents) {
      const [title, description, color] = cards[a.id];
      const b = control("agent-" + a.id, "card" + (a === data() ? " selected" : ""));
      b.title = "Play " + full(a);
      b.style.setProperty("--accent", color);
      const top = node("div", "identity"),
        tag = node("span", "emblem");
      tag.append(guidePortrait(a.id));
      const info = node("span", "bio");
      info.append(
        node("b", "", a.name),
        node(
          "small",
          "",
          a.family === "cascade"
            ? "v3 · Thinking on"
            : a.thinking
              ? mode(a)
              : a.id === "mini"
                ? "Revised"
                : "v4",
        ),
      );
      top.append(tag, info);
      const marks = node("div", "results");
      for (const t of a.turns) marks.append(node("i", t.passed ? "good" : "bad"));
      const score = node("div", "value");
      score.append(
        node("strong", "", pts(a)),
        node("span", "", Math.round((a.passed / a.turns.length) * 100) + "%"),
        node("b", "", "Play ›"),
      );
      b.append(top);
      if (stats) {
        const rows = node("div", "metrics");
        for (const [key, value] of [
          ["Actions", a.actionsPassed + "/15"],
          ["Questions", a.questionsPassed + "/5"],
          ["Calls", a.calls],
          ["Run time", a.seconds.toFixed(1) + "s"],
        ]) {
          const metric = node("div", "");
          metric.append(node("b", "", value), node("small", "", key));
          rows.append(metric);
        }
        b.append(rows);
      } else {
        const copy = node("div", "character");
        copy.append(node("b", "", title + " · "), node("span", "", description));
        b.append(copy);
      }
      b.append(marks, score);
      grid.append(b);
    }
    box.append(
      grid,
      node(
        "small",
        "fine",
        "One recording per configuration. The older one-loop and two-loop Dory runs predate spoken follow-ups. Incomplete runs are excluded. Personalities are illustrated for the game.",
      ),
    );
  }
  function inspect() {
    const t = state.entry,
      c = state.clip,
      a = data();
    show("Goal " + t.number + " · " + t.title, "");
    panel.classList.add("inspect");
    const box = $("body");
    const summary = node("div", "report " + (t.passed ? "won" : "lost"));
    summary.append(node("b", "", verdictName(t) + "  ·  " + full(a)), node("p", "", t.goal));
    if (!t.passed) summary.append(node("p", "", t.reason));
    box.append(summary);
    const controls = node("div", "row");
    controls.append(
      control("turn-" + c.turn, "gold", "Replay goal"),
      control("grade-" + c.turn, "", "See result"),
    );
    box.append(controls);
    const scenes = node("div", "scenes");
    for (const item of steps().filter((l) => l.turn === c.turn)) {
      const b = control("line-" + item.index, "moment" + (item === c ? " active" : ""));
      b.append(
        node(
          "b",
          "",
          item.kind === "question"
            ? "Pip"
            : item.kind === "event"
              ? "Griswold"
              : item.kind === "verdict"
                ? "Result"
                : a.name + " · " + item.label,
        ),
        node("span", "", item.text),
      );
      scenes.append(b);
    }
    box.append(scenes);
    const details = node("details", "");
    details.append(
      node("summary", "", "TypeScript and committed actions"),
      node("pre", "", t.code || "No recorded code."),
      node("pre", "", JSON.stringify(t.actions, null, 2)),
    );
    box.append(details, node("div", "label", "Jump to a goal"));
    const list = node("div", "chapters");
    for (const [i, e] of a.turns.entries()) {
      const b = control(
        "turn-" + i,
        e.passed ? "won" : "lost",
        String(i + 1).padStart(2, "0") + "  " + e.title + " " + (e.passed ? "✓" : "×"),
      );
      list.append(b);
    }
    box.append(list);
  }
  function handle(cmd) {
    if (cmd === "agents" || cmd === "ratings") {
      showAgents(cmd === "ratings");
      return true;
    }
    if (cmd === "continue") {
      jump(steps()[state.clip.index + 1]?.start ?? movie.length - 1, playing);
      return true;
    }
    if (cmd === "chapters") {
      inspect();
      return true;
    }
    const c = state.clip;
    if (
      !/^(?:agent-|turn-|line-|grade-|prev$|next$|frameBack$|frameNext$|play$|speed$|miss$|restartMovie$)/.test(
        cmd,
      )
    )
      return false;
    panel.close();
    const i = Number(cmd.split("-")[1]);
    if (cmd.startsWith("agent-"))
      select(
        agents.find((a) => a.id === cmd.slice(6)),
        compareGoal ? c.turn : 0,
      );
    else if (cmd.startsWith("turn-")) jump(movie.chapters[i].start, true);
    else if (cmd.startsWith("line-")) jump(steps()[i].start);
    else if (cmd.startsWith("grade-")) jump(movie.chapters[i].verdict, true);
    else if (cmd === "prev") jump(steps()[Math.max(0, c.index - 1)].start);
    else if (cmd === "next") jump(steps()[c.index + 1]?.start ?? movie.length - 1);
    else if (cmd === "frameBack" || cmd === "frameNext")
      jump(state.frame + (cmd === "frameNext" ? 1 : -1));
    else if (cmd === "play") play();
    else if (cmd === "restartMovie") jump(0, true);
    else if (cmd === "speed") {
      rate = rate === 1 ? 2 : rate === 2 ? 4 : rate === 4 ? 0.5 : 1;
      transport();
    } else if (cmd === "miss") {
      const misses = movie.chapters.filter((ch) => !data().turns[ch.index].passed);
      const next = misses.find((m) => m.verdict > position) ?? misses[0];
      if (next) jump(next.verdict, true);
    }
    return true;
  }
  $("scrub").addEventListener("input", (e) => jump(Number(e.target.value)));
  return {
    start: () => select(agents[0]),
    handle,
    animate,
    reset,
    get state() {
      return state;
    },
    get active() {
      return !!movie;
    },
    get dirty() {
      return snap;
    },
    get playing() {
      return playing;
    },
  };
}
