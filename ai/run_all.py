"""
StrikeSense PS08 — Master One-Command Build Pipeline (`python ai/run_all.py`).
Verify hashes -> panels (20 v3 + 45 v4 features) -> RadarNet v3 -> ImpactNet ->
v4 Model Arena & Poisson CountNet -> evaluate & MODEL_CARD.md -> cubes ->
800+ parity vectors -> export docs/data/bundle.js -> run tests (G1-G6, G16, G18).
"""
from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ai.arena import run_model_arena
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

    print("\n[1/8] Verifying SHA-256 hashes, fingerprints, AGG reconciliation & cleaning ...", flush=True)
    loaded = load_and_verify_all(verbose=True)

    print("\n[2/8] Building RadarNet (248 airports, 20 v3 + 45 v4 features) & ImpactNet (157 species) datasets ...", flush=True)
    radar_data = build_radar_panel(loaded["df"], verbose=True)
    impact_data = build_impact_dataset(loaded["df"], verbose=True)

    print("\n[3/8] Running RadarNet v3 expanding-window CV (2016–2021) & 5-seed MLP ensemble ...", flush=True)
    radar_res = train_radarnet(radar_data, verbose=True)

    print("\n[4/8] Training ImpactNet 5-seed MLP ensemble & VALID Platt calibration ...", flush=True)
    impact_res = train_impactnet(impact_data, verbose=True)

    print("\n[5/8] Running v4 Model Arena (7 contenders, 3 slices, Top-k lift) & AI-3 Poisson CountNet ...", flush=True)
    arena_res = run_model_arena(radar_data, radar_res, verbose=True)

    print("\n[6/8] Evaluating models (1,000-rep airport-clustered bootstrap CIs) & writing MODEL_CARD.md ...", flush=True)
    metrics = evaluate_all(loaded, radar_data, radar_res, impact_data, impact_res, arena_res=arena_res, verbose=True)

    print("\n[7/8] Building compact cubes (ysgd, ayd, aegd), stats & parity vectors (G6 + G18) ...", flush=True)
    cubes_pkg = build_cubes_and_stats(loaded["df"], radar_data["eligible_ids"], impact_data)
    parity = build_parity_vectors(radar_data, radar_res, impact_data, impact_res, arena_res=arena_res, n_samples=200)

    print("\n[8/8] Exporting docs/data/bundle.js (window.STRIKESENSE v4 + S1 prov map) ...", flush=True)
    export_bundle(
        loaded, radar_data, radar_res, impact_data, impact_res,
        cubes_pkg, metrics, parity, arena_res=arena_res, verbose=True,
    )

    elapsed = time.time() - t0
    print(f"\nStrikeSense v4 AI pipeline completed in {elapsed:.1f}s ({elapsed/60:.2f} min).", flush=True)

    if run_tests:
        test_scripts = [
            REPO_ROOT / "tests" / "test_data.py",
            REPO_ROOT / "tests" / "test_leakage.py",
            REPO_ROOT / "tests" / "test_leakage_canaries.py",
            REPO_ROOT / "tests" / "test_bundle.py",
            REPO_ROOT / "tests" / "test_parity.py",
        ]
        existing = [p for p in test_scripts if p.is_file()]
        if existing:
            print(f"\nRunning {len(existing)} automated test suites ...", flush=True)
            for tp in existing:
                print(f"  -> {tp.name}", flush=True)
                subprocess.check_call([sys.executable, str(tp)], cwd=str(REPO_ROOT))
            print("All automated Python/Node tests PASSED.", flush=True)


if __name__ == "__main__":
    skip_t = "--no-tests" in sys.argv
    main(run_tests=not skip_t)
