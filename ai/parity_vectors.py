"""
StrikeSense PS08 — Section 8 + Gate G18 Parity Vectors.
- 200 RadarNet v3 vectors (Gate G6 <= 1e-4)
- 200 ImpactNet vectors (Gate G6 <= 1e-4)
- 400 Champion v4 vectors (Gate G18 <= 1e-5!)
- 200 CountNet Poisson vectors + 200 HGB v4 tree vectors (Gate G18 <= 1e-5!)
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
    arena_res: dict[str, Any] | None = None,
    n_samples: int = 200,
) -> dict[str, Any]:
    rng = np.random.default_rng(SEED + 101)

    # ---- 200 random RadarNet v3 rows ----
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
            "p_cal": round(float(cal_r[i]), 8),
            "p_raw": round(float(raw_r[i]), 8),
            "p_min": round(float(per_r[:, i].min()), 8),
            "p_max": round(float(per_r[:, i].max()), 8),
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
                "te": round(te_val, 8),
                "ap_logn": round(logn_val, 8),
                "airport_id": str(aps[idx]),
                "species_id": sid,
                "p_cal": round(float(cal_i[i]), 8),
                "p_raw": round(float(raw_i[i]), 8),
                "p_min": round(float(per_i[:, i].min()), 8),
                "p_max": round(float(per_i[:, i].max()), 8),
            }
        )

    out: dict[str, Any] = {
        "n_per_model": int(n_samples),
        "tolerance": 1e-4,
        "champion_tolerance": 1e-5,
        "radar": radar_vectors,
        "impact": impact_vectors,
    }

    # ---- Gate G18: 400 random Champion v4 vectors + 200 CountNet vectors (< 1e-5) ----
    if arena_res is not None:
        champ_idx = rng.choice(len(X_rad), size=min(400, len(X_rad)), replace=False)
        champ_idx.sort()
        p_champ_all = arena_res["preds"]["champ_all"]
        cnt_all = arena_res["preds"]["cnt_all"]
        out["champion"] = [
            {
                "row_idx": int(idx),
                "p_cal": round(float(p_champ_all[idx]), 8),
                "exp_count": round(float(cnt_all[idx]), 8),
            }
            for idx in champ_idx
        ]
        # Also test HGB tree evaluator directly on 200 rows so JS tree engine is parity-verified too!
        from ai.arena import eval_hgb_exported_raw
        from ai.train_radar import apply_platt, sigmoid

        hgb_idx = champ_idx[:200]
        hgb_raw = sigmoid(eval_hgb_exported_raw(arena_res["champion_model"]["hgb_v4"]["exported"], radar_data["X_v4"][hgb_idx]))
        hgb_cal = apply_platt(hgb_raw, arena_res["champion_model"]["hgb_v4"]["platt"])
        out["hgb_trees"] = [
            {"row_idx": int(idx), "p_cal": round(float(hgb_cal[i]), 8)}
            for i, idx in enumerate(hgb_idx)
        ]

    return out
