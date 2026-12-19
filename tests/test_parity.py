"""
Gates G6 (<= 1e-4) & G18 (<= 1e-5) Automated Parity Test Suite.
Executes docs/js/ai.js in Node.js against all Python parity vectors in docs/data/bundle.js:
- 200 RadarNet v3 vectors (<= 1e-4)
- 200 ImpactNet vectors (<= 1e-4)
- 400 Champion v4 + Poisson CountNet vectors (<= 1e-5, Gate G18!)
- 200 HGB v4 tree evaluator vectors (<= 1e-5, Gate G18!)
"""
from __future__ import annotations

import json
import shutil
import subprocess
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
    assert res["g6Pass"] is True
    assert res["g18Pass"] is True
    assert res["radarMaxDiff"] <= 1e-4
    assert res["impactMaxDiff"] <= 1e-4
    assert res["championCount"] >= 400, f"Expected >= 400 Gate G18 vectors, got {res['championCount']}"
    assert res["championMaxDiff"] <= 1e-5, f"G18 Champion max diff too high: {res['championMaxDiff']}"
    assert res["countMaxDiff"] <= 1e-5, f"G18 CountNet max diff too high: {res['countMaxDiff']}"
    assert res["hgbMaxDiff"] <= 1e-5, f"G18 HGB Tree max diff too high: {res['hgbMaxDiff']}"
    print(
        f"[PASS] test_parity.py (G6 + G18): "
        f"{res['radarCount']} RadarV3 ({res['radarMaxDiff']:.2e}) + "
        f"{res['impactCount']} Impact ({res['impactMaxDiff']:.2e}) <= 1e-4 | "
        f"{res['championCount']} ChampionV4 ({res['championMaxDiff']:.2e}) + "
        f"CountNet ({res['countMaxDiff']:.2e}) + "
        f"{res['hgbCount']} HGB Trees ({res['hgbMaxDiff']:.2e}) <= 1e-5!"
    )


if __name__ == "__main__":
    run_tests()
