"""Deterministic tests of the JIT diagnostic's pass/fail and data collection."""
import csv
import tempfile
import unittest
from array import array
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import run


class JitDiagnosticTest(unittest.TestCase):
    def exercise(self, slower):
        args = SimpleNamespace(quick=False, batch_ms=1, jit_warmup_ms=1,
                               cooldown=0, allow_noisy=True)
        table = array("i", [0] * 512)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "routes.bin").write_bytes(table.tobytes())

            def fake_run(name, fixture, output, warmup, ticks, jit_warmup_ms=0):
                words = array("I", fixture.read_bytes())
                count = words[0]
                data = (words[2:2 + count], words[2 + count:2 + 2 * count],
                        words[2 + 2 * count:2 + 3 * count])
                output.write_bytes(run.expected(data, ticks))
                factor = 1200 if slower and jit_warmup_ms == 2 else 1000
                return factor * ticks

            with patch.object(run, "ROOT", root), patch.object(run, "SIZES", [16]), \
                    patch.object(run, "environment", return_value={}), \
                    patch.object(run, "run_once", side_effect=fake_run):
                if slower:
                    with self.assertRaisesRegex(SystemExit, "JIT stability inconclusive"):
                        run.jit_check(["java", "typescript"], args)
                else:
                    run.jit_check(["java", "typescript"], args)

            result, = (root / "results").iterdir()
            self.assertTrue(result.name.endswith("-jit-check"))
            with (result / "raw.csv").open(newline="") as f:
                self.assertEqual(len(list(csv.DictReader(f))), 12)
            with (result / "summary.csv").open(newline="") as f:
                summaries = list(csv.DictReader(f))
            self.assertEqual(len(summaries), 2)
            for summary in summaries:
                self.assertEqual(summary["stable"], str(not slower))

    def test_stable(self):
        self.exercise(False)

    def test_inconclusive_retains_diagnostic(self):
        self.exercise(True)


if __name__ == "__main__":
    unittest.main()
