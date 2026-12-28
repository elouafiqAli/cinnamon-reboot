// Optional, offline comparison workspace. The player owns the active replay and turn.
(() => {
  const { lab, runs } = recording;
  if (!lab || runs.length < 2) return;
  const { profiles, left, right } = lab;
  const pair = [left, right];
  const call = [0, 0];
  let turn = index;
  let tab = "Scores";
  const differences = { Architecture: false, Prompts: false };
  const sides = ["A", "B"];
  const runAt = (side) => runs[pair[side]];
  const profileAt = (side) => profiles[pair[side]];
  const frameAt = (side) => runAt(side).frames[turn];
  const callsAt = (side) => profileAt(side).prompts[turn] ?? [];
  const partial = (r) =>
    Boolean(r.partial || r.frames.length < timeline.length);
  const runLabel = (r) =>
    r.name + (partial(r) && !/\bpartial\b/i.test(r.name) ? " · Partial" : "");
  const actions = (p) => p.actions + "/" + p.actionTotal;
  const inquiries = (p) => p.inquiries + "/" + p.inquiryTotal;
  const sideClass = (side) => (side === 0 ? "bench-a" : "bench-b");
  const badge = (side) =>
    el("span", "bench-badge " + sideClass(side), sides[side]);
  const seconds = (n) => (Number.isFinite(n) ? n.toFixed(1) + " s" : "—");
  const number = (n) => n.toLocaleString("en-US");

  function el(tag, cls, ...children) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.append(...children);
    return node;
  }
  function button(text, cls, handler, label) {
    const b = el("button", cls, text);
    b.type = "button";
    b.onclick = handler;
    if (label) {
      b.setAttribute("aria-label", label);
      b.title = label;
    }
    return b;
  }
  function picker(id, label, items, onChange) {
    const input = el("select");
    input.id = id;
    input.setAttribute("aria-label", label);
    items.forEach((text, i) => input.add(new Option(text, String(i))));
    input.onchange = () => onChange(Number(input.value));
    return input;
  }
  const bench = el("section");
  bench.id = "bench";
  bench.setAttribute("aria-label", "Compare agents");
  const panel = el("div");
  panel.id = "bench-panel";
  panel.hidden = true;
  const toggle = button("", "bench-toggle", () => expand(panel.hidden));
  toggle.id = "bench-toggle";
  toggle.setAttribute("aria-label", "Compare agents");
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-expanded", "false");
  const hint = el(
    "span",
    "bench-hint",
    "Scores, architecture, prompts and outcomes",
  );
  const glyph = el("span", "bench-glyph");
  glyph.setAttribute("aria-hidden", "true");
  toggle.append(
    glyph,
    el("strong", "", "Compare agents"),
    el("span", "bench-count", runs.length + " runs"),
    hint,
    el("span", "bench-caret"),
  );
  bench.append(toggle, panel);
  $("summary").before(bench); // Preserve the summary + timeline sibling relationship.

  function expand(open, scroll = true) {
    stop();
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    hint.textContent = open
      ? "Back to replay"
      : "Scores, architecture, prompts and outcomes";
    if (open) {
      if (turn !== index) call.fill(0);
      turn = index;
      render();
      if (scroll) bench.scrollIntoView({ block: "start" });
    } else {
      toggle.focus({ preventScroll: true });
      document.querySelector(".lead").scrollIntoView({ block: "start" });
    }
  }

  function selectSide(side, choice) {
    if (choice === pair[side]) return;
    if (pair[1 - side] === choice) {
      pair.reverse();
      call.reverse();
    } else {
      pair[side] = choice;
      call[side] = 0;
    }
    render();
  }
  const cards = el("div", "bench-pair");
  const agents = sides.map((name, side) => {
    const input = picker(
      "bench-" + name.toLowerCase(),
      "Agent " + name,
      runs.map(runLabel),
      (i) => selectSide(side, i),
    );
    const score = el("strong", "bench-total");
    const metrics = el("div", "bench-metrics");
    const play = button(
      "Replay " + name + " →",
      "bench-play",
      () => {
        index = turn;
        selectRun(runAt(side));
        expand(false);
      },
      "Replay " + name + " on the selected turn",
    );
    cards.append(
      el(
        "div",
        "bench-card " + sideClass(side),
        el("div", "bench-row", badge(side), input, score),
        el("div", "bench-row", metrics, play),
      ),
    );
    return { input, score, metrics, play };
  });
  const tabs = el("div", "bench-nav");
  const switches = ["Scores", "Architecture", "Prompts", "Outcomes"].map(
    (name) => {
      const b = button(name, "bench-switch", () => {
        tab = name;
        render();
      });
      b.id = "bench-" + name.toLowerCase();
      tabs.append(b);
      return b;
    },
  );
  const swap = button("⇄ Swap A/B", "bench-swap", () => selectSide(0, pair[1]));
  const body = el("div", "bench-body");
  const close = button("Back to replay ↓", "bench-back", () => expand(false));
  panel.append(cards, el("div", "bench-tools", tabs, swap), body, close);

  // Only materialize the visible panel and, for prompts, the two selected calls.
  function render() {
    const active = body.contains(document.activeElement)
      ? document.activeElement.id
      : "";
    agents.forEach(({ input, score, metrics, play }, s) => {
      const r = runAt(s),
        p = profileAt(s);
      input.value = String(pair[s]);
      input.title = runLabel(r);
      score.textContent = r.passed + "/" + r.frames.length;
      metrics.textContent =
        actions(p) +
        " actions · " +
        inquiries(p) +
        " inquiries · " +
        seconds(r.seconds);
      if (partial(r))
        metrics.prepend(el("strong", "bench-partial", "Partial · "));
      play.disabled = !frameAt(s);
      play.title = play.disabled
        ? "No completed turn for this replay"
        : play.getAttribute("aria-label");
    });
    switches.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.textContent === tab)),
    );
    body.replaceChildren();
    if (tab === "Scores") scores();
    else if (tab === "Architecture") architecture();
    else {
      turnControls();
      if (tab === "Prompts") prompts();
      else outcomes();
    }
    if (active) $(active)?.focus({ preventScroll: true });
  }
  function scores() {
    const table = el("table", "bench-scores");
    table.setAttribute("aria-label", "All runs by goals met");
    const heading = el("tr");
    for (const column of [
      "Run",
      "Goals",
      "Actions",
      "Inquiries",
      "Calls",
      "Time",
      "Choose",
    ]) {
      const h = el("th", "", column);
      h.scope = "col";
      heading.append(h);
    }
    const rows = el("tbody");
    table.append(el("thead", "", heading), rows);
    const ranked = runs
      .map((r, i) => i)
      .sort(
        (i, j) =>
          Number(partial(runs[i])) - Number(partial(runs[j])) ||
          runs[j].passed - runs[i].passed,
      );
    for (const i of ranked) {
      const r = runs[i],
        p = profiles[i],
        side = pair.indexOf(i);
      const choice = el("div", "bench-assign");
      sides.forEach((name, s) => {
        const b = button(
          name,
          sideClass(s),
          () => selectSide(s, i),
          "Use " + runLabel(r) + " as " + name,
        );
        b.id = "bench-pick-" + s + "-" + i;
        b.setAttribute("aria-pressed", String(s === side));
        choice.append(b);
      });
      const meter = el("span", "bench-meter", el("span"));
      meter.firstChild.style.width = (100 * r.passed) / r.frames.length + "%";
      const title = el("th", "", runLabel(r));
      if (partial(r)) title.className = "bench-partial";
      title.scope = "row";
      rows.append(
        el(
          "tr",
          side === -1 ? "" : sideClass(side),
          title,
          el(
            "td",
            "",
            el("div", "bench-goals", meter, r.passed + "/" + r.frames.length),
          ),
          el("td", "", actions(p)),
          el("td", "", inquiries(p)),
          el("td", "", String(r.calls)),
          el("td", "", seconds(r.seconds)),
          el("td", "", choice),
        ),
      );
    }
    body.append(
      el(
        "p",
        "bench-note",
        "Choose A or B in any row. Times vary by hardware and provider." +
          (runs.some(partial)
            ? " Partial runs appear last and include only completed turns."
            : ""),
      ),
      table,
    );
    if (recording.extras?.length) {
      body.append(el("p", "bench-note", "Separate experiments use different tasks, grading or agent protocols."));
      for (const { title, html } of recording.extras) {
        const extra = el("details", "bench-extra", el("summary", "", title));
        extra.ontoggle = () => {
          if (!extra.open || extra.querySelector("iframe")) return;
          const view = el("iframe");
          view.title = title;
          view.setAttribute("sandbox", "allow-scripts");
          view.srcdoc = html;
          extra.append(view);
        };
        body.append(extra);
      }
    }
  }

  function differenceBar(label, count) {
    const toggleDiff = button("Differences only", "bench-filter", () => {
      differences[tab] = !differences[tab];
      render();
    });
    toggleDiff.id = "bench-filter";
    toggleDiff.setAttribute("aria-pressed", String(differences[tab]));
    const status = el("span", "bench-match" + (count ? " changed" : ""), label);
    status.setAttribute("role", "status");
    body.append(el("div", "bench-row bench-diffbar", status, toggleDiff));
  }
  function architecture() {
    const fields = new Map();
    sides.forEach((name, s) => {
      const p = profileAt(s);
      for (const [k, v] of [
        ["Advisor", p.family],
        ["Provider", p.provider],
        ["Model ID", p.model],
        ...p.architecture,
      ]) {
        if (!fields.has(k)) fields.set(k, ["", ""]);
        fields.get(k)[s] = v;
      }
    });
    const count = Array.from(fields.values()).filter(
      ([a, b]) => a !== b,
    ).length;
    differenceBar(
      count
        ? count + " of " + fields.size + " fields differ"
        : "Identical architecture settings",
      count,
    );
    for (const [field, [a, b]] of fields) {
      if (differences.Architecture && a === b) continue;
      body.append(
        el(
          "div",
          "bench-fact" + (a === b ? "" : " changed"),
          el("strong", "", field),
          el("div", "", badge(0), el("span", "", a || "—")),
          el("div", "", badge(1), el("span", "", b || "—")),
        ),
      );
    }
  }

  function updateTurn(i) {
    if (turn === i) return;
    turn = i;
    call.fill(0);
    if (!panel.hidden) render();
  }
  // Keep all tasks reachable even while the replay below shows a shorter run.
  // Leave that replay in place until a recorded turn or another run is selected.
  function choose(i) {
    if (i < 0 || i >= timeline.length) return;
    if (i < frames.length) jump(i);
    else stop();
    updateTurn(i);
  }
  // Covers the existing arrow keys, play timer, score matrix and turn picker.
  new MutationObserver(() => updateTurn(index)).observe($("count"), {
    childList: true,
  });
  panel.addEventListener("keydown", (e) => {
    if (e.target.tagName === "SELECT" || !["Outcomes", "Prompts"].includes(tab))
      return;
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.stopPropagation();
    e.preventDefault();
    choose(turn + (e.key === "ArrowRight" ? 1 : -1));
  });
  function turnControls() {
    const prev = button(
      "←",
      "",
      () => choose(turn - 1),
      "Previous comparison turn",
    );
    const next = button(
      "→",
      "",
      () => choose(turn + 1),
      "Next comparison turn",
    );
    prev.id = "bench-prev";
    next.id = "bench-next";
    prev.disabled = turn === 0;
    next.disabled = turn >= timeline.length - 1;
    const input = picker(
      "bench-turn",
      "Comparison turn",
      timeline.map((f, i) => pad(i + 1) + " · " + f.task.title),
      choose,
    );
    input.value = String(turn);
    body.append(
      el(
        "div",
        "bench-turn",
        el("div", "bench-turn-nav", prev, input, next),
        el("p", "", timeline[turn].task.question),
      ),
    );
  }

  function outcomes() {
    const shared = Math.min(runAt(0).frames.length, runAt(1).frames.length);
    const disagreements = [];
    for (let i = 0; i < shared; i++)
      if (runAt(0).frames[i].passed !== runAt(1).frames[i].passed)
        disagreements.push(i);
    const coverage =
      shared + (shared < timeline.length ? " shared turns" : " turns");
    const summary = el(
      "span",
      "bench-match" + (disagreements.length ? " changed" : ""),
      disagreements.length
        ? "Verdicts differ on " + disagreements.length + " of " + coverage
        : "Verdicts match on all " + coverage,
    );
    const bar = el("div", "bench-row bench-outcome-bar", summary);
    if (disagreements.length) {
      const skip = button("Next difference →", "", () => {
        choose(disagreements.find((i) => i > turn) ?? disagreements[0]);
      });
      skip.id = "bench-next-difference";
      bar.append(skip);
    }
    body.append(bar);
    const grid = el("div", "bench-pair");
    sides.forEach((name, s) => {
      const f = frameAt(s);
      if (!f) {
        grid.append(
          el(
            "div",
            "bench-result " + sideClass(s),
            el(
              "div",
              "bench-row",
              badge(s),
              el("strong", "bench-partial", "No completed turn"),
            ),
            el(
              "p",
              "bench-note",
              "This partial run ends at turn " + runAt(s).frames.length + ".",
            ),
          ),
        );
        return;
      }
      const label = verdict(f);
      const card = el(
        "div",
        "bench-result " + sideClass(s),
        el(
          "div",
          "bench-row",
          badge(s),
          el("span", "bench-verdict " + label.toLowerCase(), label),
          el(
            "span",
            "bench-small",
            f.status + " · " + f.calls + (f.calls === 1 ? " call" : " calls"),
          ),
        ),
        el("p", "", f.reason),
      );
      const actor = f.world.actor;
      const pack = actor.inventory.map((i) => i.id).join(", ") || "empty";
      card.append(
        el(
          "div",
          "bench-small",
          "Position (" + actor.x + "," + actor.y + ") · Pack " + pack,
        ),
      );
      const line = (label, text) => {
        if (text) card.append(el("h4", "", label), el("p", "", text));
      };
      line(f.task.answer ? "Plan" : "Nooa", f.task.advice);
      line(
        f.answerSource === "receipt" ? "Server receipt" : "Final answer",
        f.task.answer,
      );
      for (const [label, text] of [
        ["TypeScript", f.task.code],
        ["Execution log", f.execution],
      ]) {
        if (text)
          card.append(
            el("details", "", el("summary", "", label), el("pre", "", text)),
          );
      }
      grid.append(card);
    });
    body.append(grid);
  }

  // Align matching roles, preferring exact messages. An extra tool result should
  // not mark every subsequent exchange as changed. Reuse the alignment for lines.
  function align(a, b, weight) {
    const n = a.length,
      m = b.length;
    const rows = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--) {
        rows[i][j] = Math.max(
          rows[i + 1][j],
          rows[i][j + 1],
          rows[i + 1][j + 1] + weight(a[i], b[j]),
        );
      }
    const pairs = [];
    let i = 0,
      j = 0;
    while (i < n || j < m) {
      const w = i < n && j < m ? weight(a[i], b[j]) : 0;
      if (w && rows[i][j] === w + rows[i + 1][j + 1])
        pairs.push([a[i++], b[j++]]);
      else if (j === m || (i < n && rows[i + 1][j] >= rows[i][j + 1]))
        pairs.push([a[i++], null]);
      else pairs.push([null, b[j++]]);
    }
    return pairs;
  }
  function annotated(a, b, focus) {
    // Bound work on unusually long inputs. Fall back to whole lines, then blocks.
    const tokens = (t) =>
      t.match(/[\p{L}\p{N}_]+|[ \t]+|[^\p{L}\p{N}_ \t]/gu) ?? [];
    const lines = (t) => t.match(/[^\n]*\n|[^\n]+$/g) ?? [];
    let x = tokens(a),
      y = tokens(b);
    if (x.length * y.length > 500000) {
      x = lines(a);
      y = lines(b);
    }
    if (x.length * y.length > 500000) {
      x = [a];
      y = [b];
    }
    const parts = [
      document.createDocumentFragment(),
      document.createDocumentFragment(),
    ];
    let changed = false,
      buffers = ["", ""];
    function flush() {
      buffers.forEach((text, s) => {
        if (!text) return;
        if (changed) parts[s].append(el("mark", "", text));
        else if (focus && text.length > 128)
          parts[s].append(
            text.slice(0, 48),
            el("span", "bench-skip", " … "),
            text.slice(-48),
          );
        else parts[s].append(text);
      });
      buffers = ["", ""];
    }
    for (const [u, v] of align(x, y, (i, j) => Number(i === j))) {
      if ((u !== v) !== changed) {
        flush();
        changed = !changed;
      }
      buffers[0] += u ?? "";
      buffers[1] += v ?? "";
    }
    flush();
    return parts;
  }
  async function copyMessages(b, messages) {
    const text = JSON.stringify(messages, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      b.textContent = "Copied";
    } catch {
      const area = el("textarea", "bench-copy-text");
      area.value = text;
      bench.append(area);
      area.select();
      let success = false;
      try {
        success = document.execCommand("copy");
      } catch {
        /* Clipboard unavailable in this viewer. */
      }
      area.remove();
      b.focus({ preventScroll: true });
      b.textContent = success ? "Copied" : "Copy blocked";
    }
    setTimeout(() => {
      b.textContent = "Copy";
    }, 1800);
  }
  function prompts() {
    const controls = el("div", "bench-pair");
    const messages = sides.map((name, s) => {
      const calls = callsAt(s);
      const choices = calls.map((c, i) => "Call " + (i + 1) + " · " + c.stage);
      const pick = picker(
        "bench-call-" + name.toLowerCase(),
        "Call for " + name,
        choices,
        (k) => {
          call[s] = k;
          render();
        },
      );
      const current = calls[call[s]]?.messages;
      if (!calls.length)
        pick.add(
          new Option(
            frameAt(s) ? "No input recorded" : "No completed turn",
            "0",
          ),
        );
      pick.value = String(call[s]);
      pick.disabled = !calls.length;
      const copy = button(
        "Copy",
        "bench-copy",
        (e) => copyMessages(e.currentTarget, current),
        "Copy input messages for " + name,
      );
      copy.disabled = !current?.length;
      const source = profileAt(s).architecture.find(
        ([label]) => label === "Prompt source",
      )?.[1];
      const box = el(
        "div",
        "",
        el("div", "bench-row bench-call", badge(s), pick, copy),
      );
      const usage = frameAt(s)?.trace.filter(
        (e) => e.event === "advisor.response",
      )[call[s]]?.data.usage;
      const size = usage?.prompt_tokens
        ? number(usage.prompt_tokens) + " input tokens · "
        : "";
      if (source) box.append(el("div", "bench-source", size + source));
      controls.append(box);
      return current ?? [];
    });
    body.append(controls);
    if (messages.some((m) => !m.length)) {
      body.append(
        el(
          "p",
          "bench-note",
          "Comparison unavailable. Both calls need input messages.",
        ),
      );
      const grid = el("div", "bench-pair");
      messages.forEach((list, s) => {
        const card = el("div", "bench-result " + sideClass(s), badge(s));
        if (!list.length)
          card.append(
            el(
              "p",
              "bench-note",
              frameAt(s)
                ? "No input recorded."
                : "This partial run ends at turn " +
                    runAt(s).frames.length +
                    ".",
            ),
          );
        for (const msg of list)
          card.append(el("h4", "", msg.role), el("pre", "", msg.content));
        grid.append(card);
      });
      body.append(grid);
      return;
    }
    const pairs = align(messages[0], messages[1], (a, b) =>
      a.role !== b.role ? 0 : a.content === b.content ? 16 : 1,
    );
    const changes = pairs.filter(([a, b]) => a?.content !== b?.content).length;
    differenceBar(
      changes
        ? "Inputs differ · " + changes + " of " + pairs.length + " rows changed"
        : "Identical inputs · " +
            pairs.length +
            (pairs.length === 1 ? " message" : " messages"),
      changes,
    );
    const viewer = el("div", "bench-messages");
    viewer.tabIndex = 0;
    viewer.setAttribute("aria-label", "Input messages");
    const focus = differences.Prompts;
    for (const [a, b] of pairs) {
      const same = a?.content === b?.content;
      if (focus && same) continue;
      const parts =
        !a || !b || same
          ? [a?.content, b?.content]
          : annotated(a.content, b.content, focus);
      const row = el("div", "bench-message");
      [a, b].forEach((msg, s) => {
        const tag = same ? "Same" : !a ? "Only B" : !b ? "Only A" : "Changed";
        const heading = el(
          "h4",
          "",
          badge(s),
          msg?.role ?? "—",
          el("span", "bench-state", tag),
        );
        const block = msg
          ? el("pre", "", parts[s])
          : el("p", "bench-note", "No matching message.");
        row.append(
          el("div", sideClass(s) + (same ? "" : " changed"), heading, block),
        );
      });
      viewer.append(row);
    }
    if (viewer.childElementCount) body.append(viewer);
  }
  if (recording.extras) expand(true, false);
})();
