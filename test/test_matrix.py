import json
import os
import unittest
from unittest.mock import patch

from gpu import matrix


class MatrixTest(unittest.TestCase):
    def test_dedicated_gpu_campaigns(self):
        settings = list(matrix.plan())
        self.assertEqual(settings, json.loads((matrix.ROOT / "gpu/plan.json").read_text()))
        self.assertEqual(len(settings), 6)
        self.assertEqual(sum(row["turns"] for row in settings), 120)
        self.assertEqual(list(matrix.variants("dory")), [("dory", 4), ("dory", 3)])
        self.assertEqual(list(matrix.plan("dory")), settings[:4])
        self.assertEqual(list(matrix.plan("neutrino-2")), settings[4:])
        self.assertEqual(list(matrix.plan("dory", 4)), settings[:2])
        self.assertEqual(list(matrix.plan("dory", 3)), settings[2:4])
        for model, loops in matrix.variants():
            by_mode = [row["thinking"] for row in settings if row["model"] == model and row["loops"] == loops]
            self.assertEqual(by_mode, ["on", "off"])
            args = matrix.command(model, loops)
            self.assertEqual(args[args.index("--host")+1], "127.0.0.1")
            if model == "dory":
                self.assertIn(f"dory2.num_loops=int:{loops},", args[args.index("--override-kv")+1])
            else:
                self.assertNotIn("--override-kv", args)
                self.assertIn("cuda", args)

    def test_invalid_dory_loop_counts_are_never_scheduled(self):
        for loops in (1, 2, 5):
            with self.subTest(loops=loops):
                with self.assertRaises(ValueError):
                    list(matrix.plan("dory", loops))
                with self.assertRaises(ValueError):
                    matrix.command("dory", loops)

    @patch.dict(os.environ, {"RUNPOD_API_KEY": "private", "THINKER_API_KEY": "private",
                            "TINKER_API_KEY": "private", "GRID_URL": "private", "HF_TOKEN": "private"})
    def test_pod_children_do_not_inherit_credentials(self):
        self.assertNotIn("private", matrix.environment().values())
