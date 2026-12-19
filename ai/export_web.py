"""
StrikeSense PS08 — Section 8 Web Bundle Exporter (docs/data/bundle.js).
Packs window.STRIKESENSE with 6-sig-fig float rounding, Base64 Float32 x_b64,
S1 Evidence Receipts provenance map ("prov"), Beat-the-AI TEST pool, and S5 mutation ledger.
"""
from __future__ import annotations

import base64
import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np

from ai.config import (
    ALLOW_ENRICHMENT,
    DOCS_DATA_DIR,
    FORBIDDEN_INPUTS,
    IMPACT_TEST_YEARS,
    IMPACT_TRAIN_YEARS,
    IMPACT_VALID_YEARS,
    R5_STATEMENT,
    RADAR_FORECAST_YEAR,
    RADAR_LOG1P_INDICES,
    RADAR_OCCLUSION_FAMILIES,
    RADAR_PERM_FAMILIES,
    RADAR_TEST_YEARS,
    RADAR_TRAIN_YEARS,
    RADAR_VALID_YEARS,
    SEED,
    WORK_DIR,
)


def _round_sig(val: float, sig: int = 6) -> float:
    if not math.isfinite(val):
        return 0.0
    if val == 0.0:
        return 0.0
    return float(f"{val:.{sig}g}")


def _sanitize(obj: Any, sig: int = 6, exact_keys: set[str] | None = None) -> Any:
    if isinstance(obj, (bool, np.bool_)):
        return bool(obj)
    if isinstance(obj, (int, np.integer)):
        return int(obj)
    if isinstance(obj, (float, np.floating)):
        if sig >= 15:
            return float(obj) if math.isfinite(float(obj)) else 0.0
        return _round_sig(float(obj), sig)
    if isinstance(obj, np.ndarray):
        return [_sanitize(v, sig, exact_keys) for v in obj.tolist()]
    if isinstance(obj, list):
        return [_sanitize(v, sig, exact_keys) for v in obj]
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            ks = str(k)
            if exact_keys and ks in exact_keys:
                out[ks] = _sanitize(v, 16, exact_keys)
            elif ks in ("W", "b", "w", "mean", "std", "platt", "weights", "parity", "champion_model", "count_model"):
                out[ks] = _sanitize(v, 9, exact_keys)
            else:
                out[ks] = _sanitize(v, sig, exact_keys)
        return out
    return obj


