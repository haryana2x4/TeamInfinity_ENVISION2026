"""
Gate G6 Automated Parity Test Suite (Node.js execution of docs/js/ai.js against
400 Python parity vectors in docs/data/bundle.js; asserts max_abs_diff <= 1e-4).
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


def run_parity_node(bundle_path: Path | None = None) -> dict:
    node_exe = shutil.which("node")
    if not node_exe:
        raise RuntimeError("Node.js executable not found on PATH for test_parity.py")
    bp = str((bundle_path or (REPO_ROOT / "docs" / "data" / "bundle.js")).resolve())
    ai_js = str((REPO_ROOT / "docs" / "js" / "ai.js").resolve())
    js_code = (
        "const fs=require('fs'), vm=require('vm');"
        f"const ctx={{window:{{}}}}; vm.runInNewContext(fs.readFileSync({bp!r},'utf8'), ctx);"
        f"const ai=require({ai_js!r});"
        "const r=ai.runParityCheck(ctx.window.STRIKESENSE);"
        "console.log(JSON.stringify(r));"
        "if(!r.pass) process.exit(1);"
    )
    proc = subprocess.run([node_exe, "-e", js_code], capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise AssertionError(f"Parity check failed in Node:\nSTDOUT: {proc.stdout}\nSTDERR: {proc.stderr}")
    return json.loads(proc.stdout.strip())


def run_tests() -> None:
    res = run_parity_node()
    assert res["pass"] is True
    assert res["radarMaxDiff"] <= 1e-4
    assert res["impactMaxDiff"] <= 1e-4
    print(
        f"[PASS] test_parity.py (G6): {res['radarCount']} RadarNet (max_diff={res['radarMaxDiff']:.2e}) + "
        f"{res['impactCount']} ImpactNet (max_diff={res['impactMaxDiff']:.2e}) <= 1e-4"
    )


if __name__ == "__main__":
    run_tests()
