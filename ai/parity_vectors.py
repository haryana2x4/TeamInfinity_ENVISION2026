"""
StrikeSense PS08 — Section 8 Parity Vectors (200 deterministic rows per model).
Used by tests/test_parity.py (Node) and docs/test.html (browser) to verify
JS vs Python inference max_abs_diff <= 1e-4 (Gate G6).
"""
from __future__ import annotations

from typing import Any

import numpy as np

from ai.config import SEED
from ai.train_impact import predict_impact_ensemble
from ai.train_radar import predict_radar_ensemble


def build_parity_vectors(
    radar_data: dict[str, Any],
    radar_res: dict[str, Any],
    impact_data: dict[str, Any],
    impact_res: dict[str, Any],
    n_samples: int = 200,
) -> dict[str, Any]:
    rng = np.random.default_rng(SEED + 101)

    # ---- 200 random RadarNet rows (spanning VALID + TEST + 2026) ----
    X_rad = radar_data["X_log"]
    rad_idx = rng.choice(len(X_rad), size=min(n_samples, len(X_rad)), replace=False)
    rad_idx.sort()
    X_r_sub = X_rad[rad_idx].astype(np.float32)  # exact Float32 stored in bundle x_b64!
    cal_r, raw_r, per_r = predict_radar_ensemble(
        X_r_sub.astype(np.float64),
        radar_res["scaler_mean"],
        radar_res["scaler_std"],
        radar_res["nets"],
        radar_res["platt"],
    )
    radar_vectors = [
        {
            "row_idx": int(idx),
            "p_cal": round(float(cal_r[i]), 6),
            "p_raw": round(float(raw_r[i]), 6),
            "p_min": round(float(per_r[:, i].min()), 6),
            "p_max": round(float(per_r[:, i].max()), 6),
        }
        for i, idx in enumerate(rad_idx)
    ]

    # ---- 200 random ImpactNet rows (from VALID + TEST) ----
    X_imp = impact_data["X"]
    sp_ids = impact_data["species_ids"]
    aps = impact_data["airports"]
    kept_map = {sid: idx for idx, sid in enumerate(impact_data["species_kept"])}
    other_idx = int(impact_data["other_index"])

    va_te_idx = np.where(impact_data["masks"]["valid"] | impact_data["masks"]["test"])[0]
    imp_idx = rng.choice(va_te_idx, size=min(n_samples, len(va_te_idx)), replace=False)
    imp_idx.sort()
    X_i_sub = X_imp[imp_idx]
    cal_i, raw_i, per_i = predict_impact_ensemble(X_i_sub, impact_res["nets"], impact_res["platt"])

    impact_vectors = []
    for i, idx in enumerate(imp_idx):
        sid = str(sp_ids[idx])
        k_idx = int(kept_map.get(sid, other_idx))
        te_val = float(X_i_sub[i, other_idx + 1])
        logn_val = float(X_i_sub[i, other_idx + 2])
        impact_vectors.append(
            {
                "kept_idx": k_idx,
                "te": round(te_val, 6),
                "ap_logn": round(logn_val, 6),
                "airport_id": str(aps[idx]),
                "species_id": sid,
                "p_cal": round(float(cal_i[i]), 6),
                "p_raw": round(float(raw_i[i]), 6),
                "p_min": round(float(per_i[:, i].min()), 6),
                "p_max": round(float(per_i[:, i].max()), 6),
            }
        )

    return {
        "n_per_model": int(n_samples),
        "tolerance": 1e-4,
        "radar": radar_vectors,
        "impact": impact_vectors,
    }