def build_provenance_map(loaded: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """
    S1 Evidence Receipts ("every number shows its work"):
    Every numeric display family in the UI maps to {field, module, function, denominator, formula}.
    """
    n_tot = int(len(loaded["df"]))
    return {
        "kpi.reports": {
            "field": "cubes.ysgd -> sum(n)",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "build_cubes_and_stats() / aggregateDashboard()",
            "denominator": "Filtered strike rows (all airports, years in active range)",
            "formula": "Sum of strike counts across matching (year, state, group, damage) cells.",
        },
        "kpi.dmg_share": {
            "field": "cubes.ysgd -> sum(n where d in {M,M?,S,D}) / sum(n where d != U)",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "aggregateDashboard()",
            "denominator": "Filtered strikes with a recorded (non-blank) damage level",
            "formula": "Damaging reports divided by reports with known damage code (blank 'U' excluded from denominator).",
        },
        "kpi.unk_dmg": {
            "field": "cubes.ysgd -> sum(n where d == U) / sum(n)",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "aggregateDashboard()",
            "denominator": "All filtered strike reports",
            "formula": "Share of reports with blank damage_level mapped to 'U' (never treated as no damage).",
        },
        "kpi.airports": {
            "field": "cubes.ayd -> distinct airport index a with n > 0",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "aggregateAirports()",
            "denominator": "Non-Foreign known airports in ayd cube (>=50 all-time reports)",
            "formula": "Count of distinct airports in ayd with >=1 matching report under active year/state/damage filters.",
        },
        "kpi.fatal": {
            "field": "cubes.ysgd -> sum(f)",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "aggregateDashboard()",
            "denominator": "All filtered strike reports (descriptive outcome only)",
            "formula": "Count of strike rows where fatalities field is non-blank (never used as model input).",
        },
        "chart.trend": {
            "field": "cubes.ysgd grouped by year",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "aggregateDashboard()",
            "denominator": "Per-year filtered reports (bars) & known-damage reports (line)",
            "formula": "Annual report count and damaging share of known-damage reports.",
        },
        "chart.species": {
            "field": "cubes.ysgd grouped by species_group (n_known >= 20)",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "aggregateDashboard() + wilsonCI()",
            "denominator": "Known-damage strikes per species group (min n >= 20)",
            "formula": "Damaging / known-damage share with Wilson 95% binomial confidence interval.",
        },
        "chart.severity": {
            "field": "cubes.ysgd grouped by era & damage code",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "aggregateDashboard()",
            "denominator": "Total filtered reports within each era",
            "formula": "Percentage share of each damage code (N, M, M?, S, D, U) per era.",
        },
        "chart.states": {
            "field": "cubes.ysgd grouped by state",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "aggregateDashboard() + wilsonCI()",
            "denominator": "State known-damage strikes (colour) & total reports (size class)",
            "formula": "State damaging share of known damage and Wilson 95% lower bound.",
        },
        "table.airports": {
            "field": "cubes.ayd grouped by airport a",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "aggregateAirports() + wilsonCI()",
            "denominator": "Known-damage strikes per airport (default ranked by Wilson lower bound, n >= 100)",
            "formula": "Damaging share, 95% Wilson lower bound, unknown-damage share, and active year span.",
        },
        "panel.priorities": {
            "field": "cubes.ysgd / cubes.aegd / cubes.ayd",
            "module": "ai/cubes.py -> docs/js/stats.js",
            "function": "computePriorities()",
            "denominator": "Scope filtered reports & 5-year vs prior-5-year windows",
            "formula": "Top 3 species groups by damaging count with Wilson 95% CI, 5-year trend delta, and evidence tier.",
        },
        "insight.cards": {
            "field": "cubes.ysgd + cubes.ayd + stats.drift",
            "module": "ai/cubes.py -> docs/js/dashboard.js",
            "function": "buildInsightCards()",
            "denominator": "Current active dashboard filter slice",
            "formula": "Six templated diagnostics computed directly from active cube aggregations.",
        },
        "radar.prob": {
            "field": "radar.nets[0..4] + radar.scaler + radar.platt + radar.rows.x_b64",
            "module": "ai/train_radar.py -> docs/js/ai.js",
            "function": "predictRadar()",
            "denominator": "5-network ReLU MLP ensemble trained on 5,456 TRAIN rows (2000–2021)",
            "formula": "p = sigmoid(a * logit(mean_k MLP_k((x - mean)/std)) + b), Platt fitted on VALID.",
        },
        "radar.agreement": {
            "field": "radar.nets[0..4] + radar.platt",
            "module": "ai/train_radar.py -> docs/js/ai.js",
            "function": "predictRadar()",
            "denominator": "5 independent random-seed RadarNet MLPs (seeds 0..4)",
            "formula": "Minimum to maximum Platt-calibrated probability across the 5 neural networks.",
        },
        "radar.conformal": {
            "field": "radar.conformal.q + metrics.conformal_audit",
            "module": "ai/train_radar.py -> docs/js/ai.js",
            "function": "fit_split_conformal() / radarConformal()",
            "denominator": "496 VALID airport-years (alpha = 0.10)",
            "formula": "Yes in set iff (1 - p) <= q; No in set iff p <= q; singleton = Confident, both = Toss-up.",
        },
        "radar.band_obs": {
            "field": "metrics.radar.bands_test",
            "module": "ai/evaluate.py",
            "function": "compute_band_table()",
            "denominator": "496 held-out TEST airport-years (2024–2025)",
            "formula": "Observed damaging-year rate among TEST rows falling in the same predicted risk band.",
        },
        "radar.occlusion": {
            "field": "radar.nets + radar.occlusion_families",
            "module": "docs/js/ai.js",
            "function": "radarOcclusion()",
            "denominator": "Live inference diff against TRAIN-mean (scaled 0) family substitution",
            "formula": "Delta p = p(actual inputs) - p(family inputs set to TRAIN mean).",
        },
        "radar.outcome": {
            "field": "radar.rows.label / n_rep / n_dmg + dict.airports.n_2026",
            "module": "ai/panel.py -> ai/export_web.py",
            "function": "build_radar_panel()",
            "denominator": "Observed strikes for that airport in target year",
            "formula": "Actual reported damaging indicator (1 if n_dmg >= 1 else 0) for 2000–2025; partial counter for 2026.",
        },
        "radar.whatif": {
            "field": "radar.nets + live modified (n_l1, d_l1, dshare_l1)",
            "module": "docs/js/ai.js",
            "function": "predictRadarFromRaw()",
            "denominator": "Live approximate perturbation of t-1 counts (other 17 inputs fixed)",
            "formula": "Re-runs 5 MLPs after setting log1p(n_l1), log1p(d_l1), and dshare_l1 = d_l1 / n_l1.",
        },
        "sim.prob": {
            "field": "impact.nets[0..4] + impact.platt + impact.airport_te",
            "module": "ai/train_impact.py -> docs/js/ai.js",
            "function": "predictImpact()",
            "denominator": "5-network ReLU MLP ensemble trained on 73,566 known-damage TRAIN rows (2010–2021)",
            "formula": "p = sigmoid(a * logit(mean_k MLP_k([one_hot(species), airport_te, ap_logn])) + b).",
        },
        "sim.observed": {
            "field": "dict.species[i].(n_train, obs_train, n_recent, obs_recent, ser_rate)",
            "module": "ai/panel.py -> ai/cubes.py",
            "function": "build_impact_dataset() / build_cubes_and_stats()",
            "denominator": "Known-damage strikes for selected species in 2010–2021 and 2022–2025",
            "formula": "Descriptive observed damaging shares per era plus serious (S+D) Wilson 95% CI (n >= 20).",
        },
        "sim.decomp": {
            "field": "impact.mean_airport_te + impact.mean_ap_logn + impact.nets",
            "module": "docs/js/ai.js",
            "function": "predictImpact() vs airport-mean baseline",
            "denominator": "TRAIN-mean airport encoding baseline",
            "formula": "Species baseline = p(species, TRAIN-mean airport); Airport shift = p(species, airport) - baseline.",
        },
        "lab.live": {
            "field": "radar.rows (TRAIN 5,456 / VALID 496 / TEST 496)",
            "module": "docs/js/lab.js",
            "function": "trainBrowserMLP()",
            "denominator": "In-browser Adam 20-32-16-1 ReLU/Sigmoid trainer evaluated on VALID & TEST",
            "formula": "Binary cross-entropy with L2=1e-3, lr=0.003, batch=64; PR-AUC & ROC-AUC computed in JS.",
        },
        "game.score": {
            "field": "game.rounds (496 held-out TEST airport-years)",
            "module": "ai/export_web.py -> docs/js/game.js",
            "function": "startGame()",
            "denominator": "10 rounds (5 damaging + 5 non-damaging sampled from TEST)",
            "formula": "Human accuracy vs RadarNet accuracy (Yes at p >= 0.5) on unseen 2024–2025 outcomes.",
        },
        "metrics.radar": {
            "field": "metrics.radar & metrics.baselines.radar",
            "module": "ai/evaluate.py",
            "function": "evaluate_all() + clustered_bootstrap_ci()",
            "denominator": "496 VALID / 496 TEST rows; 1,000 airport-clustered bootstrap repeats",
            "formula": "PR-AUC, ROC-AUC, Brier, log-loss, ECE, slices, permutation drops, and 95% CIs.",
        },
        "metrics.impact": {
            "field": "metrics.impact & metrics.baselines.impact",
            "module": "ai/evaluate.py",
            "function": "evaluate_all() + clustered_bootstrap_ci()",
            "denominator": "15,991 VALID / 20,667 TEST rows; 1,000 airport-clustered bootstrap repeats",
            "formula": "PR-AUC, ROC-AUC, Brier, ECE, lift over base rate, and species calibration gap.",
        },
        "meta.audit": {
            "field": "meta.files, meta.airport_counts, meta.serious_drift, stats.drift",
            "module": "ai/data.py -> ai/export_web.py",
            "function": "load_and_verify_all()",
            "denominator": f"{n_tot:,} verified raw strike rows (4 SHA-256 locked files)",
            "formula": "Exact SHA-256 verification, airport-count reconciliation, and descriptive serious-damage drift.",
        },
        "parity.check": {
            "field": "parity.radar (200) & parity.impact (200)",
            "module": "ai/parity_vectors.py -> docs/js/ai.js",
            "function": "build_parity_vectors() / runParityCheck()",
            "denominator": "400 random model evaluations (200 RadarNet + 200 ImpactNet)",
            "formula": "max |p_JS - p_Python| <= 1e-4 across all 400 test vectors.",
        },
        "mutations.check": {
            "field": "mutations (caught / total)",
            "module": "tests/test_mutations.py",
            "function": "run_mutation_suite()",
            "denominator": "Deliberately corrupted temporary copies of bundle.js (never real bundle)",
            "formula": "Count of injected corruptions detected by parity, reconciliation, schema & receipt gates.",
        },
        "sky.haze": {
            "field": "cubes.ysgd unknown-damage share / dict.airports unknown shares + conformal",
            "module": "docs/js/sky.js",
            "function": "setSkyState()",
            "denominator": "Active scope strike reports (Dashboard) or selected airport reports (Radar/Simulator)",
            "formula": "Fog of the Unknown opacity proportional to computed unknown-damage/species share + Toss-up bonus.",
        },
        "verdict.summary": {
            "field": "stats.drift + cubes + metrics.radar + metrics.impact + arena",
            "module": "ai/evaluate.py -> docs/js/verdict.js",
            "function": "renderVerdict()",
            "denominator": "Full 1990–2025 complete records & held-out 2024–2025 TEST evaluations",
            "formula": "Templated conclusion sentences populated strictly from bundle metrics and cubes.",
        },
        "arena.leaderboard": {
            "field": "arena.leaderboard (7 contenders across CV-OOF, VALID, frozen TEST)",
            "module": "ai/arena.py",
            "function": "run_model_arena() + _eval_contenders_clustered_boot()",
            "denominator": "1,488 CV-OOF / 496 VALID / 496 TEST rows; 1,000 airport-clustered bootstrap repeats",
            "formula": "PR-AUC, ROC-AUC, Brier, ECE & paired CIs across All, Non-Trivial [0.15, 0.85], and Small (< median) slices.",
        },
        "arena.lift": {
            "field": "arena.lift.test / arena.lift.valid",
            "module": "ai/arena.py",
            "function": "compute_inspection_lift()",
            "denominator": "248 eligible airports ranked per year at top-k inspection budgets",
            "formula": "Damaging airport-years caught in top k per year compared against B0 airport prior and random.",
        },
        "count.pred": {
            "field": "arena.count_model + radar.rows.x_v4_b64",
            "module": "ai/arena.py -> docs/js/ai.js",
            "function": "predictCountV4()",
            "denominator": "Expected damaging strike count E[n_damaging | <= t-1] + VALID 90% split-conformal interval",
            "formula": "yhat = exp(f_count(x)); 90% interval = [max(0, yhat - q*sqrt(yhat+0.5)), yhat + q*sqrt(yhat+0.5)].",
        },
        "count.metrics": {
            "field": "arena.count_model.metrics",
            "module": "ai/arena.py",
            "function": "run_model_arena()",
            "denominator": "496 VALID & 496 TEST airport-years",
            "formula": "Poisson deviance, MAE, RMSE, and 90% conformal empirical coverage vs Prior Mean and Last-Year baselines.",
        },
        "radar.rank": {
            "field": "arena.champion_model + radar.rows (all 248 airports in selected year)",
            "module": "docs/js/ai.js",
            "function": "predictRadarAirportContext()",
            "denominator": "All 248 eligible airports in target year & airport's own TRAIN prior b0",
            "formula": "Rank among 248 airports, surprise = p_hat - airport_TRAIN_prior, and lift = p_hat / max(0.01, b0).",
        },
        "murmuration.scale": {
            "field": "cubes.ysgd -> total filtered reports / active canvas birds",
            "module": "docs/js/murmuration.js",
            "function": "StrikeMurmuration.getMetrics()",
            "denominator": "Active filtered strike rows represented across adaptive bird particle pool",
            "formula": "reports_per_bird k = max(1, round(total_reports / active_birds)).",
        },
    }


def export_bundle(
    loaded: dict[str, Any],
    radar_data: dict[str, Any],
    radar_res: dict[str, Any],
    impact_data: dict[str, Any],
    impact_res: dict[str, Any],
    cubes_pkg: dict[str, Any],
    metrics: dict[str, Any],
    parity: dict[str, Any],
    arena_res: dict[str, Any] | None = None,
    out_path: Path | None = None,
    verbose: bool = True,
) -> Path:
    DOCS_DATA_DIR.mkdir(parents=True, exist_ok=True)
    out_p = out_path or (DOCS_DATA_DIR / "bundle.js")

    ap_id_to_idx = cubes_pkg["ap_id_to_idx"]
    panel = radar_data["panel"]
    X_log = radar_data["X_log"]
    X_v4 = radar_data["X_v4"]

    # Pack RadarNet 20-feature rows & v4 45-feature rows with Float32 little-endian base64
    x_f32 = np.asarray(X_log, dtype="<f4")
    x_b64 = base64.b64encode(x_f32.tobytes()).decode("ascii")
    x_v4_f32 = np.asarray(X_v4, dtype="<f4")
    x_v4_b64 = base64.b64encode(x_v4_f32.tobytes()).decode("ascii")

    radar_rows = {
        "n_rows": int(len(panel)),
        "n_feats": int(X_log.shape[1]),
        "n_feats_v4": int(X_v4.shape[1]),
        "a": [int(ap_id_to_idx[aid]) for aid in panel["airport_id"].tolist()],
        "year": panel["year"].astype(int).tolist(),
        "split": panel["split_code"].astype(int).tolist(),
        "label": [int(v) if sp != 3 else -1 for v, sp in zip(panel["y_damage"].tolist(), panel["split_code"].tolist())],
        "n_rep": panel["n_reports"].astype(int).tolist(),
        "n_dmg": panel["n_damaging"].astype(int).tolist(),
        "b0": [round(float(v), 5) for v in panel["b0_prior"].tolist()],
        "x_b64": x_b64,
        "x_v4_b64": x_v4_b64,
    }

    # ImpactNet airport_te map keyed by airport index string for sim_airports (>=50 TRAIN rows)
    impact_ap_te = {}
    for aid in impact_data["sim_airports"]:
        a_idx = ap_id_to_idx[aid]
        impact_ap_te[str(a_idx)] = [
            round(float(impact_data["te_map"][aid]), 6),
            round(float(impact_data["logn_map"][aid]), 6),
            int(impact_data["n_train_map"][aid]),
        ]

    # Beat-the-AI pool: strictly from the 496 held-out TEST (2024-2025) airport-years using Champion probability!
    te_mask = radar_data["masks"]["test"]
    te_panel = panel.loc[te_mask].reset_index(drop=True)
    p_te = arena_res["preds"]["champ_te"] if arena_res is not None else radar_res["preds"]["te"]
    cnt_te = arena_res["preds"]["cnt_te"] if arena_res is not None else None
    game_rounds = []
    for i, r in te_panel.iterrows():
        game_rounds.append(
            {
                "a": int(ap_id_to_idx[r["airport_id"]]),
                "year": int(r["year"]),
                "prev": [
                    [int(r["n_l3"]), int(r["d_l3"])],
                    [int(r["n_l2"]), int(r["d_l2"])],
                    [int(r["n_l1"]), int(r["d_l1"])],
                ],
                "y": int(r["y_damage"]),
                "n_dmg": int(r["n_damaging"]),
                "p": round(float(p_te[i]), 6),
                "exp_cnt": round(float(cnt_te[i]), 3) if cnt_te is not None else None,
            }
        )

    # Read S5 mutation summary if already generated by tests/test_mutations.py
    mut_path = WORK_DIR / "mutations_summary.json"
    mutations_data = None
    if mut_path.is_file():
        mutations_data = json.loads(mut_path.read_text(encoding="utf-8"))

    # Add impact airport count into meta.airport_counts
    ap_counts = dict(loaded["airport_counts"])
    ap_counts["impact_airports_train_ge50"] = int(len(impact_data["sim_airports"]))

    arena_payload = None
    if arena_res is not None:
        cm = arena_res["champion_model"]
        arena_payload = {
            "champion_rule": arena_res["champion_rule"],
            "champion_key": arena_res["champion_key"],
            "champion_label": arena_res["champion_label"],
            "logreg_verdict": arena_res["logreg_verdict"],
            "logreg_verdict_short": arena_res["logreg_verdict_short"],
            "beats_b0_clear": arena_res["beats_b0_clear"],
            "beats_b0_nontrivial_clear": arena_res["beats_b0_nontrivial_clear"],
            "beats_b2_20_clear": arena_res["beats_b2_20_clear"],
            "beats_b2_v4_clear": arena_res["beats_b2_v4_clear"],
            "slice_meta": radar_data["slice_meta"],
            "features_v4": arena_res["features_v4"],
            "occlusion_families_v4": arena_res["occlusion_families_v4"],
            "scaler_v4": {
                "mean": arena_res["scaler_v4_mean"].tolist(),
                "std": arena_res["scaler_v4_std"].tolist(),
            },
            "leaderboard": arena_res["leaderboard"],
            "before_after": arena_res["before_after"],
            "lift": arena_res["lift"],
            "champion_model": {
                "key": cm["key"],
                "bands": cm["bands"],
                "band_note": cm["band_note"],
                "conformal": cm["conformal"],
                "conformal_test_audit": cm["conformal_test_audit"],
                "logreg_v4": cm["logreg_v4"],
                "mlp_v4": {
                    "hidden": cm["mlp_v4"]["hidden"],
                    "alpha": cm["mlp_v4"]["alpha"],
                    "nets": [{"W": n["W_np"], "b": n["b_np"]} for n in cm["mlp_v4"]["nets"]],
                    "curves": cm["mlp_v4"]["curves"],
                    "platt": cm["mlp_v4"]["platt"],
                },
                "hgb_v4": cm["hgb_v4"],
                "blend_v4": cm["blend_v4"],
            },
            "count_model": arena_res["count_model"],
        }

    bundle = {
        "meta": {
            "schema_version": "4.0-crush",
            "build_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "seed": SEED,
            "allow_enrichment": ALLOW_ENRICHMENT,
            "r5_statement": R5_STATEMENT,
            "files": loaded["files"],
            "rows_total": int(len(loaded["df"])),
            "rows_1990_2025": int((~loaded["df"]["partial_year"]).sum()),
            "rows_2026": int(loaded["df"]["partial_year"].sum()),
            "exact_duplicates": int(loaded["exact_duplicates"]),
            "species_coverage": float(loaded["species_coverage"]),
            "other_top20": loaded["other_top20"],
            "years": [1990, 2025],
            "partial_year": RADAR_FORECAST_YEAR,
            "airport_counts": ap_counts,
            "splits": {
                "radar": {
                    "train": [RADAR_TRAIN_YEARS[0], RADAR_TRAIN_YEARS[1], int(radar_data["masks"]["train"].sum())],
                    "valid": [RADAR_VALID_YEARS[0], RADAR_VALID_YEARS[1], int(radar_data["masks"]["valid"].sum())],
                    "test": [RADAR_TEST_YEARS[0], RADAR_TEST_YEARS[1], int(radar_data["masks"]["test"].sum())],
                    "forecast": RADAR_FORECAST_YEAR,
                },
                "impact": {
                    "train": [IMPACT_TRAIN_YEARS[0], IMPACT_TRAIN_YEARS[1], int(impact_data["masks"]["train"].sum())],
                    "valid": [IMPACT_VALID_YEARS[0], IMPACT_VALID_YEARS[1], int(impact_data["masks"]["valid"].sum())],
                    "test": [IMPACT_TEST_YEARS[0], IMPACT_TEST_YEARS[1], int(impact_data["masks"]["test"].sum())],
                },
            },
            "forbidden_inputs": sorted(FORBIDDEN_INPUTS),
            "serious_drift": loaded["serious_drift"],
        },
        "dict": cubes_pkg["dict"],
        "cubes": cubes_pkg["cubes"],
        "radar": {
            "features": radar_res["features"],
            "log1p_indices": RADAR_LOG1P_INDICES,
            "chosen_hidden": radar_res["chosen_hidden"],
            "chosen_alpha": radar_res["chosen_alpha"],
            "scaler": {
                "mean": radar_res["scaler_mean"].tolist(),
                "std": radar_res["scaler_std"].tolist(),
            },
            "nets": [{"W": n["W_np"], "b": n["b_np"]} for n in radar_res["nets"]],
            "platt": radar_res["platt"],
            "bands": radar_res["bands"],
            "band_note": radar_res["band_note"],
            "conformal": radar_res["conformal"],
            "eligible": [int(ap_id_to_idx[aid]) for aid in radar_data["eligible_ids"]],
            "rows": radar_rows,
            "cv_grid": radar_res["cv_grid"],
            "families": RADAR_PERM_FAMILIES,
            "occlusion_families": RADAR_OCCLUSION_FAMILIES,
        },
        "impact": {
            "species_kept": impact_data["species_kept"],
            "other_index": int(impact_data["other_index"]),
            "input_dim": int(impact_data["other_index"] + 3),
            "airport_te": impact_ap_te,
            "airport_species": cubes_pkg["airport_species"],
            "m0": float(impact_data["m0"]),
            "smoothing": float(impact_data["smoothing"]),
            "mean_airport_te": float(impact_data["mean_airport_te"]),
            "mean_ap_logn": float(impact_data["mean_ap_logn"]),
            "nets": [{"W": n["W_np"], "b": n["b_np"]} for n in impact_res["nets"]],
            "platt": impact_res["platt"],
        },
        "metrics": metrics,
        "arena": arena_payload,
        "training": {
            "radar": radar_res["training_curves"],
            "impact": impact_res["training_curves"],
        },
        "game": {
            "rounds": game_rounds,
        },
        "stats": cubes_pkg["stats"],
        "parity": parity,
        "prov": build_provenance_map(loaded),
        "mutations": mutations_data,
    }

    clean_bundle = _sanitize(bundle, sig=6, exact_keys={"t"})
    payload = "window.STRIKESENSE = " + json.dumps(clean_bundle, separators=(",", ":"), ensure_ascii=True) + ";\n"
    out_p.write_text(payload, encoding="utf-8")

    sz_bytes = out_p.stat().st_size
    assert sz_bytes <= 10 * 1024 * 1024, f"Bundle exceeded 10 MB budget: {sz_bytes:,} B"

    if verbose:
        print(
            f"[Export] Wrote {out_p} ({sz_bytes:,} B = {sz_bytes / (1024*1024):.2f} MB <= 10 MB) | "
            f"ysgd cells={len(cubes_pkg['cubes']['ysgd']['data'])//6:,} | "
            f"ayd cells={len(cubes_pkg['cubes']['ayd']['data'])//5:,} | "
            f"aegd cells={len(cubes_pkg['cubes']['aegd']['data'])//5:,} | "
            f"prov keys={len(bundle['prov'])}"
        )
    return out_p
