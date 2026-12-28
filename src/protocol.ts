// The baseline has no protocol flag. Only these model/adapter combinations were tested.
export function scopedProtocol(
  backend = process.env.GRID_MODEL ?? "inkling",
  protocol = process.env.GRID_PROTOCOL,
) {
  if (!protocol) return;
  if (backend === "cascade-3" && (protocol === "cascade-v2" || protocol === "cascade-v3"))
    return protocol;
  if (backend === "inkling-small" && (protocol === "inkling-v3" || protocol === "inkling-v4"))
    return protocol;
  throw Error("Unsupported agent protocol for this model");
}
