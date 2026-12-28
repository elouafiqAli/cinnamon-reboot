import { scopedProtocol } from "./protocol.ts";
import { briefSmall, DropRecords, smallReceipt } from "./inkling.ts";
import { context, type Feedback, type Observation } from "./context.ts";
import type { GridClient } from "./client.ts";
import { ReplyFormatError, type Advisor, type Exchange, type Proposal } from "./advisor.ts";
import { cascadeRules, checkCascadeScope, wantsMarker } from "./cascade.ts";
import { cell, type Memory } from "./cell.ts";
import { log, errorText } from "./log.ts";
import type { Turn, World } from "./world.ts";

type Cell = Awaited<ReturnType<typeof cell>>;
export type Plan = {
  question: string;
  proposal: Proposal;
  before: World;
  preview: Turn;
  cell: Cell;
  observation?: Observation;
  feedback: Feedback[];
  lastCellOutput: string;
};

function evidence(proposal: Proposal, status: Feedback["status"], text: string): Feedback {
  return {
    plan: proposal.advice.slice(0, 600),
    code: proposal.code.slice(0, 1400),
    status,
    evidence: text.slice(0, 2000),
  };
}
function runtimeOutput(result: Cell) {
  // Preserve full values for the terminal and log. Keep a broad print from
  // crowding out the next lookup or the result of the current cell.
  const lines = result.output.map((line) => {
    if (line.length > 320) {
      try {
        const value = JSON.parse(line);
        if (Array.isArray(value) && value.every((v) => v?.kind && v?.id))
          line = JSON.stringify(value.map((v) => [v.id, v.kind, v.x, v.y, v.active]));
      } catch {
        // Printed text is also allowed.
      }
    }
    return "Snapshot output · " + (line.length > 480 ? line.slice(0, 470) + "… [cut]" : line);
  });
  return [result.trace[0], ...lines, ...result.trace.slice(1)].join("\n");
}

