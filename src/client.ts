import { print } from "graphql";
import type { TypedDocumentNode } from "@graphql-typed-document-node/core";
import {
  BriefDocument,
  VersionDocument,
  ObserveDocument,
  PlayDocument,
  PreviewDocument,
  MapDocument,
} from "./generated.ts";
import type { ActionInput, Kind, StateFragment } from "./generated.ts";
import { log } from "./log.ts";

export class GridClient {
  url: string;
  trace = false;
  constructor(url: string) {
    this.url = url;
  }

  async raw(query: string, variables?: object) {
    log("client.send", { query, variables });
    if (this.trace) console.log(query, variables ?? "");
    const response = await fetch(this.url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    const result = await response.json();
    log("client.receive", result);
    if (this.trace) console.log(JSON.stringify(result, null, 2));
    if (result.errors?.length)
      throw Error(result.errors.map((e: { message: string }) => e.message).join("\n"));
    if (!response.ok || !result.data) throw Error("No GraphQL result.");
    return result.data;
  }
  private async query<T, V extends object>(doc: TypedDocumentNode<T, V>, vars: V): Promise<T> {
    return this.raw(print(doc), vars);
  }
  private cached?: StateFragment;
  async observe() {
    const { gridWorld } = await this.query(ObserveDocument, {});
    this.cached = structuredClone(gridWorld);
    return gridWorld;
  }
  async brief(ids: string[], kinds: Kind[]) {
    return this.query(BriefDocument, { ids, kinds });
  }
  async revision() {
    return (await this.query(VersionDocument, {})).revision;
  }
  // Full snapshots stay local for CodeAct and display. Reuse a known revision.
  async snapshot(rev: number) {
    if (this.cached?.revision === rev) return structuredClone(this.cached);
    const w = await this.observe();
    if (w.revision !== rev) throw Error("Stale plan. Ask again.");
    return w;
  }
  async map() {
    return (await this.query(MapDocument, {})).gridMap;
  }
  async preview(rev: number, actions: ActionInput[]) {
    return (await this.query(PreviewDocument, { rev, actions })).preview;
  }
  async play(rev: number, actions: ActionInput[]) {
    const { play } = await this.query(PlayDocument, { rev, actions });
    this.cached = structuredClone(play.world);
    return play;
  }
}
