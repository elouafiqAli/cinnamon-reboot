"""Offline matrix exports from short in-memory examples and the archived receipts."""
import csv
import json
from pathlib import Path
from shutil import copytree
import subprocess
import tempfile
import unittest

from gpu.metrics import collect

ROOT = Path(__file__).resolve().parents[1]


def export(directory):
    subprocess.run(["node", "src/matrix-report.ts", str(directory)], cwd=ROOT,
                   check=True, capture_output=True, text=True)
    return json.loads((directory / "summary.json").read_text())


def csv_rows(path):
    with path.open() as f:
        return list(csv.DictReader(f))


def ongoing_campaign(root, model, loops, mode):
    directory = root / (model + (f"-{loops}L" if loops else "") + "-" + mode)
    directory.mkdir()
    meta = dict(model=model, loops=loops, thinking=mode, gpu="Test fixture", outputLimit=6500)
    (directory / "metadata.json").write_text(json.dumps(meta))
    lines = []

    def event(name, **data):
        stamp = f"2026-01-01T00:00:{len(lines):02d}Z"
        lines.append(json.dumps(dict(event=name, data=data, time=stamp)))

    settings = dict(backend=model, thinking=mode)
    if loops:
        settings["loops"] = loops
    event("live.settings", **settings)
    question = "Nooa, where did we land? Mark this spot so we can find our way back."
    world = dict(actor=dict(x=1, y=3, inventory=[]), revision=0, weather="CLEAR", entities=[])
    event("turn.start", number=1, question=question, expected="Camp saved at (1,3). The actor stays put.")
    for i, (stage, code) in enumerate([
        ("plan", "world.actor"), ("continue", "memory.home={x:1,y:3}"), ("answer", ""),
    ]):
        event("advisor.request", mode=model, observation=dict(stage=stage, question=question))
        reply = dict(advice="Camp." if stage == "answer" else "Checking camp.", code=code)
        event("advisor.response", model=model, proposal=reply,
              usage=dict(prompt_tokens=10 + i, completion_tokens=3, inference_ms=100 + i))
        if stage != "answer":
            proposal = reply
            event("cell.start", code=code)
            event("cell.result", actions=[], trace=["Observed."], output=[])
        if stage == "plan":
            event("actor.inspect")
    event("actor.answer", source="advisor", answer=reply["advice"])
    event("actor.complete", proposal=proposal, receipt=dict(world=world, events=[]))
    event("turn.end", number=1, verified=True, before=world, world=world)
    event("turn.start", number=2)
    # Simulate a copy made mid-write.
    (directory / "execution.jsonl").write_text("\n".join(lines) + '\n{"event":"advisor.re')


class ReportTest(unittest.TestCase):
    def test_order_snapshot_and_multiple_calls(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / "gpu-revised"
            root.mkdir()
            for model, loops in [("neutrino-2", None), ("dory", 1), ("dory", 2),
                                 ("dory", 3), ("dory", 4)]:
                for mode in ("off", "on"):
                    ongoing_campaign(root, model, loops, mode)
            summary = export(root)
            self.assertEqual(len(summary), 6)
            for run in summary:
                self.assertTrue(run["partial"])
                self.assertEqual(run["limit"], 6500)
                self.assertEqual(run["calls"], 3)
                self.assertEqual(run["inputs"], 33)
                self.assertEqual(run["outputs"], 9)
                self.assertEqual(len(run["turns"]), 1)
            collect(root)
            campaigns = csv_rows(root / "campaigns.csv")
            self.assertEqual([r["run"] for r in campaigns], [
                "dory-4L-on", "dory-4L-off", "dory-3L-on", "dory-3L-off",
                "neutrino-2-on", "neutrino-2-off"])
            self.assertEqual(len(csv_rows(root / "calls.csv")), 18)
            tasks = csv_rows(root / "tasks.csv")
            self.assertEqual(len(tasks), 6)
            self.assertEqual(tasks[0]["inference_ms"], "303")
            self.assertEqual(tasks[0]["stages"], "plan continue answer")
            self.assertEqual(tasks[0]["answer_source"], "advisor")
            self.assertNotIn('"number":2', (root / "replay.html").read_text())

    @unittest.skipUnless((ROOT / "runs/runpod/campaigns.csv").exists(), "No archive installed")
    def test_legacy_archive_keeps_all_recorded_values(self):
        source = ROOT / "runs/runpod"
        with tempfile.TemporaryDirectory() as temp:
            target = copytree(source, Path(temp) / "original")
            export(target)
            collect(target)
            for filename in ("campaigns.csv", "tasks.csv"):
                before, after = csv_rows(source / filename), csv_rows(target / filename)
                self.assertEqual(len(before), len(after))
                for old, new in zip(before, after):
                    self.assertEqual(old, {k: new[k] for k in old})
