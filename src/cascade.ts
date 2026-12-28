import type { cell, Memory } from "./cell.ts";
import type { World } from "./world.ts";

type Proposal = Pick<Awaited<ReturnType<typeof cell>>, "actions" | "checks">;

// Separate requests from prohibitions and deferred errands. The world's current
// objective is context, never permission to add an action to this turn.
function intent(question: string) {
  const text = question.toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ").trim();
  const clauses = text.split(/[.!?;]|,(?!\d)|\b(?:and|but|then)\b/);
  const active = clauses
    .filter((s) => !/\b(?:later|not yet|don't|do not|never)\b/.test(s))
    .map((s) => s.trim().replace(/^(?:(?:can|could|would|will) you |please |go ahead )+/, ""))
    .filter(Boolean);
  const pickup = /^(?:pick (?:\w+ )?up|collect|fetch|grab|stow|pack)\b/;
  const move = /^(?:go|move|walk|step|head|cross|return|guide|take|get|try)\b/;
  const collect = active.find((s) => pickup.test(s));
  const travel = active.some((s) => move.test(s));
  const other = active.some((s) =>
    /^(?:light|ignite|activate|unlock|open|use|spend|drop|deliver|place|add|create|update|set|clear|bring|put|mark)\b/.test(
      s,
    ),
  );
  const map =
    /\bmap\b/.test(text) &&
    (!other || /\b(?:show|display|print|read|see|give|view|draw|report|check)\b/.test(text));
  const route = /\b(?:route|path|way)\b/.test(text);
  const home =
    route &&
    /\b(?:home|camp|(?:route|path|way) back(?! to\b)|return (?:route|path))\b/.test(text) &&
    !/\bfrom (?:our |the )?(?:home|camp)\b/.test(text);
  const status =
    /\b(?:wait|stay put|stay here|hold position|stop before|without moving|don't move|do not move|before (?:we|i) (?:leave|move)|inventory|carrying|pack|status|confirm|inspect|check|report|spot)\b/.test(
      text,
    ) || /^(?:is|are|did|how many|what|where)\b/.test(text);
  const readOnly = !collect && !travel && !other && (status || map || route);
  const single =
    collect &&
    !active
      .slice(active.indexOf(collect) + 1)
      .some((s) => pickup.test(s) || move.test(s) || /^(?:the |a |an )\w+$/.test(s));
  const pickupOnly = Boolean(
    single && !other && !/\b(?:return|back|both|all|afterwards)\b/.test(text),
  );
  const approach =
    travel && !collect && !other && /\b(?:stop|wait|first|later|before)\b/.test(text);
  const fuel = /\b(?:wick|beacon fuel)\b/.test(collect ?? active.join(" "));
  return { text, collect, readOnly, map, home, pickupOnly, approach, fuel };
}

// A current-position bookmark is a session note. Creating map items is a separate operation.
export function wantsMarker(question: string): boolean {
  return (
    /\b(?:mark|save|remember|record|bookmark)\s+(?:(?:our|the|this|my|current)\s+)*(?:spot|location|position|coordinates|campsite|where we are)\b/i.test(
      question,
    ) &&
    !/\b(?:do not|don['’]t|never|without)\s+(?:mark|save|remember|record|bookmark)/i.test(question)
  );
}

export function cascadeRules(question: string) {
  const { readOnly, map, home, pickupOnly, approach, fuel } = intent(question);
  const rules: string[] = [];
  if (readOnly) rules.push("Observe and answer. Leave the world unchanged.");
  if (map) rules.push("Answer in words. The terminal displays the server map.");
  if (home) rules.push("Use memory.home as the destination for a route back to camp.");
  if (fuel)
    rules.push('Beacon fuel is one ITEM with the exact ID "wick". A cache is the item itself.');
  if (pickupOnly)
    rules.push("Walk to the requested item, pick it up and stop. Keep it in the pack.");
  if (approach)
    rules.push("Stop at the requested point. Leave interactions for the next instruction.");
  const measureHome =
    home &&
    /\b(?:check|measure|inspect|verify|calculate|find|test)\b/.test(question.toLowerCase()) &&
    !/\b(?:do not|don['’]t|never|without)\s+(?:check|measure|inspect|verify|calculate|find|test)/i.test(
      question,
    );
  return { readOnly, map, rules, measureHome };
}

export function checkCascadeScope(
  question: string,
  { actions, checks }: Proposal,
  before: World,
  memory: Memory,
): void {
  const { text, collect, readOnly, home, pickupOnly, approach, fuel } = intent(question);
  if (readOnly && actions.length)
    throw Error("Read-only request. Inspect the snapshot without actions.");
  const target = memory.home;
  if (
    home &&
    checks.length &&
    target &&
    typeof target === "object" &&
    "x" in target &&
    "y" in target &&
    Number.isInteger(target.x) &&
    Number.isInteger(target.y) &&
    !checks.some((p) => p.x === target.x && p.y === target.y)
  )
    throw Error("The route misses the saved camp. Check memory.home.x and memory.home.y.");

  let collected = false;
  for (const action of actions) {
    const travel = action.verb === "MOVE" || action.verb === "GOTO";
    if (approach && !travel)
      throw Error("The player asked to stop first. Only travel is requested.");
    if (pickupOnly && (collected || (!travel && action.verb !== "PICKUP")))
      throw Error("Only travel to the item and pick it up. End the turn at pickup.");
    if (
      action.verb === "UNLOCK" &&
      /\b(?:don't|do not|never|without) (?:spend|use|unlock)/.test(text)
    )
      throw Error("Unlocking spends a key. The player asked to keep it.");
    if (
      action.verb === "LIGHT" &&
      /\b(?:don't|do not|never|without) (?:light|ignite|activate)/.test(text)
    )
      throw Error("The player asked to leave the beacon unlit.");
    if (
      fuel &&
      action.verb === "CREATE" &&
      action.kind === "ITEM" &&
      action.id !== "wick" &&
      !actions.some((a) => a.verb === "CREATE" && a.kind === "ITEM" && a.id === "wick")
    )
      throw Error('Beacon fuel needs the exact item ID "wick".');
    if (action.verb !== "PICKUP") continue;
    collected = true;
    if (fuel && pickupOnly && action.id !== "wick") throw Error('The fuel item is named "wick".');
    if (pickupOnly && collect) {
      const words = collect.split(/[^a-z0-9-]+/);
      const named = before.entities.filter(
        (e) =>
          (e.kind === "ITEM" || e.kind === "KEY") &&
          (words.includes(e.id) || (e.kind === "KEY" && words.includes("key"))),
      );
      if (named.length === 1 && named[0]!.id !== action.id)
        throw Error("Pick up only the item the player named.");
    }
  }
}
