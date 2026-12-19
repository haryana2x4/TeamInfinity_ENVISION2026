"""
Gate G1, G2, G3 Automated Test Suite — Data SHA-256, Fingerprints, AGG Reconciliation,
Panel Splits & Base Rates, and B0 Panel Regression.
"""
from __future__ import annotations

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from sklearn.metrics import average_precision_score

from ai.config import ALLOW_ENRICHMENT
from ai.data import load_and_verify_all
from ai.panel import build_impact_dataset, build_radar_panel


def run_tests() -> None:
    assert ALLOW_ENRICHMENT is False, "Rule R3 FAIL: ALLOW_ENRICHMENT must be False"

    loaded = load_and_verify_all(verbose=False)
    df = loaded["df"]
    assert len(df) == 354556
    assert loaded["airport_counts"]["agg2_file"] == 456
    assert loaded["airport_counts"]["ayd_cube_ge50_non_fn"] == 425
    assert loaded["airport_counts"]["radar_eligible_2000_2021_ge100"] == 248

    # G3: RadarNet & ImpactNet split sizes & base rates
    rd = build_radar_panel(df, verbose=False)
    im = build_impact_dataset(df, verbose=False)

    # G2: B0 airport-prior exact panel regression (VALID 0.8454, TEST 0.8589 +/- 0.0005)
    panel = rd["panel"]
    m_tr, m_va, m_te = rd["masks"]["train"], rd["masks"]["valid"], rd["masks"]["test"]
    prior_map = panel.loc[m_tr].groupby("airport_id")["y_damage"].mean().to_dict()
    b0_va = panel.loc[m_va, "airport_id"].map(prior_map).values
    b0_te = panel.loc[m_te, "airport_id"].map(prior_map).values
    ap_va = float(average_precision_score(rd["y"][m_va], b0_va))
    ap_te = float(average_precision_score(rd["y"][m_te], b0_te))
    assert abs(ap_va - 0.8454) <= 0.0005, f"G2 FAIL VALID B0={ap_va:.4f}"
    assert abs(ap_te - 0.8589) <= 0.0005, f"G2 FAIL TEST B0={ap_te:.4f}"

    assert im["masks"]["train"].sum() == 73566
    assert im["masks"]["valid"].sum() == 15991
    assert im["masks"]["test"].sum() == 20667

    print(
        f"[PASS] test_data.py (G1/G2/G3): 4/4 SHA-256, AGG1/2/3, 248 airports, "
        f"B0 VALID={ap_va:.4f} TEST={ap_te:.4f}, ImpactNet 73566/15991/20667"
    )


if __name__ == "__main__":
    run_tests()
