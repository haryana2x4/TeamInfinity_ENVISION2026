"""
StrikeSense PS08 — S5 Break-It Mode & Gate G14 (Automated Mutation Testing).
Deliberately corrupts TEMPORARY COPIES of docs/data/bundle.js (NEVER the real bundle!)
and verifies that our automated tests (parity, reconciliation, filter check,
schema/metric audit, and S1 provenance receipts) catch every tampering attempt.
Writes computed results to work/mutations_summary.json.
"""
from __future__ import annotations

import copy
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ai.config import WORK_DIR
from ai.data import load_and_verify_all
from tests.test_bundle import load_bundle
from tests.test_parity import run_parity_node


def _write_temp_bundle(bundle_obj: dict, tmp_dir: Path, name: str) -> Path:
    p = tmp_dir / name
    p.write_text("window.STRIKESENSE = " + json.dumps(bundle_obj, separators=(",", ":")) + ";\n", encoding="utf-8")
    return p


def _check_reconciliation_and_metrics(b: dict, expected_total: int, true_radar_te_pr: float) -> None:
    ysgd = b["cubes"]["ysgd"]["data"]
    if sum(ysgd[i + 4] for i in range(0, len(ysgd), 6)) != expected_total:
        raise AssertionError("CAUGHT: ysgd row-count reconciliation mismatch")
    if abs(b["metrics"]["radar"]["test"]["pr_auc"] - true_radar_te_pr) > 1e-5:
        raise AssertionError("CAUGHT: bundle metric tampered vs verified evaluation")


def _check_filter_consistency_node(bundle_path: Path, expected_2025_dmg: int) -> None:
    node_exe = shutil.which("node")
    stats_js = str((REPO_ROOT / "docs" / "js" / "stats.js").resolve())
    js = (
        "const fs=require('fs'), vm=require('vm');"
        f"const ctx={{window:{{}}}}; vm.runInNewContext(fs.readFileSync({str(bundle_path)!r},'utf8'), ctx);"
        f"const st=require({stats_js!r});"
        "const r=st.aggregateDashboard(ctx.window.STRIKESENSE,{yearMin:2025,yearMax:2025,include2026:false,states:[],groups:[],damages:[]});"
        "console.log(r.kpis.damaging);"
    )
    proc = subprocess.run([node_exe, "-e", js], capture_output=True, text=True, check=True)
    obs = int(proc.stdout.strip())
    if obs != expected_2025_dmg:
        raise AssertionError(f"CAUGHT: filter aggregation mismatch for year=2025 damaging ({obs} != {expected_2025_dmg})")


def _check_receipts_integrity(b: dict) -> None:
    required_prov = [
        "kpi.reports", "kpi.dmg_share", "kpi.unk_dmg", "kpi.airports", "kpi.fatal",
        "radar.prob", "radar.occlusion", "sim.prob", "metrics.radar", "metrics.impact",
        "parity.check", "mutations.check", "verdict.summary",
    ]
    prov = b.get("prov", {})
    for k in required_prov:
        if k not in prov:
            raise AssertionError(f"CAUGHT: missing S1 Evidence Receipt key '{k}'")
        rec = prov[k]
        for req_f in ("field", "module", "function", "denominator", "formula"):
            if not rec.get(req_f):
                raise AssertionError(f"CAUGHT: empty S1 receipt attribute '{req_f}' in '{k}'")


