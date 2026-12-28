import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { buildSchema, graphql } from "graphql";
import { focus, griswold, simulate } from "./world.ts";
import { errorText, log, logPath } from "./log.ts";
import type { ActionInput, Kind } from "./generated.ts";

const schema = buildSchema(
  readFileSync(new URL("../graphql/schema.graphql", import.meta.url), "utf8"),
);
type Args = { expectedRevision: number; actions: ActionInput[] };

export function createWorld() {
  let state = griswold();
  const preview = ({ expectedRevision, actions }: Args) =>
    simulate(state, expectedRevision, actions);
  return {
    fieldGuide: () => [
      "Griswold is a mountain pass. Coordinates start at the top left. East adds 1 to x, north subtracts 1 from y. Weather changes visibility in the story only.",
      "The ridge at x=5 separates the valleys. Its single crossing is the pass gate at (5,3). Walls and closed gates block movement. A deliberate blocked step gives a collision and costs no item.",
      "A camp marker is a saved position in memory.home. A cache is the item itself. Only ITEM wick can fuel the north beacon. Medicine is the ranger’s parcel. Fallen rocks are WALLs.",
      "A KEY opens a gate from an adjacent tile. Lighting a beacon requires standing on it. Both actions consume their matching item. Arriving never activates anything.",
      "Symbols: @ player, # wall, . ground, k key, * item, + closed gate, / open gate, b unlit and B lit beacon. The player obscures the tile beneath.",
    ],
    gridWorld: () => state,
    gridMap: () => state.map,
    revision: () => state.revision,
    focus: ({ ids, kinds }: { ids: string[]; kinds: Kind[] }) => focus(state, ids, kinds),
    preview,
    play(args: Args) {
      const turn = preview(args);
      log("world.commit", { args, turn });
      state = turn.world;
      return turn;
    },
  };
}

export async function serve(port = 0) {
  const rootValue = createWorld();
  const server = createServer(async (req, res) => {
    res.setHeader("content-type", "application/json");
    try {
      if (
        req.method !== "POST" ||
        req.url !== "/graphql" ||
        !req.headers["content-type"]?.startsWith("application/json")
      ) {
        throw Error("POST JSON to /graphql.");
      }
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 65_536) throw Error("Request too large.");
      }
      const { query, variables, operationName } = JSON.parse(body);
      if (typeof query !== "string") throw Error("A query string is required.");
      log("graphql.request", { query, variables, operationName });
      const result = await graphql({
        schema,
        source: query,
        variableValues: variables,
        rootValue,
        operationName,
      });
      log("graphql.response", result);
      res.end(JSON.stringify(result));
    } catch (error) {
      log("graphql.error", errorText(error));
      res.writeHead(400).end(JSON.stringify({ errors: [{ message: errorText(error) }] }));
    }
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("No local port.");
  const url = `http://127.0.0.1:${address.port}/graphql`;
  log("server.start", { url, world: rootValue.gridWorld() });
  server.on("close", () => log("server.stop"));
  return { url, server };
}

if (import.meta.main) {
  const { url } = await serve(Number(process.env.PORT ?? 4000));
  console.log(`Griswold · ${url}\nLog · ${logPath}`);
}
