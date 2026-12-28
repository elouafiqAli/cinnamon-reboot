const $ = (id) => document.getElementById(id);
const live = Boolean(recording.runs);
let run = recording.runs?.[0];
let frames = run?.frames ?? recording.frames;
// A partially recorded Dory run can precede a longer, completed run.
const timeline = live
  ? recording.runs.reduce(
      (longest, r) => (r.frames.length > longest.length ? r.frames : longest),
      frames,
    )
  : frames;
const pad = (n) => String(n).padStart(2, "0");
let index = 0,
  timer;
const palette = {
  d: "#172838",
  b: "#23748a",
  t: "#5dd6bf",
  m: "#b5ffe3",
  f: "#ffe2ad",
  a: "#e88240",
  y: "#ffd361",
  w: "#fff3d2",
  h: "#9e5535",
  r: "#bc4c3e",
  s: "#677a91",
};
const actor = [
  "      dddd      ",
  "    ddyyyydd    ",
  "   dyyaaaaayd   ",
  "  dyaaaaaaahad  ",
  "  dayaahhhhhad  ",
  "  daaaddddddhd  ",
  "  dahdffffffdd  ",
  "  dhdfdfffdffd  ",
  "   dhffffffffd  ",
  "  dddhyyyyyhd   ",
  " drrdrraahardy  ",
  " dhhdttttttdfd  ",
  " ddddttbbttdd   ",
  "   ddbbddbbd    ",
  "   dhhd  dhhd   ",
  "   dddd  dddd   ",
];
const qilin = [
  "     yy    y    ",
  "   m  y   yy  m ",
  "  mtmtyy yytmtm ",
  "  tttmmmmmmtttt ",
  "   btmtwttmtbb  ",
  "  bttmwmtmtmtb  ",
  " btttmmtmmwmtb  ",
  "  bttdwmwdmmtb  ",
  " btttmwwwmwmttb ",
  "  btmmfffffmttb ",
  "   btwfdfdfwtb  ",
  "   btmwwwwwtb   ",
  "    bttmmmttb   ",
  "     bttyttb    ",
  "      bbmbb     ",
];
const key = [
  "         dddd   ",
  "        dywwyd  ",
  "       dyydywyd ",
  "       dyyddywd ",
  "        dyywyd  ",
  "       dyddyd   ",
  "      dyyd      ",
  "     dyyd       ",
  "    dyyd        ",
  "   dyyyd        ",
  "   dyydyd       ",
  "  dyyddd        ",
  "   ddyd         ",
  "     d          ",
];
function sprite(ctx, pixels) {
  pixels.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (palette[c]) {
        ctx.fillStyle = palette[c];
        ctx.fillRect(2 * x, 2 * y, 2, 2);
      }
    }),
  );
}
sprite($("hero").getContext("2d"), actor);
sprite($("guide").getContext("2d"), qilin);
const ctx = $("map").getContext("2d");
function rect(c, x, y, w, h) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}
function shape(c, points) {
  ctx.fillStyle = c;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}
