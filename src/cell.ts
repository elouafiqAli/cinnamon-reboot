import ts from "typescript";
import { getQuickJS, shouldInterruptAfterDeadline } from "quickjs-emscripten";
import { z } from "zod";
import { actionsSchema, route, type World } from "./world.ts";
import { log } from "./log.ts";

const resultSchema = z.strictObject({
  actions: actionsSchema,
  checks: z.array(z.strictObject({ x: z.int(), y: z.int() })).max(4),
  trace: z.array(z.string()).max(32),
  output: z.array(z.string()).max(32),
  memory: z.record(z.string(), z.unknown()),
});
export type Memory = Record<string, unknown>;

function boundNames(binding: ts.BindingName): string[] {
  if (ts.isIdentifier(binding)) return [binding.text];
  return binding.elements.flatMap((item) =>
    ts.isOmittedExpression(item) ? [] : boundNames(item.name),
  );
}

// No bridge into Node. The guest returns a JSON proposal, never a GraphQL document.
export async function cell(code: string, world: World, memory: Memory = {}) {
  log("cell.start", { code, memory, revision: world.revision });
  if (code.length > 4096) throw Error("Cell exceeds 4096 characters.");
  // Echo a final expression just like a REPL. Execute it only once.
  const parsed = ts.createSourceFile("cell.ts", code, ts.ScriptTarget.ES2022, true);
  const tail = parsed.statements.at(-1);
  let body =
    tail && ts.isExpressionStatement(tail)
      ? code.slice(0, tail.getStart(parsed)) + "return (" + tail.expression.getText(parsed) + ");"
      : code;
  // Insert observations from the end so offsets in the original source stay valid.
  // No expression is evaluated twice. Keep the observer out of the user's bindings.
  let observe = "__gridObserve";
  while (code.includes(observe)) observe += "_";
  for (const stmt of [...parsed.statements].reverse()) {
    if (ts.isIfStatement(stmt)) {
      const condition = stmt.expression;
      const label = "if " + condition.getText(parsed).slice(0, 80);
      body =
        body.slice(0, condition.getStart(parsed)) +
        observe +
        "(" +
        JSON.stringify(label) +
        ",(" +
        condition.getText(parsed) +
        "))" +
        body.slice(condition.end);
      continue;
    }
    if (!ts.isVariableStatement(stmt)) continue;
    const trace = stmt.declarationList.declarations
      .flatMap((decl) => (decl.initializer ? boundNames(decl.name) : []))
      .map((name) => ";" + observe + "(" + JSON.stringify(name) + "," + name + ");")
      .join("");
    body = body.slice(0, stmt.end) + trace + body.slice(stmt.end);
  }
  // Supply small, inert values to QuickJS. No host callbacks are exposed.
  const paths: Record<string, unknown> = {};
  if (code.includes("checkRoute")) {
    for (let x = 0; x < world.width; x++)
      for (let y = 0; y < world.height; y++) {
        try {
          const steps = route(world, { x, y });
          paths[x + "," + y] = { to: { x, y }, reachable: true, distance: steps.length, steps };
        } catch {
          /* Missing routes are reported as unreachable. */
        }
      }
  }
  const source = `
    (() => {
      "use strict";
      const {world, memory} = JSON.parse(${JSON.stringify(JSON.stringify({ world, memory }))});
      const paths = JSON.parse(${JSON.stringify(JSON.stringify(paths))});
      const actions = [], output = [], checks = [], trace = [];
      const record = (key,value) => {
        if (trace.length>=16 || typeof value==="function") return value;
        let text;
        try { text = JSON.stringify(value) ?? "undefined"; }
        catch { text = "[not serializable]"; }
        const line = (key + " → " + text).slice(0,320);
        if (!trace.includes(line)) trace.push(line);
        return value;
      };
      const ${observe} = record;
      const queue = action => {actions.push(action);};
      const say = value => {output.push(typeof value === 'string' ? value : JSON.stringify(value) ?? 'undefined');};
      const print = (...values) => values.forEach(say);
      const findEntity = id => record("entity("+id+")",world.entities.find(e=>e.id===id)??null);
      const tile = (x,y) => record("tile("+x+","+y+")",{
        x,y,inside:x>=0&&y>=0&&x<world.width&&y<world.height,
        actor:world.actor.x===x&&world.actor.y===y,
        occupant:world.entities.find(e=>e.x===x&&e.y===y)??null
      });
      const entity = id => {
        const e = findEntity(id);
        if (!e) throw Error("Unknown entity " + id);
        return e;
      };
      const move = direction => queue({verb:"MOVE",direction});
      const goTo = (x,y) => queue({verb:"GOTO",x,y});
      const checkRoute = (x,y) => {
        checks.push({x,y});
        return paths[x+","+y] ?? {to:{x,y},reachable:false};
      };
      const cross = gateId => {
        const gate = entity(gateId);
        const dx=gate.x-world.actor.x, dy=gate.y-world.actor.y;
        if (gate.kind!=="GATE" || !gate.active || Math.abs(dx)+Math.abs(dy)!==1)
          throw Error("Start beside an open gate.");
        const direction = dx===1?"EAST":dx===-1?"WEST":dy===1?"SOUTH":"NORTH";
        move(direction);
        move(direction);
      };
      const pickup = id => queue({verb:"PICKUP",id});
      const drop = id => queue({verb:"DROP",id});
      const unlock = id => queue({verb:"UNLOCK",id});
      const light = id => queue({verb:"LIGHT",id});
      const create = (id,kind,x,y) => queue({verb:"CREATE",id,kind,x,y});
      const update = fields => queue({...fields,verb:"UPDATE"});
      const value = (() => {
        ${body}
      })();
      if(value!==undefined) record("value",value);
      return JSON.stringify({actions,output,memory,checks,trace});
    })()
  `;
  const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
    reportDiagnostics: true,
  });
  const diagnostic = compiled.diagnostics?.find((d) => d.category === ts.DiagnosticCategory.Error);
  if (diagnostic) throw Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));

  const vm = (await getQuickJS()).newContext();
  try {
    vm.runtime.setMemoryLimit(8 * 1024 * 1024);
    vm.runtime.setMaxStackSize(256 * 1024);
    vm.runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + 150));
    const result = vm.evalCode(compiled.outputText);
    if (result.error) {
      const message = result.error.consume((e) => vm.getString(e));
      throw Error("TypeScript cell failed: " + message.slice(0, 300));
    }
    const raw = result.value.consume((value) => {
      if (vm.typeof(value) !== "string") throw Error("Invalid cell output.");
      return vm.getString(value);
    });
    if (raw.length > 16384) throw Error("Cell output exceeds 16 KiB.");
    const plan = resultSchema.parse(JSON.parse(raw));
    for (const goal of plan.checks) {
      try {
        const steps = route(world, goal);
        plan.output.push(JSON.stringify({ to: goal, distance: steps.length, steps }));
      } catch {
        plan.output.push(JSON.stringify({ to: goal, reachable: false }));
      }
    }
    const a = world.actor;
    plan.trace.unshift(
      "Snapshot r" +
        world.revision +
        " · (" +
        a.x +
        "," +
        a.y +
        ") · pack " +
        (a.inventory.map((i) => i.id).join(", ") || "empty") +
        " · " +
        world.weather,
    );
    if (JSON.stringify(plan.memory) !== JSON.stringify(memory))
      plan.trace.push("Notes → " + JSON.stringify(plan.memory).slice(0, 480));
    for (const [i, action] of plan.actions.entries())
      plan.trace.push("Queued " + (i + 1) + " · " + JSON.stringify(action));
    if (!plan.actions.length) plan.trace.push("No world actions queued.");
    log("cell.result", plan);
    return plan;
  } finally {
    vm.dispose();
  }
}
