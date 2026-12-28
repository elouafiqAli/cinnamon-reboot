"""Validate the twelve held-out inputs and render a fully offline speech comparison."""
from html import escape
import json
from pathlib import Path
from cascade_receipts import SOURCE_SHA256, frozen_calls, public_reply


def panel(label, reply):
    ok = reply["status"] == "ok"
    badge = "Reply" if ok else "No reply" if reply["status"] == "empty" else "Invalid reply"
    fallback = ""
    if reply.get("source") == "receipt":
        fallback = '<p class="fallback">Server fallback<br>' + escape(reply["displayed"]) + '</p>'
    return f"""<div class="voice">
        <header>{label} <span class="{'good' if ok else 'empty'}">{badge}</span></header>
        <p>{escape(reply.get("visible") or "No spoken text returned.")}</p>{fallback}
        <small>{reply['usage']['completion_tokens']:,} output tokens · {reply['usage']['inference_ms']:,} ms</small>
    </div>"""


def render():
    root = Path(__file__).resolve().parents[1] / "runs"
    old = root / "cascade-revised/cascade-3/execution.jsonl"
    new = root / "cascade-v2"
    calls = frozen_calls(old)
    rows = [json.loads(line) for line in (new / "cascade-3/frozen.jsonl").read_text().splitlines()]
    cards = []
    for (number, obs, orig, display), row in zip(calls, rows, strict=True):
        assert row["sourceSha256"] == SOURCE_SHA256 and row["protocol"] == "cascade-v2"
        assert row["number"] == number and row["question"] == obs["question"]
        assert row["feedback"] == obs["feedback"]
        assert row["original"] == dict(**public_reply(orig), source=display["source"], displayed=display["answer"])
        assert row["new"]["model"] == orig["model"]
        assert row["new"]["status"] != "ok" or (row["new"]["visible"] and not row["new"]["error"])
        last = obs["feedback"][-1]
        evidence = last["evidence"].split("\nCell observations before execution\n")[0]
        cards.append(f"""<article data-missing="{int(row["original"]["status"] == "empty")}">
        <small>TURN {number:02d} · {escape(last['status'].upper())}</small>
        <h2>{escape(row['question'])}</h2>
        <div class="pair">{panel("Original", row["original"])}{panel("Nooa v2", row["new"])}</div>
        <details><summary>Inspect the original runtime result</summary><pre>{escape(evidence)}</pre></details>
        </article>""")
    counts = [sum(r[k]["status"] == "ok" for r in rows) for k in ("original", "new")]
    html = (root.parent / "replay/receipts.html").read_text()
    html = html.replace("{{old}}", str(counts[0])).replace("{{new}}", str(counts[1]))
    (new / "receipts.html").write_text(html.replace("<!--cards-->", "\n".join(cards)))
    print("Usable spoken replies on 12 identical outcomes", counts)


if __name__ == "__main__":
    render()
