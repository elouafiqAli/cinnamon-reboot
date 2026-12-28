"""Generate per-run, per-turn and per-model-call measurements from NOOA replays."""
import csv
import json
from pathlib import Path
from statistics import median
import sys


def read(file):
    return json.loads(file.read_text())


def write(file, rows):
    with file.open("w", newline="") as stream:
        out = csv.DictWriter(stream, fieldnames=rows[0].keys())
        out.writeheader()
        out.writerows(rows)


def campaign_rows(root, comparison):
    """Stop at the exported boundary, even if the underlying log is still growing."""
    model, loops, mode = (comparison[k] for k in ("model", "loops", "thinking"))
    name = comparison.get("folder") or model + (f"-{loops}L" if loops else "") + "-" + mode
    turns, calls = [], []
    world = None
    with (root / name / "execution.jsonl").open() as stream:
        for row in map(json.loads, stream):
            event, data = row["event"], row["data"]
            if event == "turn.start":
                n = data["number"]
                stages, responses, events = [], [], []
                answer_source = ""
                inspections = rejections = 0
            elif event == "advisor.request":
                stage = data["observation"].get("stage") or ("continue" if stages else "plan")
                stages.append(stage)
            elif event == "advisor.response":
                usage = data.get("usage") or {}
                responses.append(dict(
                    run=name, task=n, call=len(responses) + 1,
                    stage=stages[len(responses)], model=data.get("model", model),
                    reasoning_observed=usage.get("reasoning_observed", 0),
                    input_tokens=usage.get("prompt_tokens", 0),
                    output_tokens=usage.get("completion_tokens", 0),
                    inference_ms=usage.get("inference_ms", 0),
                    error=data.get("error", ""),
                ))
            elif event == "actor.inspect":
                inspections += 1
            elif event == "actor.rejected":
                rejections += 1
            elif event == "actor.answer":
                answer_source = data["source"]
            elif event == "actor.complete":
                events = [e["outcome"] for e in data["receipt"]["events"]]
                if not answer_source and data.get("answer"):
                    answer_source = "advisor"
            elif event == "turn.end":
                mark = comparison["turns"][len(turns)]
                assert data["verified"] and n == mark["number"] == data["number"]
                assert len(responses) == mark["calls"] == len(stages)
                assert stages == mark.get("stages", stages)
                world = data["world"]
                calls.extend(responses)
                turns.append(dict(
                    run=name, task=n, title=mark["title"], passed=mark["passed"],
                    reason=mark["reason"], status=mark["status"], calls=len(responses),
                    reasoning_calls=sum(r["reasoning_observed"] for r in responses),
                    input_tokens=sum(r["input_tokens"] for r in responses),
                    output_tokens=sum(r["output_tokens"] for r in responses),
                    inference_ms=sum(r["inference_ms"] for r in responses),
                    events=" ".join(events), stages=" ".join(stages),
                    inspections=inspections, rejected_cells=rejections, answer_source=answer_source,
                ))
                if len(turns) == len(comparison["turns"]):
                    break

    assert world and len(turns) == len(comparison["turns"])
    assert len(turns) == 20 or comparison.get("partial")
    assert len(calls) == comparison["calls"]
    assert sum(r["input_tokens"] for r in calls) == comparison["inputs"]
    assert sum(r["output_tokens"] for r in calls) == comparison["outputs"]

    def at_goal(id_, **fields):
        return any(e["id"] == id_ and all(e[k] == v for k, v in fields.items())
                   for e in world["entities"])

    campaign = dict(
        run=name, completed=len(turns), partial=bool(comparison.get("partial")),
        passed=comparison["passed"], failed=comparison["failed"], review=comparison["review"],
        commits=comparison["commits"], seconds=comparison["seconds"], calls=len(calls),
        seconds_per_task=round(comparison["seconds"] / len(turns), 2),
        median_inference_ms_per_task=median(r["inference_ms"] for r in turns),
        inference_seconds=round(sum(r["inference_ms"] for r in turns) / 1000, 3),
        input_tokens=comparison["inputs"], output_tokens=comparison["outputs"],
        reasoning_calls=sum(r["reasoning_calls"] for r in turns),
        gate_open=at_goal("pass", active=True), beacon_lit=at_goal("north", active=True),
        medicine_at_camp=at_goal("medicine", x=1, y=3),
        empty_pack=not world["actor"]["inventory"], weather=world["weather"],
        gpu=comparison.get("gpu", "Thinking Machines hosted"), allocated_mib=comparison.get("allocatedMiB"),
        context_tokens=comparison.get("context"),
        output_limit=comparison["limit"], thinking_budget=comparison.get("thinkingBudget"),
        plan_calls=sum(r["stage"] == "plan" for r in calls),
        continue_calls=sum(r["stage"] == "continue" for r in calls),
        answer_calls=sum(r["stage"] == "answer" for r in calls),
        inspections=sum(r["inspections"] for r in turns),
        rejected_cells=sum(r["rejected_cells"] for r in turns),
        receipt_fallbacks=sum(r["answer_source"] == "receipt" for r in turns),
    )
    return campaign, turns, calls


def collect(root):
    campaigns, turns, calls = [], [], []
    for comparison in read(root / "summary.json"):
        campaign, run_turns, run_calls = campaign_rows(root, comparison)
        campaigns.append(campaign)
        turns.extend(run_turns)
        calls.extend(run_calls)
    write(root / "campaigns.csv", campaigns)
    write(root / "tasks.csv", turns)
    write(root / "calls.csv", calls)


def comparison_table(root):
    """Aggregate mission goals and spoken report counts without mixing in the frozen test."""
    rows = []
    for suite in ("inkling-revised", "gpu-revised", "cascade-revised", "cascade-v2", "cascade-v3",
                  "inkling-v3", "inkling-v4"):
        with (root / suite / "campaigns.csv").open() as stream:
            for row in csv.DictReader(stream):
                turns = read(root / suite / row["run"] / "review.json")["turns"]
                inquiries = {1, 6, 8, 16, 20}
                actions = sum(t["passed"] for t in turns if t["number"] not in inquiries)
                answers = sum(t["passed"] for t in turns if t["number"] in inquiries)
                assert len(turns) == int(row["completed"]) and actions + answers == int(row["passed"])
                assert (len(turns) < 20) == (row["partial"] == "True")
                if suite.startswith("cascade-"):
                    row["run"] = "cascade-3-" + suite.split("-")[1].replace("revised", "original")
                row.update(actions_passed=actions, inquiries_passed=answers)
                rows.append(row)
    write(root / "comparison.csv", rows)


if __name__ == "__main__":
    if sys.argv[1] == "--compare":
        comparison_table(Path("runs"))
    else:
        collect(Path(sys.argv[1]))