function ring(c, x, y, w, h) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}
function tile(x, y, draw) {
  ctx.save();
  ctx.translate(32 * x, 32 * y);
  draw();
  ctx.restore();
}
function ground(x, y) {
  let seed = x * 137 + y * 97 + 13;
  const rand = (n) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  const path =
    (y === 3 && x > 2 && x < 8) || (x === 1 && y < 4 && y > 0) || (y === 1 && x > 1 && x <= 3);
  rect(path ? "#72945e" : ["#4d9065", "#458560", "#4a8b60", "#47895f"][rand(4)], 0, 0, 32, 32);
  for (let i = 0; i < 19; i++) {
    const a = rand(29),
      b = rand(31);
    rect(i % 2 ? "#183f3829" : "#d1eb832b", a, b, rand(3) + 1, rand(2) + 1);
  }
  for (let i = 0; i < 3; i++) {
    const a = rand(25) + 3,
      b = rand(24) + 4;
    rect("#306e50", a, b, 5, 1);
    rect("#367a51", a + 1, b - 2, 1, 2);
    rect("#306e50", a + 4, b - 3, 1, 3);
    rect("#8dc264", a + 1, b - 3, 1, 2);
    rect("#a6d16b", a + 4, b - 4, 1, 2);
    if (rand(5) === 1) {
      rect(rand(2) ? "#ffc98d" : "#ffe8aa", a + 3, b - 5, 3, 2);
      rect("#fff6d8", a + 4, b - 6, 1, 1);
    }
  }
  rect("#1b463a55", 31, 0, 1, 32);
  rect("#1b463a55", 0, 31, 32, 1);
}
function rock(y) {
  ring("#2d614a", 16, 25, 16, 7);
  if (y % 2) {
    ctx.translate(32, 0);
    ctx.scale(-1, 1);
  }
  shape("#253b4a", [
    [1, 25],
    [3, 14],
    [9, 5],
    [19, 1],
    [25, 6],
    [30, 17],
    [31, 25],
    [22, 30],
    [8, 29],
  ]);
  shape("#53687b", [
    [3, 23],
    [4, 14],
    [10, 6],
    [18, 3],
    [23, 6],
    [28, 16],
    [29, 24],
    [19, 27],
    [8, 27],
  ]);
  shape("#788e9a", [
    [3, 21],
    [5, 13],
    [10, 6],
    [19, 3],
    [22, 7],
    [14, 16],
    [11, 24],
  ]);
  shape("#a3b6b1", [
    [6, 12],
    [10, 6],
    [18, 3],
    [22, 7],
    [14, 9],
    [11, 15],
  ]);
  shape("#3b5067", [
    [16, 19],
    [22, 13],
    [28, 17],
    [29, 24],
    [20, 27],
    [12, 26],
  ]);
  rect("#384d60", 6, 21, 6, 2);
  rect("#a9b8b9", 14, 13, 3, 2);
  rect("#88a957", 7, 6, 7, 3);
  rect("#97c762", 11, 4, 6, 2);
  rect("#719950", 6, 9, 3, 5);
  rect("#a1bc6e", 16, 5, 3, 2);
  rect("#43536a", 1, 23, 5, 4);
  rect("#7a8899", 1, 22, 5, 2);
  rect("#92a4ae", 2, 21, 3, 1);
}
function gate(open) {
  ring("#2c5c46", 16, 26, 15, 4);
  for (const x of [1, 24]) {
    rect("#23333b", x, 3, 7, 25);
    rect("#925535", x + 1, 5, 5, 20);
    rect("#dda261", x + 1, 4, 2, 20);
    rect("#202f3c", x, 18, 7, 3);
    rect("#849899", x + 1, 18, 4, 1);
  }
  rect("#253341", 0, 1, 32, 7);
  rect("#a3613d", 1, 3, 30, 4);
  rect("#f5bb6b", 1, 2, 30, 2);
  if (!open) {
    for (let x = 8; x < 24; x += 4) {
      rect("#233243", x, 8, 3, 18);
      rect("#a5aeb1", x, 8, 1, 16);
    }
    rect("#1e2e39", 11, 12, 10, 11);
    rect("#ffbd48", 12, 13, 8, 8);
    rect("#fff0a5", 12, 13, 8, 2);
    rect("#723e23", 15, 16, 2, 4);
  }
}
function beacon(on) {
  ring("#294d48", 16, 27, 13, 4);
  rect("#2a3b48", 5, 22, 22, 7);
  rect("#809095", 6, 23, 20, 3);
  rect("#35455a", 9, 16, 14, 7);
  rect("#b0b4a0", 10, 16, 5, 7);
  rect("#273547", 5, 11, 22, 7);
  rect("#a76b3b", 6, 12, 20, 4);
  rect("#f0b461", 6, 12, 20, 2);
  if (on) {
    ring("#ffbf4955", 16, 11, 15, 13);
    shape("#ff792e", [
      [9, 13],
      [8, 6],
      [13, 8],
      [16, 0],
      [20, 7],
      [23, 4],
      [24, 13],
    ]);
    shape("#ffed8a", [
      [12, 13],
      [16, 5],
      [20, 13],
    ]);
  } else {
    rect("#4a3942", 9, 8, 14, 4);
    rect("#72616a", 11, 6, 4, 3);
    rect("#824933", 18, 6, 4, 4);
  }
}
function item(e) {
  ring("#284f42", 16, 24, 11, 4);
  if (e.id === "medicine") {
    rect("#27354b", 5, 9, 22, 16);
    rect("#fff1cc", 6, 10, 20, 13);
    rect("#dc5946", 14, 11, 4, 11);
    rect("#dc5946", 10, 14, 12, 4);
  } else {
    rect("#3a3234", 9, 6, 14, 20);
    rect("#c8794b", 10, 7, 12, 18);
    rect("#fff1b4", 8, 9, 16, 13);
    for (let i = 11; i <= 21; i += 3) rect("#d89959", 8, i, 16, 1);
  }
}
function map(frame) {
  const { world: w, before, events } = frame;
  for (let y = 0; y < w.height; y++)
    for (let x = 0; x < w.width; x++) tile(x, y, () => ground(x, y));
  for (const e of w.entities)
    tile(e.x, e.y, () => {
      if (e.kind === "WALL") rock(e.y);
      if (e.kind === "GATE") gate(e.active);
      if (e.kind === "KEY") {
        ring("#284f42", 16, 26, 10, 3);
        sprite(ctx, key);
      }
      if (e.kind === "BEACON") beacon(e.active);
      if (e.kind === "ITEM") item(e);
    });
  if (w.weather === "FOG") rect("#abcada33", 0, 0, 352, 224);
  const positions = [before.actor, ...events.filter((e) => e.outcome === "MOVED")];
  if (positions.length > 1) {
    ctx.strokeStyle = "#ffe39a";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (const { x, y } of positions) ctx.lineTo(32 * x + 16, 32 * y + 16);
    ctx.stroke();
    ctx.setLineDash([]);
    ring("#ffeda9", before.actor.x * 32 + 16, before.actor.y * 32 + 16, 3, 3);
  }
  tile(w.actor.x, w.actor.y, () => {
    const color = events.some((e) => e.outcome === "COLLISION") ? "#ff8f69" : "#fcf3b4";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 30, 30);
    ring("#244b41", 16, 27, 12, 3);
    ctx.translate(2, 1);
    ctx.scale(0.88, 0.88);
    sprite(ctx, actor);
  });
  $("map").setAttribute(
    "aria-label",
    w.name +
      " after " +
      frame.task.title +
      ". Actor at " +
      w.actor.x +
      ", " +
      w.actor.y +
      ". " +
      (frame.reason ?? frame.task.expected),
  );
}
const verdict = (f) => (f.passed === null ? "Review" : f.passed ? "Pass" : "Fail");
// Emphasis in a recorded answer is inert. Never parse model replies as HTML.
function speech(id, value) {
  const container = $(id);
  container.replaceChildren();
  for (const [i, piece] of value.split(/\*\*([^*\n]+)\*\*/g).entries()) {
    if (i % 2) {
      const strong = document.createElement("strong");
      strong.textContent = piece;
      container.append(strong);
    } else container.append(document.createTextNode(piece));
  }
}
function show(n) {
  index = Math.min(Math.max(0, n), frames.length - 1);
  const frame = frames[index],
    w = frame.world,
    task = frame.task;
  $("prev").disabled = index === 0;
  $("next").disabled = index === frames.length - 1;
  [...$("steps").children].forEach((button, i) => {
    button.classList.toggle("past", i < index);
    button.setAttribute("aria-current", String(i === index));
  });
  $("count").textContent = pad(index + 1) + " / " + frames.length;
  $("turn").textContent = "TURN " + pad(index + 1);
  $("title").textContent = task.title;
  $("question").textContent = task.question;
  const followup = frame.trace?.find(
    (r) => r.event === "advisor.request" && r.data.observation.stage === "continue",
  )?.data.observation.feedback?.[0];
  const nextPlan =
    followup && frame.trace.filter((r) => r.event === "advisor.response")[1]?.data.proposal;
  const revised = followup?.plan && nextPlan?.code && nextPlan.advice;
  speech(
    "advice",
    revised
      ? followup.plan
      : task.advice ||
          frame.partial ||
          frame.output.join("\n") ||
          "See the recorded actions below.",
  );
  $("decision").hidden = !revised;
  $("decisionLabel").textContent =
    followup?.status === "rejected" ? "AFTER REJECTION" : "AFTER INSPECTION";
  speech("decisionText", revised || "");
  $("spoken").hidden = !task.answer || task.answer === task.advice;
  const source = frame.trace?.find((r) => r.event === "actor.answer")?.data.source;
  $("answerLabel").textContent =
    source === "receipt"
      ? "SERVER RECEIPT"
      : frame.status === "Committed"
        ? "NOOA · AFTER EXECUTION"
        : "NOOA · FINAL ANSWER";
  speech("answer", task.answer || "");
  $("resultLabel").textContent = frame.events.length ? "SERVER RESULT" : "OBSERVATION";
  $("resultLabel").classList.toggle(
    "bump",
    !live && frame.events.some((e) => e.outcome === "COLLISION"),
  );
  $("result").textContent = frame.events.length
    ? frame.events
        .filter((e) => e.outcome !== "MOVED" || !frame.events.some((a) => a.outcome === "ARRIVED"))
        .map((e) => e.message)
        .join(" ")
    : task.expected;
  if (live) {
    $("resultLabel").textContent = verdict(frame).toUpperCase();
    $("resultLabel").classList.toggle("fail", frame.passed === false);
    $("result").textContent = frame.reason;
    $("code").textContent =
      (task.code ?? "No executable TypeScript returned.") || "No TypeScript cell needed.";
    $("execution").textContent = frame.execution;
    const ms = frame.trace
      .filter((r) => r.event === "advisor.response")
      .reduce((sum, r) => sum + (r.data.usage?.inference_ms ?? 0), 0);
    $("usage").textContent =
      (ms ? (ms / 1000).toFixed(1) + "s · " : "") +
      (frame.calls > 1 ? frame.calls + " calls · " : "") +
      frame.usage.prompt_tokens +
      " in / " +
      frame.usage.completion_tokens +
      " out";
    $("status").textContent = frame.status;
    $("inspect").innerHTML = "<span>&lt;/&gt;</span> Inspect trace <span>↗</span>";
    for (const [i, button] of [...$("steps").children].entries()) {
      const turn = frames[i];
      button.hidden = !turn;
      $("jump").options[i + 1].disabled = !turn;
      if (!turn) {
        $("jump").options[i + 1].text = pad(i + 1) + " · No completed turn";
        continue;
      }
      button.classList.toggle("fail", turn.passed === false);
      button.title = pad(i + 1) + " · " + turn.task.title + " · " + verdict(turn);
      button.setAttribute("aria-label", button.title);
      $("jump").options[i + 1].text = button.title;
      $("results").children[i].classList.toggle("viewing", i === index);
    }
  }
  $("pos").textContent = "(" + w.actor.x + ", " + w.actor.y + ")";
  $("pack").textContent = w.actor.inventory.map((i) => i.id).join(", ") || "Empty";
  $("weather").textContent = w.name + "  ·  " + w.weather[0] + w.weather.slice(1).toLowerCase();
  $("objective").textContent = w.objective;
  $("hover").textContent = "Select a map square to inspect it.";
  $("jump").value = "";
  map(frame);
  if (index === frames.length - 1) stop();
}
function stop() {
  clearInterval(timer);
  timer = undefined;
  $("auto").innerHTML = "<span>▶︎</span> Play";
}
function jump(n) {
  stop();
  show(n);
}
$("map").onclick = (e) => {
  const bounds = e.currentTarget.getBoundingClientRect(),
    w = frames[index].world;
  const x = Math.floor(((e.clientX - bounds.left) * w.width) / bounds.width),
    y = Math.floor(((e.clientY - bounds.top) * w.height) / bounds.height);
  const names = w.entities
    .filter((i) => i.x === x && i.y === y)
    .map((i) => i.id + " · " + i.kind.toLowerCase() + (i.active ? " (active)" : ""));
  if (w.actor.x === x && w.actor.y === y) names.unshift("Actor");
  $("hover").textContent = "(" + x + ", " + y + ")  " + (names.join(" + ") || "Open ground");
};
$("auto").onclick = () => {
  if (timer) return stop();
  show(index === frames.length - 1 ? 0 : index + 1);
  if (index === frames.length - 1) return;
  $("auto").innerHTML = "<span>Ⅱ</span> Pause";
  timer = setInterval(() => show(index + 1), 5500);
};
$("prev").onclick = () => jump(index - 1);
$("next").onclick = () => jump(index + 1);
$("jump").add(new Option("All turns", ""));
timeline.forEach(({ task }, i) => {
  const button = document.createElement("button");
  button.title = pad(i + 1) + " · " + task.title;
  button.setAttribute("aria-label", button.title);
  button.onclick = () => jump(i);
  $("steps").append(button);
  $("jump").add(new Option(button.title, i));
});
$("jump").onchange = (e) => {
  if (e.target.value !== "") jump(Number(e.target.value));
};
document.addEventListener("keydown", (e) => {
  if ($("detail").open || e.target.tagName === "SELECT") return;
  if (e.key === "ArrowLeft") jump(index - 1);
  if (e.key === "ArrowRight") jump(index + 1);
});
// Present the actual recorded context. Older runs had no field guide or feedback.
function briefing(frame) {
  const requests = frame.trace
    .filter((r) => r.event === "advisor.request")
    .map((r) => r.data.observation);
  const first = requests[0];
  if (!first) return "No recorded briefing.";
  const lines = [];
  if (first.fieldGuide) lines.push("FIELD GUIDE", ...first.fieldGuide, "");
  else lines.push("This run predates the field guide.", "");
  for (const [title, data] of [
    ["Current facts", first.world],
    ["Notes", first.memory],
    ["Recent conversation", first.recent],
    ["Request rules", first.rules],
  ]) {
    if (data && Object.keys(data).length) {
      lines.push(title.toUpperCase());
      for (const [name, value] of Object.entries(data))
        lines.push((Array.isArray(data) ? "" : name + "  ") + JSON.stringify(value));
      lines.push("");
    }
  }
  lines.push("PLAYER", first.question);
  for (const call of requests.slice(1)) {
    const entry = call.feedback?.at(-1);
    if (entry)
      lines.push(
        "",
        "RETURNED TO NOOA BEFORE " + (call.stage === "answer" ? "SPEAKING" : "DECIDING"),
        entry.plan,
        entry.code,
        "",
        entry.status.toUpperCase(),
        entry.evidence,
      );
  }
  if (requests.length === 1) lines.push("", "No follow-up call on this turn.");
  return lines.join("\n");
}
function inspect(tab) {
  const frame = frames[index];
  const json = (x) => JSON.stringify(x, null, 2);
  const parts = live
    ? [
        (frame.task.code ?? "No executable TypeScript returned.") || "No TypeScript cell needed.",
        frame.trace
          .filter((r) => r.event === "graphql.request")
          .map((r) => r.data.query + "\n\n" + json(r.data.variables))
          .join("\n\n"),
        "Expected outcome\n" +
          frame.task.expected +
          "\n\nExecution\n" +
          frame.execution +
          "\n\nReview\n" +
          frame.reason,
        json({ before: frame.before, after: frame.world }),
        json(frame.trace.filter((r) => r.event.startsWith("advisor."))),
        frame.trace.map((r) => JSON.stringify(r)).join("\n"),
        briefing(frame),
      ]
    : [
        frame.task.code + (frame.output.length ? "\n\n// Output\n" + frame.output.join("\n") : ""),
        recording.observe +
          (frame.actions.length
            ? "\n\n" +
              recording.preview +
              "\n\n" +
              recording.play +
              "\n\n# Variables\n" +
              json({ rev: frame.before.revision, actions: frame.actions })
            : ""),
        json({ events: frame.events, output: frame.output }),
        json(frame.world),
      ];
  $("body").textContent = parts[tab];
  $("body").scrollTop = 0;
  document
    .querySelectorAll(".tabs button")
    .forEach((b, i) => b.classList.toggle("active", i === tab));
}
$("inspect").onclick = () => {
  stop();
  $("detailTitle").textContent = pad(index + 1) + " · " + frames[index].task.title;
  inspect(0);
  $("detail").showModal();
};
$("close").onclick = () => $("detail").close();
function selectRun(selected) {
  stop();
  run = selected;
  frames = run.frames;
  [...$("variants").children].forEach((button, i) =>
    button.setAttribute("aria-pressed", String(recording.runs[i] === run)),
  );
  $("totals").textContent =
    run.passed +
    " passed  ·  " +
    (run.failed ?? frames.length - run.passed) +
    " failed" +
    (run.review ? "  ·  " + run.review + " for review" : "") +
    (run.partial ? " · Partial · " + frames.length + " completed" : "");
  $("method").textContent = run.method;
  $("runInfo").textContent =
    (run.gpu ? run.gpu.split(",")[0] + " · " : "") +
    (run.context ? run.context.toLocaleString("en-US") + " context tokens · " : "") +
    run.calls +
    " model calls · " +
    run.complete +
    " complete proposals · " +
    run.commits +
    " committed turns · " +
    run.limit.toLocaleString("en-US") +
    " token limit · " +
    run.inputs.toLocaleString("en-US") +
    " input tokens · " +
    run.outputs.toLocaleString("en-US") +
    " output tokens";
  $("comparison")
    .querySelectorAll("tr")
    .forEach((row, i) => row.classList.toggle("selectedRun", recording.runs[i] === run));
  $("results").replaceChildren();
  for (const [i, f] of frames.entries()) {
    const row = document.createElement("button");
    row.className = verdict(f).toLowerCase();
    for (const text of [pad(i + 1), f.task.title, verdict(f).toUpperCase(), f.reason]) {
      const s = document.createElement("span");
      s.textContent = text;
      row.append(s);
    }
    row.onclick = () => {
      jump(i);
      document.querySelector(".lead").scrollIntoView({ block: "start" });
    };
    $("results").append(row);
  }
  show(index);
}
if (live) {
  document.querySelector(".mode").textContent = (recording.label ?? "Inkling 2 Mini") + " · Replay";
  document.title = (recording.label ?? "Inkling 2 Mini") + " · The Lantern Run";
  for (const id of ["summary", "evidence", "outcomes"]) $(id).hidden = false;
  for (const label of ["Inference", "Full log", "Briefing & feedback"]) {
    const b = document.createElement("button");
    b.textContent = label;
    document.querySelector(".tabs").append(b);
  }
  if (recording.runs[0].seconds != null) {
    $("compare").hidden = false;
    const header = document.createElement("tr");
    for (const title of ["Run", "Pass", "Time", "Out tok", ...timeline.map((_, i) => pad(i + 1))]) {
      const el = document.createElement("th");
      el.textContent = title;
      header.append(el);
    }
    $("comparisonHead").append(header);
    for (const r of recording.runs) {
      const tr = document.createElement("tr");
      for (const value of [
        r.name,
        r.passed + "/" + r.frames.length,
        r.seconds.toFixed(1) + "s",
        r.outputs.toLocaleString("en-US"),
      ]) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      }
      for (const [j, f] of r.frames.entries()) {
        const td = document.createElement("td");
        const b = document.createElement("button");
        b.textContent = f.passed === null ? "○" : f.passed ? "✓" : "×";
        b.className = verdict(f).toLowerCase();
        b.title = r.name + " · " + pad(j + 1) + " " + f.task.title + " · " + verdict(f);
        b.setAttribute("aria-label", b.title);
        b.onclick = () => {
          index = j;
          selectRun(r);
          document.querySelector(".lead").scrollIntoView({ block: "start" });
        };
        td.append(b);
        tr.append(td);
      }
      for (let j = r.frames.length; j < timeline.length; j++) {
        const td = document.createElement("td");
        td.textContent = "–";
        td.title = "No completed turn";
        tr.append(td);
      }
      $("comparison").append(tr);
    }
    $("scoreJump").textContent = "Compare runs ↓";
  }
  $("scoreJump").onclick = () => {
    stop();
    ($("compare").hidden ? $("outcomes") : $("compare")).scrollIntoView();
  };
  for (const r of recording.runs) {
    const button = document.createElement("button");
    button.textContent = r.name;
    button.onclick = () => selectRun(r);
    $("variants").append(button);
  }
  selectRun(run);
}
document.querySelectorAll(".tabs button").forEach((b, i) => (b.onclick = () => inspect(i)));
show(0);