// A walk ending on a collectible does not put it in the pack. Catch an
// incomplete, explicit pickup request while the entire turn is still reversible.
function checkPickup(question: string, actions: Cell["actions"], preview: Turn) {
  if (!actions.length || !actions.every((a) => a.verb === "GOTO" || a.verb === "MOVE")) return;
  if (
    !/\b(?:pick\s+up|pick\s+(?:it|them)\s+up|collect|fetch)\b/i.test(question) ||
    /\b(?:without|never|avoid|before|don[’']t|do not|no need to|whether|if|until)\b/i.test(question)
  )
    return;
  const { actor, entities } = preview.world;
  const item = entities.find(
    (e) => e.x === actor.x && e.y === actor.y && (e.kind === "ITEM" || e.kind === "KEY"),
  );
  if (!item) return;
  throw Error(
    "Movement alone would reach (" +
      actor.x +
      "," +
      actor.y +
      ") but leave " +
      item.id +
      " on the ground. No steps ran. Submit the complete walk and pickup(id) in one cell. " +
      "Check the requested item against the object on that tile.",
  );
}

export function receiptText(before: World, receipt: Turn, question: string, small = false) {
  const w = receipt.world;
  const previous = new Map(before.entities.map((e) => [e.id, e]));
  const changes = w.entities.filter(
    (e) => JSON.stringify(previous.get(e.id)) !== JSON.stringify(e),
  );
  const gone = before.entities.filter((e) => !w.entities.some((now) => now.id === e.id));
  const lines = [
    "Confirmed by Griswold · r" + before.revision + " → r" + w.revision,
    "Position (" +
      w.actor.x +
      "," +
      w.actor.y +
      ") · pack " +
      (w.actor.inventory.map((i) => i.id).join(", ") || "empty"),
    ...(small
      ? smallReceipt(w, receipt)
      : [
          w.weather + " · " + w.objective,
          ...receipt.events.map((e) => e.outcome + " · " + e.message),
        ]),
    ...changes.map((e) => "Changed · " + JSON.stringify(e)),
    ...gone.map((e) => "Removed from ground · " + e.id),
  ];
  if (!receipt.events.length) lines.push("No world changes.");
  if (/\b(map|delivery|parcel|light|beacon|gate|pass|lit)\b/i.test(question)) {
    for (const e of w.entities
      .filter((e) => ["BEACON", "GATE", "ITEM"].includes(e.kind))
      .slice(0, 8))
      lines.push(
        e.id +
          " at (" +
          e.x +
          "," +
          e.y +
          ") " +
          (e.kind === "BEACON"
            ? e.active
              ? "lit"
              : "unlit"
            : e.kind === "GATE"
              ? e.active
                ? "open"
                : "closed"
              : e.kind),
      );
  }
  return lines.join("\n");
}

export class Actor {
  grid: GridClient;
  advisor: Advisor;
  memory: Memory = {};
  history: Exchange[] = [];
  pending?: Plan;
  lastAnswer = "";
  private readonly scoped: boolean;
  private readonly drops?: DropRecords;
  private readonly locationChecks: boolean;
  constructor(
    grid: GridClient,
    advisor: Advisor,
    scoped = Boolean(scopedProtocol()),
    locationChecks = scopedProtocol() !== undefined && scopedProtocol() !== "cascade-v2",
    small = scopedProtocol()?.startsWith("inkling-") ?? false,
  ) {
    this.scoped = scoped;
    if (small) this.drops = new DropRecords();
    this.locationChecks = locationChecks;
    this.grid = grid;
    this.advisor = advisor;
  }

  private async report(obs: Observation, feedback: Feedback[], fallback: string) {
    try {
      const request = { ...obs, stage: "answer" as const, feedback };
      let reply;
      try {
        reply = await this.advisor.advise(request);
      } catch (error) {
        if (!this.scoped || !(error instanceof ReplyFormatError)) throw error;
        // Reporting is speech-only. A retry has no path back into preview or play.
        reply = await this.advisor.advise({ ...request, retry: true });
      }
      if (reply.code || reply.again || !reply.advice.trim())
        throw Error("Expected a spoken answer.");
      log("actor.answer", { answer: reply.advice, source: "advisor" });
      return reply.advice;
    } catch (e) {
      // A failed report can never cause an accepted write to run a second time.
      log("actor.answer", {
        answer: fallback,
        source: "receipt",
        error: errorText(e),
      });
      return fallback;
    }
  }

  async plan(question: string, options: { script?: Proposal; code?: string } = {}): Promise<Plan> {
    this.cancel();
    this.lastAnswer = "";
    const obs: Observation | undefined =
      options.code === undefined
        ? await context(this.grid, question, this.memory, this.history)
        : undefined;
    const live = obs && !options.script ? obs : undefined;
    const scoped = this.scoped && live;
    const markHere = scoped && this.locationChecks && wantsMarker(question);
    const before = obs ? await this.grid.snapshot(obs.world.revision) : await this.grid.observe();
    let requireRoute = false;
    if (scoped) {
      if (markHere)
        scoped.rules.push(
          "Marking your current position is authorized. Save the current coordinates in memory.home in a ts cell now. A note needs no map object.",
        );
      const scope = cascadeRules(question);
      scoped.readOnly ||= scope.readOnly;
      scoped.displayMap = scope.map;
      scoped.rules.push(...scope.rules);
      if (this.drops) requireRoute = briefSmall(scoped, before, this.drops, scope.measureHome);
    }
    let proposal: Proposal = {
      advice: "Actor’s TypeScript cell",
      code: options.code ?? "",
    };
    const feedback: Feedback[] = [];
    let first: Cell | undefined;
    for (let i = 0; i < 2; i++) {
      if (obs) {
        try {
          proposal = await this.advisor.advise(
            {
              ...obs,
              stage: i ? "continue" : "plan",
              ...(i
                ? {
                    feedback: [...feedback],
                    inspection: first?.output.join("\n").slice(0, 600),
                    finalCell: true,
                  }
                : {}),
            },
            options.script,
          );
        } catch (error) {
          if (!scoped || i || !(error instanceof ReplyFormatError)) throw error;
          const reason =
            "Nothing executed. Give one short sentence and ONE complete fenced ts " +
            "block for all requested actions. No extra blocks or simulated results. " +
            "For a status inquiry answer in plain words only.";
          feedback.push(evidence({ advice: "", code: "" }, "rejected", reason));
          log("actor.rejected", { question, result: reason });
          continue;
        }
      }
      let invalidInspection = false;
      try {
        if (i && proposal.again) {
          invalidInspection = true;
          throw Error("Only one inspection is allowed.");
        }
        const result = await cell(proposal.code, before, first?.memory ?? this.memory);
        if (
          proposal.again &&
          (!live || result.actions.length || (!result.output.length && result.trace.length <= 2))
        ) {
          invalidInspection = true;
          throw Error("A follow-up requires a live, read-only inspection with output.");
        }
        if (scoped) {
          checkCascadeScope(question, result, before, this.memory);
          if (requireRoute && !result.checks.length && !first?.checks.length)
            throw Error(
              "Missing route evidence. Use checkRoute(memory.home.x, memory.home.y) before reporting.",
            );
          if (markHere) {
            const home = result.memory.home;
            if (
              !home ||
              typeof home !== "object" ||
              !("x" in home) ||
              !("y" in home) ||
              home.x !== before.actor.x ||
              home.y !== before.actor.y
            )
              throw Error(
                "The player requested a location marker. Store this position in memory.home as {x,y}.",
              );
          }
          if (
            !i &&
            !proposal.code.trim() &&
            !scoped.readOnly &&
            /\b(?:i['’]ll|i will|let me|i['’]m going to)\b/i.test(proposal.advice)
          )
            throw Error(
              "A spoken plan cannot change the world. Submit the requested TypeScript now.",
            );
        }
        if (obs?.readOnly && result.actions.length)
          throw Error(
            "This is a read-only inquiry. Use checkRoute(x,y) to inspect a route without moving.",
          );
        if (live && !i && proposal.code.trim() && !result.actions.length) {
          first = result;
          feedback.push(evidence(proposal, "observed", runtimeOutput(result)));
          log("actor.inspect", {
            proposal,
            output: result.output,
            trace: result.trace,
          });
          continue;
        }
        if (!proposal.advice.trim() && !proposal.code.trim() && !result.actions.length)
          throw Error("No answer or action was produced.");
        const preview = result.actions.length
          ? await this.grid.preview(before.revision, result.actions)
          : { world: before, events: [] };
        if (
          scoped &&
          preview.events.some((event) => event.outcome === "LIT") &&
          /beacon/i.test(before.objective) &&
          preview.world.objective === before.objective
        )
          throw Error(
            "Lighting completes the current objective. Include the next objective in this cell.",
          );
        if (live) checkPickup(question, result.actions, preview);
        const lastCellOutput = runtimeOutput(result);
        if (first) {
          result.output = [...first.output, ...result.output];
          result.trace = [...first.trace, "After inspection", ...result.trace];
        }
        this.pending = {
          question,
          proposal,
          before,
          preview,
          cell: result,
          observation: live,
          feedback,
          lastCellOutput,
        };
        log("actor.preview", this.pending);
        return this.pending;
      } catch (error) {
        const reason = "Rejected before commit: " + errorText(error).slice(0, 450);
        log("actor.rejected", { question, proposal, result: reason });
        feedback.push(evidence(proposal, "rejected", reason));
        if (live && !i && !invalidInspection && !/Stale|fetch failed|timed out|abort/i.test(reason))
          continue;
        if (live && !invalidInspection)
          this.lastAnswer = await this.report(
            live,
            feedback,
            "I couldn't complete that. " + reason,
          );
        if (obs)
          this.history.push({
            question,
            summary: reason.slice(0, 180),
            plan: proposal.advice.slice(0, 160),
            answer: this.lastAnswer.slice(0, 180),
          });
        throw error;
      }
    }
    throw Error("No final proposal.");
  }

  cancel() {
    if (this.pending) log("actor.cancel", { question: this.pending.question });
    this.pending = undefined;
  }

  async execute(): Promise<Turn> {
    const plan = this.pending;
    if (!plan) throw Error("No pending plan.");
    this.pending = undefined;
    const { before, cell: result, proposal, question, feedback, observation } = plan;
    let receipt: Turn;
    if (result.actions.length) {
      receipt = await this.grid.play(before.revision, result.actions);
    } else {
      if ((await this.grid.revision()) !== before.revision)
        throw Error("Stale observation. Ask again.");
      receipt = { world: before, events: [] };
    }
    this.memory = result.memory;
    if (observation?.displayMap) {
      // Maps come from the confirmed GraphQL snapshot. No generated diagram is executed.
      const rows = receipt.world.map.join("\n");
      if (!result.output.includes(rows)) result.output.push(rows);
      log("actor.map", {
        revision: receipt.world.revision,
        rows: receipt.world.map,
      });
    }
    this.drops?.accept(receipt);
    const confirmed = receiptText(before, receipt, question, Boolean(this.drops));
    const important = receipt.events.filter((e) => e.outcome !== "MOVED");
    const summary = (important.length ? important : receipt.events.slice(-1))
      .map((e) => e.message)
      .join(" ");
    const fallback = summary || result.output.join(" ") || confirmed;
    const status = result.actions.length ? "committed" : "observed";
    log("actor.receipt", {
      status,
      confirmed,
      trace: result.trace,
      output: result.output,
    });
    let answer = proposal.advice || fallback;
    if (observation && proposal.code.trim()) {
      const final = evidence(
        proposal,
        status,
        confirmed.slice(0, 1100) +
          "\nCell observations before execution\n" +
          plan.lastCellOutput.slice(0, 850),
      );
      answer = await this.report(observation, [...feedback, final], fallback);
    }
    this.lastAnswer = answer;
    const intent = feedback[0]?.plan || proposal.advice;
    this.history.push({
      question,
      summary: (summary || "No world change").slice(0, 180),
      plan: intent.slice(0, 160),
      answer: answer.slice(0, 200),
    });
    log("actor.complete", {
      question,
      proposal,
      output: result.output,
      receipt,
      answer,
    });
    return receipt;
  }
}
