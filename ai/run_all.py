"""
StrikeSense PS08 — Master One-Command Build Pipeline (`python ai/run_all.py`).
Verify hashes -> panels -> CV grid -> train RadarNet & ImpactNet -> calibrate ->
evaluate & MODEL_CARD.md -> cubes -> parity vectors -> export docs/data/bundle.js -> run tests.
"""
from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

# Ensure repo root is on sys.path whether invoked as `python ai/run_all.py` or `python -m ai.run_all`
REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ai.config import ALLOW_ENRICHMENT
from ai.cubes import build_cubes_and_stats
from ai.data import load_and_verify_all
from ai.evaluate import evaluate_all
from ai.export_web import export_bundle
from ai.panel import build_impact_dataset, build_radar_panel
from ai.parity_vectors import build_parity_vectors
from ai.train_impact import train_impactnet
from ai.train_radar import train_radarnet


def main(run_tests: bool = True) -> None:
    t0 = time.time()
    assert ALLOW_ENRICHMENT is False, "Rule R3 violation: ALLOW_ENRICHMENT must be False."

    print("\n[1/7] Verifying SHA-256 hashes, fingerprints, AGG reconciliation & cleaning ...")
    loaded = load_and_verify_all(verbose=True)

    print("\n[2/7] Building RadarNet (248 airports) & ImpactNet (157 species) datasets ...")
    radar_data = build_radar_panel(loaded["df"], verbose=True)
    impact_data = build_impact_dataset(loaded["df"], verbose=True)

    print("\n[3/7] Running RadarNet expanding-window CV (2016–2021) & 5-seed MLP ensemble ...")
    radar_res = train_radarnet(radar_data, verbose=True)

    print("\n[4/7] Training ImpactNet 5-seed MLP ensemble & VALID Platt calibration ...")
    impact_res = train_impactnet(impact_data, verbose=True)

    print("\n[5/7] Evaluating models (1,000-rep airport-clustered bootstrap CIs) & writing MODEL_CARD.md ...")
    metrics = evaluate_all(loaded, radar_data, radar_res, impact_data, impact_res, verbose=True)

    print("\n[6/7] Building compact cubes (ysgd, ayd, aegd), stats & parity vectors ...")
    cubes_pkg = build_cubes_and_stats(loaded["df"], radar_data["eligible_ids"], impact_data)
    parity = build_parity_vectors(radar_data, radar_res, impact_data, impact_res, n_samples=200)

    print("\n[7/7] Exporting docs/data/bundle.js (window.STRIKESENSE + S1 prov map) ...")
    export_bundle(loaded, radar_data, radar_res, impact_data, impact_res, cubes_pkg, metrics, parity, verbose=True)

    elapsed = time.time() - t0
    print(f"\nStrikeSense AI pipeline completed in {elapsed:.1f}s ({elapsed/60:.2f} min).")

    if run_tests:
        test_scripts = [
            REPO_ROOT / "tests" / "test_data.py",
            REPO_ROOT / "tests" / "test_leakage.py",
            REPO_ROOT / "tests" / "test_bundle.py",
            REPO_ROOT / "tests" / "test_parity.py",
        ]
        existing = [p for p in test_scripts if p.is_file()]
        if existing:
            print(f"\nRunning {len(existing)} automated test suites ...")
            for tp in existing:
                print(f"  -> {tp.name}")
                subprocess.check_call([sys.executable, str(tp)], cwd=str(REPO_ROOT))
            print("All automated Python/Node tests PASSED.")


if __name__ == "__main__":
    skip_t = "--no-tests" in sys.argv
    main(run_tests=not skip_t)
