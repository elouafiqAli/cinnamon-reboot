import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { expedition } from "./expedition.mjs";
const read = (name) => readFileSync(name, "utf8");
const embedded = JSON.stringify(expedition());
const game = await build({
  entryPoints: ["world/main.js"],
  bundle: true,
  write: false,
  platform: "browser",
  target: "es2021",
  minify: true,
  format: "iife",
  define: { __EXPEDITION__: embedded },
});
const credits = [
  "three/LICENSE",
  "zod/LICENSE",
  "@fontsource/nunito/LICENSE",
  "@fontsource/fredoka/LICENSE",
]
  .map((s) => s + "\n" + read("node_modules/" + s))
  .join("\n\n");
const css = read("world/style.css").replace(
  /FONT\((\w+),\s*(\d+)\)/g,
  (_, font, weight) =>
    "url(data:font/woff2;base64," +
    readFileSync(
      "node_modules/@fontsource/" + font + "/files/" + font + "-latin-" + weight + "-normal.woff2",
    ).toString("base64") +
    ")",
);
const html = read("world/index.html")
  .replace("/*CSS*/", () => css)
  .replace("/*BUNDLE*/", () => game.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"));
if (
  html.includes("FONT(") ||
  !html.includes("data:font/woff2") ||
  html.length < game.outputFiles[0].text.length
)
  throw new Error("Missing standalone resource");
writeFileSync("Gridworld-3D.html", html + "\n<!--\n" + credits.replaceAll("--", "–") + "\n-->");
console.log("Built standalone Gridworld-3D.html · " + (html.length / 1e6).toFixed(2) + " MB");
