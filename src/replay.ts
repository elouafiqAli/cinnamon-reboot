import { readFileSync, writeFileSync } from "node:fs";
import { print } from "graphql";
import { log } from "./log.ts";

// Export the scripted demo. Live reports use writeViewer after validating their receipts.
export async function writeReplay(path: string, frames: unknown[]) {
  const { ObserveDocument, PreviewDocument, PlayDocument } = await import("./generated.ts");
  writeViewer(path, {
    frames,
    observe: print(ObserveDocument),
    preview: print(PreviewDocument),
    play: print(PlayDocument),
  });
  log("replay.export", { path, turns: frames.length });
}

export function writeViewer(path: string, recording: object) {
  const asset = (file: string) =>
    readFileSync(new URL("../replay/" + file, import.meta.url), "utf8");
  const data = JSON.stringify(recording).replaceAll("<", "\\u003c");
  const lab = "lab" in recording;
  const css = asset("style.css") + (lab ? "\n" + asset("bench.css") : "");
  const player = asset("player.js") + (lab ? "\n;" + asset("bench.js") : "");
  const html = asset("index.html")
    .replace("/*STYLE*/", () => css)
    .replace("/*PLAYER*/", () => "const recording = " + data + ";\n" + player);
  writeFileSync(path, html, { mode: 0o600 });
}

if (import.meta.main) {
  const file = process.argv[2];
  if (!file?.endsWith(".replay.json")) throw Error("Pass a .replay.json file.");
  await writeReplay(file.replace(/\.json$/, ".html"), JSON.parse(readFileSync(file, "utf8")));
}