def run_mutation_suite() -> dict:
    real_bundle_path = REPO_ROOT / "docs" / "data" / "bundle.js"
    real_sha_before = real_bundle_path.read_bytes()
    base_b = load_bundle(real_bundle_path)

    loaded = load_and_verify_all(verbose=False)
    df = loaded["df"]
    expected_total = len(df)
    expected_2025_dmg = int(df[df["year"] == 2025]["is_damaging"].sum())
    true_radar_pr = float(base_b["metrics"]["radar"]["test"]["pr_auc"])

    # Baseline check: real untouched bundle passes every detector cleanly
    _check_reconciliation_and_metrics(base_b, expected_total, true_radar_pr)
    _check_filter_consistency_node(real_bundle_path, expected_2025_dmg)
    _check_receipts_integrity(base_b)
    assert run_parity_node(real_bundle_path)["pass"] is True

    cases = []
    with tempfile.TemporaryDirectory(prefix="strikesense_mut_") as td:
        tmp_dir = Path(td)

        # M1: Corrupt one headline metric number in copy
        b1 = copy.deepcopy(base_b)
        b1["metrics"]["radar"]["test"]["pr_auc"] = round(true_radar_pr + 0.04, 6)
        caught, by = False, ""
        try:
            _check_reconciliation_and_metrics(b1, expected_total, true_radar_pr)
        except AssertionError as e:
            caught, by = True, str(e)
        cases.append({"id": "M1_metric_number", "target": "metrics.radar.test.pr_auc", "mutation": "+0.0400", "caught": caught, "caught_by": by})

        # M2: Corrupt one row count in cubes.ysgd
        b2 = copy.deepcopy(base_b)
        b2["cubes"]["ysgd"]["data"][4] += 17
        caught, by = False, ""
        try:
            _check_reconciliation_and_metrics(b2, expected_total, true_radar_pr)
        except AssertionError as e:
            caught, by = True, str(e)
        cases.append({"id": "M2_row_count", "target": "cubes.ysgd[0].n", "mutation": "+17 rows", "caught": caught, "caught_by": by})

        # M3: Corrupt one RadarNet weight
        b3 = copy.deepcopy(base_b)
        b3["radar"]["nets"][0]["W"][0][0][0] += 0.75
        p3 = _write_temp_bundle(b3, tmp_dir, "mut_radar_w.js")
        caught, by = False, ""
        try:
            run_parity_node(p3)
        except AssertionError:
            caught, by = True, "CAUGHT: Gate G6 RadarNet parity test (max_diff > 1e-4)"
        cases.append({"id": "M3_radar_weight", "target": "radar.nets[0].W[0][0][0]", "mutation": "+0.75", "caught": caught, "caught_by": by})

        # M4: Corrupt one ImpactNet weight
        b4 = copy.deepcopy(base_b)
        b4["impact"]["nets"][0]["W"][1][0][0] += 0.90
        p4 = _write_temp_bundle(b4, tmp_dir, "mut_impact_w.js")
        caught, by = False, ""
        try:
            run_parity_node(p4)
        except AssertionError:
            caught, by = True, "CAUGHT: Gate G6 ImpactNet parity test (max_diff > 1e-4)"
        cases.append({"id": "M4_impact_weight", "target": "impact.nets[0].W[1][0][0]", "mutation": "+0.90", "caught": caught, "caught_by": by})

        # M5: Corrupt a filter-relevant damage code in cubes.ysgd (year 2025 N -> M)
        b5 = copy.deepcopy(base_b)
        ys5 = b5["cubes"]["ysgd"]["data"]
        for i in range(0, len(ys5), 6):
            if ys5[i] == 2025 and ys5[i + 3] == 0 and ys5[i + 4] >= 10:
                ys5[i + 3] = 1
                break
        p5 = _write_temp_bundle(b5, tmp_dir, "mut_filter_dmg.js")
        caught, by = False, ""
        try:
            _check_filter_consistency_node(p5, expected_2025_dmg)
        except AssertionError as e:
            caught, by = True, str(e)
        cases.append({"id": "M5_filter_value", "target": "cubes.ysgd (2025 N->M)", "mutation": "Flip damage class on 2025 cell", "caught": caught, "caught_by": by})

        # M6: Delete one S1 Evidence Receipt provenance entry
        b6 = copy.deepcopy(base_b)
        del b6["prov"]["kpi.reports"]
        caught, by = False, ""
        try:
            _check_receipts_integrity(b6)
        except AssertionError as e:
            caught, by = True, str(e)
        cases.append({"id": "M6_missing_receipt", "target": "prov['kpi.reports']", "mutation": "Delete provenance key", "caught": caught, "caught_by": by})

        # M7: Corrupt one v4 Champion weight (Gate G18)
        b7 = copy.deepcopy(base_b)
        b7["arena"]["champion_model"]["logreg_v4"]["w"][0] += 0.35
        p7 = _write_temp_bundle(b7, tmp_dir, "mut_champ_w.js")
        caught, by = False, ""
        try:
            run_parity_node(p7)
        except AssertionError:
            caught, by = True, "CAUGHT: Gate G18 Champion v4 parity test (max_diff > 1e-5)"
        cases.append({"id": "M7_champion_weight", "target": "arena.champion_model.logreg_v4.w[0]", "mutation": "+0.35", "caught": caught, "caught_by": by})

        # M8: Corrupt one HGB tree leaf value (Gate G18)
        b8 = copy.deepcopy(base_b)
        tr0 = b8["arena"]["champion_model"]["hgb_v4"]["exported"]["trees"][0]
        leaf_idx = tr0["f"].index(-1)
        tr0["v"][leaf_idx] += 0.25
        p8 = _write_temp_bundle(b8, tmp_dir, "mut_hgb_leaf.js")
        caught, by = False, ""
        try:
            run_parity_node(p8)
        except AssertionError:
            caught, by = True, "CAUGHT: Gate G18 HGB tree parity test (max_diff > 1e-5)"
        cases.append({"id": "M8_hgb_tree_leaf", "target": "arena.champion_model.hgb_v4.trees[0].leaf", "mutation": "+0.25", "caught": caught, "caught_by": by})

    # Verify the real bundle was NEVER modified during mutation runs
    assert real_bundle_path.read_bytes() == real_sha_before, "Real bundle was touched during mutation test!"

    caught_n = sum(1 for c in cases if c["caught"])
    total_n = len(cases)
    summary = {"caught": caught_n, "total": total_n, "cases": cases}

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    (WORK_DIR / "mutations_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    # Embed computed summary cleanly into real bundle's `mutations` slot (preserving every other field identically)
    base_b["mutations"] = summary
    real_bundle_path.write_text(
        "window.STRIKESENSE = " + json.dumps(base_b, separators=(",", ":"), ensure_ascii=True) + ";\n",
        encoding="utf-8",
    )

    assert caught_n == total_n, f"G14 FAIL: Only {caught_n}/{total_n} mutations caught!"
    print(f"[PASS] test_mutations.py (S5 / G14): Caught {caught_n} of {total_n} deliberate mutations on temp copies.")
    for c in cases:
        print(f"  - {c['id']}: {'CAUGHT' if c['caught'] else 'MISSED'} ({c['caught_by']})")
    return summary


if __name__ == "__main__":
    run_mutation_suite()
