import { appendFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";

export const logPath = `logs/${new Date().toISOString().replaceAll(":", "-")}-${randomUUID().slice(0, 8)}.jsonl`;
const secrets = [
  process.env.THINKER_API_KEY,
  process.env.TINKER_API_KEY,
  process.env.RUNPOD_API_KEY,
].filter(Boolean) as string[];

export function log(event: string, data: unknown = {}) {
  mkdirSync("logs", { recursive: true, mode: 0o700 });
  let line = JSON.stringify({ time: new Date().toISOString(), event, data });
  for (const key of secrets) line = line.replaceAll(key, "[redacted]");
  appendFileSync(logPath, line + "\n", { mode: 0o600 });
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
