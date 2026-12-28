# Gridworld · The Lantern Run

In Griswold, a fogbound mountain pass separates camp from a signal beacon. The player is the **actor**. **Nooa**, a qilin built on NVIDIA’s NOOA framework, is the advisor. Nooa sees a compact observation and can answer directly or propose TypeScript. The actor sees the proposed actions and the server’s preview before deciding whether to move.

## Watch a 3D simulation

[Download Gridworld-3D.html](https://github.com/elouafiqAli/cinnamon-reboot/raw/refs/heads/main/Gridworld-3D.html) and open the saved file in a WebGL 2 browser. It runs offline. Inkling 2 Small v4 starts automatically. Select the portrait at top left to change agents, or **Stats** to compare all 12 complete recordings. Select **Exit** to play the adventure yourself.

![Dory 2.0 with thinking off misses the cache goal. Pip reacts and the trail log shows the recorded conversation.](world/replay-example.jpg)

Try the fourth goal with Dory 2.0, four loops and thinking off. Select **Next miss** to see the cache error. Open the portrait menu, check **Start the next agent at this goal**, then select Inkling 2 Small. Each agent arrives with the inventory and history from its own run.

| Control | Effect |
| --- | --- |
| Space | Pause, resume or replay after the ending |
| Comma and period | Step back or forward one simulation frame at 30 frames per second |
| Left and right arrows | Step between dialogue pages, actions and verdicts |
| Timeline slider | Seek to any frame |
| Speed button | Cycle through 1×, 2×, 4× and 0.5× |
| 20 goal segments | Replay a chosen goal |
| A, S, F | Choose agent, compare stats, jump to the next miss |
| G or the goal title | Inspect a turn, including its original conversation, TypeScript, committed actions and result |
| M, B, C | Check the map and target, open the satchel or change camera view |

The gold ring marks the target tile when a goal has one. The tracker fills green or red as each goal is graded. A miss gives Pip a dizzy reaction and an explanation. The two requested collisions count as successes when correctly performed. Reduced-motion preferences disable screen shake.

On wide screens the **Trail log** keeps the conversation through the current point. Select any line to revisit it. Phones keep the current speech bubble and turn inspector. The game uses model names for speakers and greetings. The inspector preserves recorded wording. The characters and personalities are original illustrations, and the speech and outcomes come from the archived runs.

### How runs are selected

[The roster builder](world/roster.mjs) groups recordings by model, size, loop count and thinking setting. It keeps the highest number of goals met among reviewed, complete 20-turn runs in each group. This selects Small v4 and Cascade v3 and preserves separately selectable Dory settings. The three older Dory runs have no separate post-action reply. Dory's interrupted two-loop thinking run is excluded. The cards report the actual recorded action and question scores, model calls and elapsed campaign time. Playback uses a separate reading and animation clock. Hardware and protocols varied across recordings.

## Free play

Play Pip, a fox courier. Find a wick and brass key, unlock the pass, light the beacon and bring the ranger’s medicine back to camp. Eight trail stars are hidden around Griswold. Tap Nooa’s flying lantern or the quest card for a hint, the quest log or a guided walk. The trail map lets you choose a destination. A closed pass and the rocks still block movement.

| Action | Controls |
| --- | --- |
| Walk | WASD, arrow keys, touch pad or tap a destination |
| Jump | Space or Jump. Landing on a collectible tile takes the item. |
| Interact or ask Nooa | E or tap the action bubble |
| Map and satchel | M and B |
| Check hearts, steps and level | Pip’s portrait |
| Change view | C for a wide or close view, drag to look around |
| Pause, sound or restart | Esc or the pause button |

**Agent replays** returns to the automatic simulation. Returning to the trail restores the last completed free-play action for this page session. Open the HTML with `#play` to go directly to free play.

Both modes use the same `simulate` and `route` functions as the GraphQL server. Free play starts with the wick, parcel and landslide in place and uses scripted hints. The replay starts at revision zero and applies the recorded accepted actions, including the creation of those entities. Recorded code is displayed as text. No API key, inference service or server is needed.

To rebuild, use Node 24.2 or newer, run `npm ci`, then `npm run world`. The build reads the checked-in model traces. The source is in [world/](world/). [Quest tests](test/quest.test.ts) cover alternate item orders and the handover. [Roster tests](test/roster.test.ts) compare all 240 turns with their source records. [Timeline tests](test/timeline.test.ts) verify cumulative scores, frame stepping, rewind and collision handling.

## Experiment reports

Open the [combined experiment](runs/compare.html) for 12 complete expeditions and one interrupted run. **Compare agents** starts with Inkling 2 Small v4 and the original Small. Choose any two runs with A and B. **Architecture** compares the model settings, state, tools, validation, feedback and speech. **Prompts** shows public messages by turn and call, with a differences filter and copy buttons. **Outcomes** compares verdicts, replies, code and execution. **Replay A** or **Replay B** opens that turn on the map.

[Small v4 scored 20/20 on Tinker Serving](runs/inkling-v4/README.md), up from [11/20](runs/inkling-revised/diagnosis.md). The [v3 attempt](runs/inkling-v3/README.md) stopped after 14 turns. [Compare Inkling only](runs/inkling-compare.html) or open the [original comparison](runs/inkling-revised/replay.html). The two new runs captured public request messages directly. The previous eleven use reconstructed prompts, labelled in the viewer.

The combined score panel also contains the [14 earlier trials](runs/history.html) and a [separate speech test](runs/cascade-v2/receipts.html). These retain their own protocols and denominators. All viewers work offline.

[Compare the three Nooa variants on NVIDIA Cascade 3](runs/cascade-compare.html). Each uses a fresh world. The [latest run](runs/cascade-v3/README.md), [first redesign](runs/cascade-v2/README.md) and [original](runs/cascade-revised/README.md) include recorded conversations, TypeScript, execution logs and grades. The [speech check](runs/cascade-v2/receipts.html) isolates the response prompt using the same twelve outcomes. The [comparison CSV](runs/comparison.csv) covers the thirteen main recordings. See also the [Inkling Small diagnosis](runs/inkling-revised/diagnosis.md).

The [Neutrino-2 comparison](runs/revisit/replay.html) revisits four selected examples. Switch between **Revised Nooa** and **Recorded Neutrino-2** to compare the same starting position. In **Inspect trace**, select **Briefing & feedback** to see the guide, current facts, question and the evidence returned to the advisor. The [case notes](runs/revisit/README.md) separate the success of the action from the accuracy of the reply. The [separate pickup retest](runs/revisit-pickup/replay.html) shows Nooa correcting an incomplete walk before any steps are committed. The [early trial](runs/revisit-trial/replay.html) preserves the unsuccessful first attempt at the west approach.

The [revised GPU replay](runs/gpu-revised/replay.html) compares the dedicated GPUs. [Results and methodology](runs/gpu-revised/README.md) explain the grading and hardware.

Open the **[partial GPU replay](runs/runpod/replay.html)** for the six historical settings with recorded turns. Read the [results](runs/runpod/README.md) and [Neutrino review](runs/runpod/Neutrino-review.md). The [GPU guide](gpu/README.md) describes the current six-setting plan. The [print example](gpu/print-example.txt) is an actual local GraphQL execution with manually entered TypeScript.

Open **[Inkling-replay.html](Inkling-replay.html)** to compare three recorded live runs. Choose Final, Compact or Baseline to change the run while staying on the same turn. Select **All results** for a clickable task list. **Inspect trace** shows the generated code, GraphQL requests, events, server snapshots, inference input and visible reply, and full turn log. The file works offline. [The comparison](runs/README.md) links to the underlying transcripts and logs.

Open **Griswold.html** from the distribution in a browser for the offline replay. Use the arrow keys, the turn selector or Play. Select a tile to inspect it. **Inspect turn** shows the code, GraphQL operations and variables, events and world state. [The 20 conversations](MISSIONS.md) are also available in text.

## Run locally

Use Node.js 24.2 or newer and Python 3.12 on Linux, macOS or WSL. From the project directory, run the following once.

```sh
npm ci
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

The supplied cloud workspace already has the dependencies. If you use a different Python environment, set `GRID_PYTHON` to its interpreter path.

| Command | What happens |
| --- | --- |
| `npm start` | Generate typed documents, start a fresh local server and open the interactive terminal. |
| `npm run live` | Start a fresh isolated map, ask the configured model all 20 original questions with an optional follow-up and speech report and automatically execute valid proposals. The default hosted Inkling model incurs inference charges. New output goes to a timestamped JSONL file in `logs/`. |
| `npm run report:all` | Rebuild the hosted, GPU and combined comparisons from saved evidence, without new inference. |
| `npm run bench:small` | Run the corrected Small v4 agent on Tinker Serving. This uses inference credits and writes to a new folder. |
| `npm run report:small-v4` | Rebuild the full Small v4 replay and metrics offline. |
| `npm run report:small-v3` | Rebuild the interrupted Small v3 replay and metrics offline. |
| `npm run report:prompts` | Verify stored public messages and reconstruct missing prompt files using mock HTTP transport. |
| `npm run bench:inkling` | Run the two hosted Inkling 2 sizes sequentially. This consumes Thinking Machines credits. |
| `npm run report:cascade` | Rebuild the original Cascade 3 replay offline. |
| `npm run report:cascade-v2` | Rebuild the first redesign and its separate twelve-receipt speech comparison. |
| `npm run report:cascade-v3` | Rebuild the corrected version from the saved A40 execution log. |
| `npm run report:revised` | Rebuild the revised GPU replay and task and model-call CSVs offline. |
| `npm run report` | Rebuild the three reviewed transcripts and the comparative replay offline. It uses the recorded logs and verdicts in `runs/`. |
| `npm run demo` | Run the 20 linked tasks from a fresh map, write JSONL logs and export a portable HTML replay and JSON data in `logs/`. |
| `npm run server` | Start a standalone loopback server at `http://127.0.0.1:4000/graphql`. Set `PORT` to override. |
| `GRID_URL=http://127.0.0.1:4000/graphql npm start` | Connect a terminal to that shared world. |
| `npm run codegen` | Generate the typed GraphQL client documents from the SDL and operations. |
| `npm test` | Regenerate types, type-check, test the actor and server, run the scripted expedition and check the model adapters with mock HTTP responses. |

Each server keeps one world in memory. Restart it for a clean map. The standalone server has no authentication and binds to loopback. Keep it local. Each terminal has its own notes, task pointer and conversation history.

## Try the terminal

Enter these lines one at a time. The first task saves camp in the actor’s notes. The next two demonstrate a world update and a collision.

```text
next
next
run
next
run
gql { gridWorld { revision actor { x y } weather objective map } }
ts const k = entity("brass"); say(k)
```

* `tasks` lists the inquiries. `next` uses the next authored answer with NOOA’s scripted provider. All code, pathfinding, queries and commits run against the real server. The script assumes the preceding turns have succeeded.
* `run` commits a previewed turn. `cancel` drops it and its tentative memory. A new proposal replaces the old one. Read-only cells complete immediately and can save notes.
* `ts <cell>` supplies your own single-line TypeScript. `map` and `world` read the authoritative state.
* `trace` toggles printed GraphQL requests, variables and responses. Start with `npm start -- --trace` to include startup. `gql <document>` sends a raw one-line GraphQL document immediately, including any mutation. This is a direct actor command.
* `quit` closes the session. The log path appears at startup.

## Live Inkling inference

Set `THINKER_API_KEY` or `TINKER_API_KEY` in the process environment through your secret manager. The advisor calls Tinker Serving’s OpenAI-compatible chat endpoint with `thinkingmachines/Inkling-2-Mini:peft:262144:serving`. Live calls are metered. Use `GRID_MODEL=inkling-small GRID_PROTOCOL=inkling-v4 npm start` for the corrected Inkling Small agent or omit the protocol to use the original adapter. There is no automatic fallback to another model.

* `ask Can you guide me to the brass key and pick it up?` starts a live turn.
* `next live` asks Inkling the next campaign question without the scripted solution. This advances the conversation after a successful observation or accepted turn. The model can choose a different plan. Inspect its effect before accepting.
* `npm start -- --live` also treats unrecognized free text as a live inquiry. `next` remains scripted.
* The model receives a field guide from the server, a compact observation, up to eight small notes, the two latest plans and outcomes, then the player’s question. Its completion limit is 4,096 tokens. The GraphQL Brief query returns actor, dimensions, revision, weather, objective and up to ten objects selected by ID, type and proximity. The original advisor sees `[id,kind,x,y,active?]` arrays. The revised Small and Cascade planners expand them into typed objects matching TypeScript. Unseen objects can still exist. The local actor uses the complete revision for TypeScript, display and auditing. The full map, complete entity list and previous cells stay out of the normal model request.
* One extra planning call can use inspection output or fix a rejected cell before a commit. The final speaking call has no way to run actions. The actor never retries a commit. Each batch has a fresh initial world and its own session memory.

Keep sensitive data out of terminal input, world labels and session notes. The local JSONL log records public model requests, queries, variables, replies, model ID and reported usage, advice, TypeScript, proposed actions, previews, cancellations, committed events and errors. The adapter excludes authorization headers and private model reasoning. Log files are private to the local user and ignored by Git.

## TypeScript CodeAct

The field guide describes the ridge, directions, symbols, collisions, inventory rules and how to operate the gate and beacon. The player sees a natural plan with a public reason and a single TypeScript block when action is needed. A simple question can receive a direct answer.

> The gate is one square east of us. I’ll test the lock with a single step so you can keep the key.

```ts
move("EAST")
```

If the server reports a collision, the advisor can now answer from the receipt. For example, “The gate stopped us at (4,3). You still have the brass key.” This is an illustration.

The TypeScript runtime reports top-level bindings, top-level `if` conditions, the last expression, entity and tile lookups, route checks, proposed actions, saved notes and observed event messages. `print(...values)` highlights facts. All cell reads come from the starting snapshot. Authoritative changes are labelled separately. A read or rejected preview can prompt one more decision using the previous public plan, code, output and error. After a commit the final answer uses the actual receipt. If speech fails, the actor keeps the receipt and never replays the action.

Both the terminal and the log retain cell output within the sandbox limits. The advisor receives compact evidence. In particular, printing a long list of entities preserves the short object representation in the follow-up. The last cell has a separate output budget so earlier prints cannot crowd out its result.

### Revisit the Neutrino-2 examples

`npm run revisit:verify` restores and verifies four recorded worlds without inference. For a new run, use an isolated environment with `fermion-research==0.3.43` and start its local CPU server. Run the second command from the project in another terminal.

```sh
fermion serve neutrino-2 --backend cpu --threads 4 --ctx 8192 --no-spec --host 127.0.0.1 --port 8991
npm run revisit
```

The rerun uses thinking off. Tasks 9, 12 and 13 start from the original thinking-on campaign. Task 7 starts from the thinking-off campaign. The replay compares independent cases, with each baseline selected for a specific failure. Earlier writes are replayed into isolated GraphQL servers and verified against the recorded state. The new advisor receives no reference solution. Each run writes a new folder in `logs/`. To rebuild the included comparison use `node src/revisit.ts report runs/revisit`.

To run selected examples only, supply a new destination followed by the case numbers, for example `node src/revisit.ts run logs/gate-example 9 12`. The command `node src/revisit.ts partial runs/revisit-trial` rebuilds the earlier interrupted comparison without model calls.

### Runtime limits

The NOOA strategy in `advisor/nooa_agent.py` validates each proposal. `src/actor.ts` gets a revision-checked snapshot for each turn and passes it to `src/cell.ts`. TypeScript transpiles the cell and QuickJS runs it in a fresh WebAssembly context with an 8 MiB heap and a 150 ms interrupt deadline. Cells can use type annotations. The cell runner checks syntax and validates the resulting action data at runtime. Project source is checked separately with `tsc`.

No Node, filesystem, network or model credentials are exposed to the guest. Use plain synchronous code. Use `say(value)` or `print(...values)` to display output. Local variables expire after the cell. Store JSON in `memory` to retain it. Calls queue up to 32 actions against a fixed snapshot. Observe again for updated information.

| Cell API | Behavior |
| --- | --- |
| `say(world.map)`, `say(world.actor)`, `entity("pass")` | Inspect a snapshot or find an entity by ID. |
| `findEntity("medicine")`, `tile(1,1)` | Return a matching entity or null, or describe the occupancy of a tile. |
| `memory.home = {x:world.actor.x, y:world.actor.y}` | Remember camp. |
| `move("EAST")`, `goTo(4,3)` | Attempt a cardinal step or plan a shortest walk with breadth-first search. |
| `create("parcel","ITEM",0,0)` | Place an ITEM, KEY, WALL, GATE or BEACON on an empty tile. |
| `checkRoute(4,3)`, `cross("pass")` | Inspect a route without moving, or step twice through an adjacent open gate. The actor rejects queued actions on recognized read-only inquiries. |
| `pickup("parcel")`, `drop("parcel")` | Take an item underfoot or leave a carried item on an empty tile. |
| `unlock("pass")`, `light("north")` | Spend a key beside the gate, or spend the wick while standing on the beacon. |
| `update({weather:"RAIN",objective:"Return to camp"})` | Set either or both fields. Weather can be CLEAR, FOG or RAIN. |

## GraphQL

[The schema](graphql/schema.graphql) and [client operations](graphql/operations.graphql) feed The Guild’s GraphQL Code Generator from inside the TypeScript session. The client uses generated typed documents for Brief, Version, Observe, Map, Preview and Play. Coordinates begin at the top left, with x increasing eastward and y southward. The actor icon can cover an object. Query `entities` to see what is underneath.

```graphql
query Survey {
  gridWorld {
    name width height revision weather objective map
    actor { x y inventory { id kind } }
    entities { id kind x y active }
  }
  gridMap
}
```

This mutation is for a fresh map. Use the revision from the latest query. To simulate first, use the same arguments with the `preview` field of a query.

```graphql
mutation FirstTurn {
  play(expectedRevision: 0, actions: [
    { verb: UPDATE, weather: FOG }
    { verb: CREATE, kind: ITEM, id: "wick", x: 1, y: 1 }
    { verb: GOTO, x: 1, y: 1 }
    { verb: PICKUP, id: "wick" }
  ]) {
    events { outcome message x y }
    world { revision map actor { x y inventory { id } } }
  }
}
```

A stale revision or invalid action rejects the entire `play` batch. A collision is an observable event, leaves the actor in place and allows later actions in the same batch. Each committed batch increments the revision once. A preview uses the same rules and leaves the server unchanged.
