"""
StrikeSense PS08 — Gate G16 Automated Leakage Canaries (v4 CRUSH Edition).

Standalone, forward-compatible leakage verification suite:
  - Structural Guards: FORBIDDEN_INPUTS disjointness + strict temporal ordering
    max(train_year) < min(valid_year) < min(test_year) < forecast_year.
  - Canary A (Shuffled Labels): Permutes y_train (seed=99), trains fast
    LogisticRegression + HistGradientBoostingClassifier on the real RadarNet
    feature matrix (`X_v4` if present, else `X_log`), and asserts VALID ROC-AUC
    is near chance (0.40 <= roc <= 0.60) and VALID PR-AUC is within +/-0.08 of
    the VALID base rate (~0.585).
  - Canary B (Deliberate Future-Feature Injection): On an in-memory throwaway
    copy of the panel, injects `n_damaging_t` (current year t) — plus a stealth
    log1p-renamed copy — and asserts `detect_future_leakage(panel, X, feature_names)`
    passes cleanly on untouched features (0 false positives) AND catches both
    injected future leaks via raw <= t-1 checks + correlation/ROC/MI spikes.
  - Canary C (Max Source Year <= year - 1): Dynamically verifies ALL active
    features (`X_v4` / `v4_features` if present, else 20-feature `X_log`) match
    strictly-past (`year <= t - 1`) raw recomputation to < 1e-9 (max_abs_diff == 0.0)
    across TRAIN, VALID, TEST, and 2026 FORECAST via both direct raw-row
    recomputation and universal counterfactual year >= t causal invariance.

Writes structured JSON audit to `work/leakage_canaries_report.json`.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.feature_selection import mutual_info_classif
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ai.config import (
    FORBIDDEN_INPUTS,
    RADAR_FEATURES,
    RADAR_LOG1P_FEATURES,
    SEED,
    WORK_DIR,
)
from ai.data import load_and_verify_all
from ai.panel import build_radar_panel

try:
    from ai.config import RADAR_V4_LOG1P_FEATURES
except ImportError:
    RADAR_V4_LOG1P_FEATURES = []

try:
    from ai.panel import compute_v4_panel_features
except ImportError:
    compute_v4_panel_features = None

# Suspicious current-year naming patterns (beyond FORBIDDEN_INPUTS)
_FUTURE_NAME_PATTERNS = [
    re.compile(r"^(n_damaging|n_reports|n_serious|y_damage|y_serious|dshare|dmg_share|fatal).*_t$", re.IGNORECASE),
    re.compile(r"(^|_)lead\d*$", re.IGNORECASE),
    re.compile(r"(^|_)future(_|$)", re.IGNORECASE),
    re.compile(r"(^|_)target(_|$)", re.IGNORECASE),
]

# Physical / statistical ceilings for a strictly-past (<= t-1) single feature
# predicting stochastic next-year airport damage y_t (base rate ~0.51-0.61)
_MAX_CLEAN_SINGLE_ROC = 0.92
_MAX_CLEAN_MI_NATS = 0.45
_MAX_CLEAN_SPEARMAN_NDMG_T = 0.92


def extract_radar_matrix(panel_res: dict[str, Any]) -> tuple[np.ndarray, list[str], str]:
    """
    Dynamically select the active RadarNet feature matrix:
    uses `X_v4` + `v4_features` if present in `build_radar_panel()`,
    otherwise falls back cleanly to the 20-feature `X_log` + `RADAR_FEATURES`.
    """
    if panel_res.get("X_v4") is not None:
        X = np.asarray(panel_res["X_v4"], dtype=np.float64)
        names = (
            panel_res.get("v4_features")
            or panel_res.get("feature_names_v4")
            or panel_res.get("feature_names")
        )
        if names is None:
            names = [f"v4_feat_{i}" for i in range(X.shape[1])]
        else:
            names = list(names)
        source = "X_v4"
    else:
        X = np.asarray(panel_res["X_log"], dtype=np.float64)
        names = list(panel_res.get("feature_names") or RADAR_FEATURES)
        source = "X_log"

    panel = panel_res["panel"]
    assert X.ndim == 2, f"Expected 2D feature matrix, got shape {X.shape}"
    assert X.shape[0] == len(panel), f"Row mismatch: X has {X.shape[0]} vs panel {len(panel)}"
    assert X.shape[1] == len(names), f"Col mismatch: X has {X.shape[1]} vs {len(names)} feature names"
    assert np.isfinite(X).all(), f"Non-finite values (NaN/Inf) found in {source}!"
    return X, names, source


def recompute_base20_from_raw(df: pd.DataFrame, aid: str, t: int, as_float32: bool = False) -> dict[str, float]:
    """
    Independently recompute all 20 base RadarNet features (post-log1p where
    applicable) strictly from raw strike rows with `df["year"] <= t - 1`.
    If `as_float32=True`, applies the exact Float32->Float64 quantization used by X_v4.
    """
    past_all = df[df["year"] <= t - 1]
    if len(past_all) > 0:
        assert int(past_all["year"].max()) <= t - 1, "Raw filter violated <= t - 1!"

    past_ap = past_all[(past_all["airport_id_clean"] == aid) & (~past_all["is_foreign"])]

    def cnt_yr(sub_df: pd.DataFrame, y_val: int) -> tuple[int, int, int]:
        s = sub_df[sub_df["year"] == y_val]
        return int(len(s)), int(s["is_damaging"].sum()), int(s["is_serious"].sum())

    n1, d1, s1 = cnt_yr(past_ap, t - 1)
    n2, d2, s2 = cnt_yr(past_ap, t - 2)
    n3, d3, s3 = cnt_yr(past_ap, t - 3)
    dshare1 = (d1 / n1) if n1 > 0 else 0.0

    yrs3 = list(range(max(1990, t - 3), t))
    yrs5 = list(range(max(1990, t - 5), t))
    yrs_exp = list(range(1990, t))

    ap_by_yr = past_ap.groupby("year").agg(n=("year", "size"), d=("is_damaging", "sum"))
    n_r3 = float(np.mean([ap_by_yr.loc[y, "n"] if y in ap_by_yr.index else 0 for y in yrs3]))
    n_r5 = float(np.mean([ap_by_yr.loc[y, "n"] if y in ap_by_yr.index else 0 for y in yrs5]))
    d_r3 = float(np.mean([ap_by_yr.loc[y, "d"] if y in ap_by_yr.index else 0 for y in yrs3]))
    d_r5 = float(np.mean([ap_by_yr.loc[y, "d"] if y in ap_by_yr.index else 0 for y in yrs5]))
    exp_dyr = float(np.mean([1 if (y in ap_by_yr.index and ap_by_yr.loc[y, "d"] > 0) else 0 for y in yrs_exp]))
    exp_n = float(np.mean([ap_by_yr.loc[y, "n"] if y in ap_by_yr.index else 0 for y in yrs_exp]))

    ap_t1 = past_ap[past_ap["year"] == t - 1]
    unkd1 = float((~ap_t1["damage_known"]).mean()) if len(ap_t1) > 0 else 0.0
    unks1 = float(ap_t1["is_unknown_species"].mean()) if len(ap_t1) > 0 else 0.0

    nat_t1 = past_all[past_all["year"] == t - 1]
    nat_n1 = float(len(nat_t1))
    nat_d1 = float(nat_t1["is_damaging"].mean()) if len(nat_t1) > 0 else 0.0

    raw_vals = {
        "n_l1": float(n1), "n_l2": float(n2), "n_l3": float(n3),
        "d_l1": float(d1), "d_l2": float(d2), "d_l3": float(d3),
        "s_l1": float(s1), "s_l2": float(s2), "s_l3": float(s3),
        "dshare_l1": float(dshare1),
        "n_r3": n_r3, "n_r5": n_r5, "d_r3": d_r3, "d_r5": d_r5,
        "exp_dyr": exp_dyr, "exp_n": exp_n,
        "unkd_l1": unkd1, "unks_l1": unks1,
        "nat_n_l1": nat_n1, "nat_d_l1": nat_d1,
    }
    log_set = set(RADAR_LOG1P_FEATURES)
    out = {}
    for k, v in raw_vals.items():
        val = float(np.log1p(max(0.0, v))) if k in log_set else float(v)
        if as_float32:
            val = float(np.float32(val))
        out[k] = val
    return out


def _detect_is_float32_quantized(X: np.ndarray) -> bool:
    """Detect whether X was float32-quantized (like X_v4 for exact browser Float32 parity)."""
    return bool(np.allclose(X, X.astype(np.float32).astype(np.float64), atol=0.0, rtol=0.0))


def detect_future_leakage(
    panel: pd.DataFrame,
    X: np.ndarray,
    feature_names: list[str],
    df: pd.DataFrame | None = None,
    sample_size: int = 8,
    seed: int = 101,
) -> dict[str, Any]:
    """
    Automated future-leakage detector for Gate G16 Canary B.

    Inspects every feature column in `X` against:
      1. Forbidden/future feature naming (`FORBIDDEN_INPUTS` + future regexes).
      2. Raw-row `<= t - 1` recomputation mismatch (for base features when `df`
         is provided) AND exact/near-exact match to current-year `t` raw outcomes
         (`n_damaging(t)`, `log1p(n_damaging(t))`, `y_damage(t)`, `n_serious(t)`).
      3. Zero-past-damage invariance check: if an airport has 0 damaging strikes
         in all strictly-past years `<= t - 1`, any feature still achieving near-
         perfect correlation/ROC with year `t` damage MUST read year `t` rows.
      4. Statistical correlation / single-feature ROC-AUC / mutual-information
         spike against target `y_t` (and excess alignment with `t` over `t - 1`).

    Returns a dict with keys: `passed` (bool), `leaked_features` (list), `summary` (dict).
    """
    X_arr = np.asarray(X, dtype=np.float64)
    assert X_arr.shape[0] == len(panel), "panel/X row count mismatch"
    assert X_arr.shape[1] == len(feature_names), "X/feature_names col count mismatch"

    obs_mask = (panel["year"] <= 2025).values
    p_obs = panel.loc[obs_mask].reset_index(drop=True)
    X_obs = X_arr[obs_mask]

    y_t = p_obs["y_damage"].values.astype(np.int32)
    ndmg_t = p_obs["n_damaging"].values.astype(np.float64)
    ndmg_t_log = np.log1p(np.maximum(0.0, ndmg_t))
    nser_t = p_obs["n_serious"].values.astype(np.float64)

    # Shifted t-1 outcome for comparison (a genuine lag-1 feature aligns better with t-1 than t)
    ndmg_t1 = (
        panel.groupby("airport_id", sort=False)["n_damaging"]
        .shift(1)
        .fillna(0.0)
        .values[obs_mask]
    )

    # Zero-past-damage subset (airport-years with 0 prior damaging strikes in <= t-1)
    # Computed directly from panel's expanding past damaging sum (strictly <= t-1)
    cum_past_dmg = (
        panel.groupby("airport_id", sort=False)["n_damaging"]
        .transform(lambda s: s.shift(1).fillna(0.0).cumsum())
        .values[obs_mask]
    )
    zero_past_mask = cum_past_dmg == 0.0
    has_zero_past_both = (
        int(zero_past_mask.sum()) >= 30
        and len(np.unique(y_t[zero_past_mask])) == 2
    )

    # Compute MI across all columns in one fast deterministic pass
    mi_vals = mutual_info_classif(X_obs, y_t, discrete_features=False, random_state=42)

    # Optional raw-row <= t-1 check on sampled rows when `df` is provided
    raw_base_max_diff: dict[str, float] = {}
    raw_year_t_ndmg: np.ndarray | None = None
    sample_idx_global: np.ndarray | None = None
    if df is not None:
        rng = np.random.default_rng(seed)
        # Sample across observed rows (<= 2025) so we can check both <= t-1 AND year == t
        obs_indices = np.where(obs_mask)[0]
        sample_idx_global = rng.choice(obs_indices, size=min(sample_size, len(obs_indices)), replace=False)

        base_cols_present = [f for f in RADAR_FEATURES if f in feature_names]
        for f in base_cols_present:
            raw_base_max_diff[f] = 0.0

        raw_t_vals = []
        is_f32 = _detect_is_float32_quantized(X_arr[:, : len(base_cols_present)])
        for idx in sample_idx_global:
            aid = str(panel.iloc[idx]["airport_id"])
            t = int(panel.iloc[idx]["year"])
            recomp = recompute_base20_from_raw(df, aid, t, as_float32=is_f32)
            for f in base_cols_present:
                j = feature_names.index(f)
                diff = abs(float(X_arr[idx, j]) - recomp[f])
                if diff > raw_base_max_diff[f]:
                    raw_base_max_diff[f] = diff
            # Raw year == t damaging count (strictly forbidden for any feature!)
            cur_ap = df[(df["year"] == t) & (df["airport_id_clean"] == aid) & (~df["is_foreign"])]
            raw_t_vals.append(float(cur_ap["is_damaging"].sum()))
        raw_year_t_ndmg = np.array(raw_t_vals, dtype=np.float64)

    leaked: list[dict[str, Any]] = []
    max_roc_seen = 0.0
    max_mi_seen = 0.0

    for j, fname in enumerate(feature_names):
        col = X_obs[:, j]
        reasons: list[str] = []

        # 1. Forbidden / future naming check
        if fname in FORBIDDEN_INPUTS:
            reasons.append(f"FORBIDDEN_NAME: '{fname}' in FORBIDDEN_INPUTS")
        elif any(rx.search(fname) for rx in _FUTURE_NAME_PATTERNS):
            reasons.append(f"SUSPICIOUS_FUTURE_NAME: '{fname}' matches current/future pattern")

        # 2. Statistical spike vs target t
        std_col = float(np.std(col))
        if std_col < 1e-12:
            roc_t = 0.5
            sp_ndmg_t = 0.0
            sp_ndmg_t1 = 0.0
        else:
            raw_roc = float(roc_auc_score(y_t, col))
            roc_t = max(raw_roc, 1.0 - raw_roc)
            sp_ndmg_t = float(abs(spearmanr(col, ndmg_t).statistic))
            sp_ndmg_t1 = float(abs(spearmanr(col, ndmg_t1).statistic))
            if np.isnan(sp_ndmg_t):
                sp_ndmg_t = 0.0
            if np.isnan(sp_ndmg_t1):
                sp_ndmg_t1 = 0.0

        mi_t = float(mi_vals[j])
        max_roc_seen = max(max_roc_seen, roc_t)
        max_mi_seen = max(max_mi_seen, mi_t)

        if roc_t >= _MAX_CLEAN_SINGLE_ROC:
            reasons.append(f"ROC_SPIKE_VS_Y_T: single-feature ROC-AUC={roc_t:.4f} >= {_MAX_CLEAN_SINGLE_ROC}")
        if mi_t >= _MAX_CLEAN_MI_NATS:
            reasons.append(f"MI_SPIKE_VS_Y_T: mutual_info={mi_t:.4f} nats >= {_MAX_CLEAN_MI_NATS}")

        # 3. Current-year outcome identity / dominance over t-1
        if (
            np.allclose(col, ndmg_t, atol=1e-6)
            or np.allclose(col, ndmg_t_log, atol=1e-6)
            or np.allclose(col, y_t.astype(np.float64), atol=1e-6)
            or (std_col > 1e-12 and np.allclose(col, nser_t, atol=1e-6))
        ):
            reasons.append("EXACT_YEAR_T_OUTCOME_MATCH: column matches current-year damage outcome")
        elif sp_ndmg_t >= _MAX_CLEAN_SPEARMAN_NDMG_T and (sp_ndmg_t - sp_ndmg_t1) >= 0.10:
            reasons.append(
                f"SPEARMAN_YEAR_T_SPIKE: |rho(x, n_damaging_t)|={sp_ndmg_t:.4f} "
                f"vs t-1={sp_ndmg_t1:.4f}"
            )

        # 4. Zero-past-damage invariance check
        if has_zero_past_both and float(np.std(col[zero_past_mask])) > 1e-12:
            z_roc = float(roc_auc_score(y_t[zero_past_mask], col[zero_past_mask]))
            z_roc = max(z_roc, 1.0 - z_roc)
            if z_roc >= 0.90:
                reasons.append(
                    f"ZERO_PAST_HISTORY_LEAK: ROC-AUC={z_roc:.4f} on airports with 0 prior damaging strikes"
                )

        # 5. Raw <= t-1 recomputation & raw year == t check (when df supplied)
        if fname in raw_base_max_diff and raw_base_max_diff[fname] > 1e-9:
            reasons.append(
                f"RAW_LE_T1_MISMATCH: max_abs_diff={raw_base_max_diff[fname]:.2e} > 1e-9 vs df[year <= t-1]"
            )
        if raw_year_t_ndmg is not None and sample_idx_global is not None:
            samp_col = X_arr[sample_idx_global, j]
            if np.std(raw_year_t_ndmg) > 1e-12 and (
                np.allclose(samp_col, raw_year_t_ndmg, atol=1e-6)
                or np.allclose(samp_col, np.log1p(np.maximum(0.0, raw_year_t_ndmg)), atol=1e-6)
            ):
                reasons.append("RAW_YEAR_T_EXACT_MATCH: sampled rows match raw df[year == t] damaging count")

        if reasons:
            leaked.append(
                {
                    "feature": fname,
                    "col_index": j,
                    "roc_t": round(roc_t, 5),
                    "mi_t": round(mi_t, 5),
                    "spearman_ndmg_t": round(sp_ndmg_t, 5),
                    "spearman_ndmg_t1": round(sp_ndmg_t1, 5),
                    "reasons": reasons,
                }
            )

    return {
        "passed": len(leaked) == 0,
        "n_features_checked": len(feature_names),
        "n_leaked": len(leaked),
        "leaked_features": leaked,
        "max_single_roc_t": round(max_roc_seen, 5),
        "max_single_mi_t": round(max_mi_seen, 5),
    }


def run_structural_guards(panel_res: dict[str, Any], feature_names: list[str]) -> dict[str, Any]:
    """Check FORBIDDEN_INPUTS disjointness and strict temporal split ordering."""
    p = panel_res["panel"]
    masks = panel_res["masks"]

    tr_max = int(p.loc[masks["train"], "year"].max())
    va_min = int(p.loc[masks["valid"], "year"].min())
    va_max = int(p.loc[masks["valid"], "year"].max())
    te_min = int(p.loc[masks["test"], "year"].min())
    te_max = int(p.loc[masks["test"], "year"].max())
    fc_min = int(p.loc[masks["forecast"], "year"].min())

    assert tr_max < va_min, f"TRAIN/VALID overlap: max(train)={tr_max} >= min(valid)={va_min}"
    assert va_max < te_min, f"VALID/TEST overlap: max(valid)={va_max} >= min(test)={te_min}"
    assert te_max < fc_min, f"TEST/FORECAST overlap: max(test)={te_max} >= min(forecast)={fc_min}"
    assert tr_max < va_min < te_min, "Strict temporal ordering violated!"

    overlap_active = FORBIDDEN_INPUTS.intersection(set(feature_names))
    overlap_base = FORBIDDEN_INPUTS.intersection(set(RADAR_FEATURES))
    assert len(overlap_active) == 0, f"Forbidden features in active matrix: {overlap_active}"
    assert len(overlap_base) == 0, f"Forbidden features in RADAR_FEATURES: {overlap_base}"

    return {
        "train_years": [int(p.loc[masks["train"], "year"].min()), tr_max],
        "valid_years": [va_min, va_max],
        "test_years": [te_min, te_max],
        "forecast_year": fc_min,
        "forbidden_overlap": 0,
        "strict_temporal_order": True,
    }


def run_canary_a_shuffled_labels(
    panel_res: dict[str, Any],
    X: np.ndarray,
    seed: int = 99,
) -> dict[str, Any]:
    """
    Canary A (Shuffled Labels):
    Permute y_train randomly (seed=99), train fast LogisticRegression +
    HistGradientBoostingClassifier, and assert VALID ROC-AUC is in [0.40, 0.60]
    and VALID PR-AUC is within +/-0.08 of VALID base rate (~0.585).
    """
    y = panel_res["y"]
    m_tr = panel_res["masks"]["train"]
    m_va = panel_res["masks"]["valid"]
    br_va = float(panel_res["base_rates"]["valid"])

    X_tr, y_tr = X[m_tr], y[m_tr]
    X_va, y_va = X[m_va], y[m_va]

    rng = np.random.default_rng(seed)
    y_tr_shuf = rng.permutation(y_tr)

    # Model 1: LogisticRegression with TRAIN-only StandardScaler
    lr = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", LogisticRegression(max_iter=1000, random_state=seed)),
    ])
    lr.fit(X_tr, y_tr_shuf)
    p_lr = lr.predict_proba(X_va)[:, 1]
    roc_lr = float(roc_auc_score(y_va, p_lr))
    pr_lr = float(average_precision_score(y_va, p_lr))

    # Model 2: HistGradientBoostingClassifier
    hgb = HistGradientBoostingClassifier(
        max_iter=80,
        max_depth=4,
        learning_rate=0.05,
        random_state=seed,
    )
    hgb.fit(X_tr, y_tr_shuf)
    p_hgb = hgb.predict_proba(X_va)[:, 1]
    roc_hgb = float(roc_auc_score(y_va, p_hgb))
    pr_hgb = float(average_precision_score(y_va, p_hgb))

    # Blended probe
    p_blend = 0.5 * (p_lr + p_hgb)
    roc_blend = float(roc_auc_score(y_va, p_blend))
    pr_blend = float(average_precision_score(y_va, p_blend))

    for name, roc, pr in [
        ("LogisticRegression", roc_lr, pr_lr),
        ("HistGradientBoostingClassifier", roc_hgb, pr_hgb),
        ("LR+HGB Blend", roc_blend, pr_blend),
    ]:
        assert 0.40 <= roc <= 0.60, (
            f"CANARY A FAIL ({name}): Shuffled-label VALID ROC-AUC={roc:.4f} "
            f"outside chance band [0.40, 0.60]!"
        )
        assert abs(pr - br_va) <= 0.08, (
            f"CANARY A FAIL ({name}): Shuffled-label VALID PR-AUC={pr:.4f} "
            f"deviates > 0.08 from VALID base rate {br_va:.4f}!"
        )

    return {
        "seed": seed,
        "valid_base_rate": round(br_va, 5),
        "logistic_regression": {"valid_roc_auc": round(roc_lr, 5), "valid_pr_auc": round(pr_lr, 5)},
        "hist_gradient_boosting": {"valid_roc_auc": round(roc_hgb, 5), "valid_pr_auc": round(pr_hgb, 5)},
        "blend": {"valid_roc_auc": round(roc_blend, 5), "valid_pr_auc": round(pr_blend, 5)},
        "passed": True,
    }


def run_canary_b_future_injection(
    df: pd.DataFrame,
    panel_res: dict[str, Any],
    X: np.ndarray,
    feature_names: list[str],
) -> dict[str, Any]:
    """
    Canary B (Deliberate Future-Feature Injection in Throwaway Copy):
      1. Clean real matrix MUST pass with 0 flagged leaks.
      2. Throwaway copy with injected `n_damaging_t` (current year t) MUST be caught
         by `detect_future_leakage(panel, X, feature_names)` (both with and without `df`).
      3. Throwaway copy with a stealth log1p-transformed & innocently named current-year
         leak (`stealth_lag_proxy`) MUST ALSO be caught purely via statistical + raw checks.
    """
    panel = panel_res["panel"]
    X_snapshot_hash = float(np.sum(X))

    # 1. Clean unmodified matrix must have 0 leaks
    clean_res = detect_future_leakage(panel, X, feature_names, df=df)
    assert clean_res["passed"] is True, (
        f"CANARY B FAIL: Clean feature matrix flagged false-positive leaks: {clean_res['leaked_features']}"
    )

    # 2. Inject `n_damaging_t` on an in-memory throwaway copy
    panel_copy = panel.copy(deep=True)
    leaked_col = panel_copy["n_damaging"].values.astype(np.float64)
    panel_copy["n_damaging_t"] = leaked_col
    X_inj = np.column_stack([X.copy(), leaked_col])
    names_inj = list(feature_names) + ["n_damaging_t"]

    det_3arg = detect_future_leakage(panel_copy, X_inj, names_inj)
    det_with_df = detect_future_leakage(panel_copy, X_inj, names_inj, df=df)

    caught_3arg = [item["feature"] for item in det_3arg["leaked_features"]]
    caught_with_df = [item["feature"] for item in det_with_df["leaked_features"]]
    assert "n_damaging_t" in caught_3arg, f"CANARY B FAIL: 3-arg detector missed n_damaging_t! {det_3arg}"
    assert "n_damaging_t" in caught_with_df, f"CANARY B FAIL: full detector missed n_damaging_t! {det_with_df}"

    # 3. Stealth log1p-transformed future leak with innocent column name
    stealth_col = np.log1p(np.maximum(0.0, leaked_col))
    X_stealth = np.column_stack([X.copy(), stealth_col])
    names_stealth = list(feature_names) + ["stealth_lag_proxy"]
    det_stealth = detect_future_leakage(panel_copy, X_stealth, names_stealth, df=df)
    caught_stealth = [item["feature"] for item in det_stealth["leaked_features"]]
    assert "stealth_lag_proxy" in caught_stealth, (
        f"CANARY B FAIL: detector missed renamed log1p future leak! {det_stealth}"
    )

    # Verify original X was never mutated
    assert float(np.sum(X)) == X_snapshot_hash, "Original X matrix was mutated during Canary B!"

    inj_entry = next(item for item in det_with_df["leaked_features"] if item["feature"] == "n_damaging_t")
    stealth_entry = next(item for item in det_stealth["leaked_features"] if item["feature"] == "stealth_lag_proxy")

    return {
        "clean_passed": True,
        "clean_max_single_roc_t": clean_res["max_single_roc_t"],
        "clean_max_single_mi_t": clean_res["max_single_mi_t"],
        "injected_n_damaging_t_caught": True,
        "injected_n_damaging_t_reasons": inj_entry["reasons"],
        "injected_n_damaging_t_roc": inj_entry["roc_t"],
        "injected_n_damaging_t_mi": inj_entry["mi_t"],
        "stealth_log1p_caught": True,
        "stealth_log1p_reasons": stealth_entry["reasons"],
        "passed": True,
    }


def _perturb_future_rows_preserving_splits(
    df: pd.DataFrame,
    eligible_ids: list[str],
    cutoff_year: int,
    permute_airports: bool = True,
) -> pd.DataFrame:
    """
    Build a counterfactual copy of raw `df` where EVERY row with `year <= cutoff_year - 1`
    is byte-for-byte identical, while rows with `year >= cutoff_year` are aggressively
    perturbed across airports, states, species, severity, unknown-damage, and national totals
    WITHOUT altering 2000-2021 airport eligibility or split base-rate assertions.
    """
    df_mut = df.copy()
    fut_mask = df_mut["year"] >= cutoff_year
    if not fut_mask.any():
        return df_mut

    # 1. Fixed-point-free cyclic derangement of eligible airports on year >= cutoff_year
    #    (preserves exact split sizes & exact split base rates because it's a bijection!)
    if permute_airports:
        ap_state_map = (
            df[(~df["is_unknown_airport"]) & (~df["is_foreign"]) & (df["airport_id_clean"].isin(eligible_ids))]
            .groupby("airport_id_clean")
            .agg(
                st=("state_clean", lambda s: s.value_counts().index[0]),
                rt=("region_type", lambda s: s.value_counts().index[0]),
            )
        )
        n_el = len(eligible_ids)
        derange = {eligible_ids[i]: eligible_ids[(i + 7) % n_el] for i in range(n_el)}
        elig_fut = fut_mask & df_mut["airport_id_clean"].isin(eligible_ids) & (~df_mut["is_foreign"])
        new_aps = df_mut.loc[elig_fut, "airport_id_clean"].map(derange)
        df_mut.loc[elig_fut, "airport_id_clean"] = new_aps
        df_mut.loc[elig_fut, "state_clean"] = new_aps.map(ap_state_map["st"])
        df_mut.loc[elig_fut, "region_type"] = new_aps.map(ap_state_map["rt"])

    # 2. Mutate non-y_damage attributes on ALL year >= cutoff_year rows
    df_mut.loc[fut_mask, "is_serious"] = ~df_mut.loc[fut_mask, "is_serious"]
    df_mut.loc[fut_mask, "damage_known"] = ~df_mut.loc[fut_mask, "damage_known"]
    df_mut.loc[fut_mask, "is_unknown_species"] = ~df_mut.loc[fut_mask, "is_unknown_species"]
    df_mut.loc[fut_mask, "species_group"] = "Waterfowl"
    df_mut.loc[fut_mask, "species_id"] = "MUTATED_SP"

    # 3. Duplicate ZZZZ (unknown-airport) rows in year >= cutoff_year and flip their damage
    #    so national aggregates nat_n(t) & nat_d(t) change drastically without touching
    #    any of the 248 eligible airports!
    zzzz_fut = df_mut[fut_mask & df_mut["is_unknown_airport"]].copy()
    if len(zzzz_fut) > 0:
        zzzz_fut["is_damaging"] = ~zzzz_fut["is_damaging"]
        df_mut = pd.concat([df_mut, zzzz_fut, zzzz_fut], ignore_index=True)

    return df_mut


def run_canary_c_max_source_year(
    df: pd.DataFrame,
    panel_res: dict[str, Any],
    X: np.ndarray,
    feature_names: list[str],
    seed: int = SEED + 17,
) -> dict[str, Any]:
    """
    Canary C (Max Source Year <= year - 1):
      Part 1: Direct raw recomputation from `df[df["year"] <= t - 1]` on 12 random
              airport-years (3 TRAIN, 3 VALID, 3 TEST, 3 FORECAST 2026) for every
              base RadarNet feature present in the active feature matrix.
      Part 2: Universal counterfactual raw-cutoff invariance across ALL features
              (20 base features today AND all 45+ v4 features automatically!):
                - 2026 FORECAST: drop ALL 2026 rows (`df[df["year"] <= 2025]`), rebuild
                  panel, assert max_abs_diff < 1e-9 across all 248 airports x all features.
                - VALID (2022), TEST (2024, 2025), and TRAIN (2021): aggressively perturb
                  raw rows with `year >= t_cut`, rebuild panel, assert ALL features at
                  `year == t_cut` match the original matrix to < 1e-9 (max_abs_diff == 0.0).
    """
    panel = panel_res["panel"]
    masks = panel_res["masks"]
    eligible_ids = panel_res["eligible_ids"]

    # --- Part 1: Direct raw-row <= t - 1 recomputation across all 4 splits ---
    rng = np.random.default_rng(seed)
    base_cols_present = [(f, feature_names.index(f)) for f in RADAR_FEATURES if f in feature_names]
    assert len(base_cols_present) > 0, "Expected at least base RadarNet features in active matrix!"
    is_f32 = _detect_is_float32_quantized(X)

    sampled_rows = []
    direct_max_diff = 0.0
    v4_raw_cutoff_max_diff = 0.0
    v4_years_checked: dict[int, pd.DataFrame] = {}

    for split_name in ("train", "valid", "test", "forecast"):
        split_indices = np.where(masks[split_name])[0]
        picks = rng.choice(split_indices, size=3, replace=False)
        for idx in picks:
            aid = str(panel.iloc[idx]["airport_id"])
            t = int(panel.iloc[idx]["year"])
            recomp = recompute_base20_from_raw(df, aid, t, as_float32=is_f32)
            row_diff = 0.0
            for fname, j in base_cols_present:
                diff = abs(float(X[idx, j]) - recomp[fname])
                row_diff = max(row_diff, diff)
            direct_max_diff = max(direct_max_diff, row_diff)
            assert row_diff < 1e-9, (
                f"CANARY C DIRECT FAIL on ({aid}, {t}, {split_name}): max_abs_diff={row_diff:.3e}"
            )

            # Also verify ALL v4 features directly on df[df["year"] <= t - 1] via compute_v4_panel_features
            row_v4_diff = 0.0
            if compute_v4_panel_features is not None and len(feature_names) > len(RADAR_FEATURES):
                if t not in v4_years_checked:
                    df_past = df[df["year"] <= t - 1].copy()
                    assert int(df_past["year"].max()) <= t - 1
                    agg_past = compute_v4_panel_features(df_past, eligible_ids)
                    v4_years_checked[t] = agg_past[agg_past["year"] == t].set_index("airport_id")
                sub_row = v4_years_checked[t].loc[aid]
                log_v4_set = set(RADAR_V4_LOG1P_FEATURES)
                vec_v4 = np.array(
                    [
                        np.log1p(max(0.0, float(sub_row[f]))) if f in log_v4_set else float(sub_row[f])
                        for f in feature_names
                    ],
                    dtype=np.float64,
                )
                if is_f32:
                    vec_v4 = vec_v4.astype(np.float32).astype(np.float64)
                row_v4_diff = float(np.max(np.abs(X[idx] - vec_v4)))
                v4_raw_cutoff_max_diff = max(v4_raw_cutoff_max_diff, row_v4_diff)
                if row_v4_diff >= 1e-9:
                    diffs_v4 = np.abs(X[idx] - vec_v4)
                    bad_f = [f"{feature_names[j]}={diffs_v4[j]:.3e}" for j in range(len(feature_names)) if diffs_v4[j] >= 1e-9]
                    raise AssertionError(
                        f"CANARY C V4 RAW <= t-1 FAIL on ({aid}, {t}, {split_name}): {bad_f[:8]}"
                    )

            sampled_rows.append(
                {
                    "split": split_name,
                    "airport_id": aid,
                    "year": t,
                    "base20_max_abs_diff": row_diff,
                    "all_features_raw_le_t1_diff": row_v4_diff,
                }
            )

    # --- Part 2: Universal counterfactual year >= t causal proof for ALL active columns ---
    counterfactual_checks: dict[str, dict[str, Any]] = {}

    # 2a. Hard drop of ALL 2026 rows -> 2026 forecast features must match to 0.0
    df_le_2025 = df[df["year"] <= 2025].copy()
    assert int(df_le_2025["year"].max()) == 2025
    rd_2025 = build_radar_panel(df_le_2025, verbose=False)
    X_2025, names_2025, _ = extract_radar_matrix(rd_2025)
    assert names_2025 == feature_names, "Feature list changed under 2025 cutoff!"
    m_fc = (panel["year"] == 2026).values
    diff_fc = float(np.max(np.abs(X[m_fc] - X_2025[m_fc])))
    assert diff_fc < 1e-9, (
        f"CANARY C FORECAST 2026 FAIL: Dropping 2026 raw rows changed 2026 features by {diff_fc:.3e}!"
    )
    counterfactual_checks["forecast_2026_drop_all_2026_rows"] = {
        "cutoff_year": 2026,
        "max_source_year_allowed": 2025,
        "rows_checked": int(m_fc.sum()),
        "n_features_checked": int(X.shape[1]),
        "max_abs_diff": diff_fc,
    }

    # 2b. Causal perturbation of year >= t_cut for VALID (2022), TEST (2024, 2025), and TRAIN (2021)
    for label, t_cut, perm_ap in [
        ("train_2021_perturb_ge_2021", 2021, False),
        ("valid_2022_perturb_ge_2022", 2022, True),
        ("test_2024_perturb_ge_2024", 2024, True),
        ("test_2025_perturb_ge_2025", 2025, True),
    ]:
        df_mut = _perturb_future_rows_preserving_splits(df, eligible_ids, t_cut, permute_airports=perm_ap)
        rd_mut = build_radar_panel(df_mut, verbose=False)
        X_mut, names_mut, _ = extract_radar_matrix(rd_mut)
        assert names_mut == feature_names, f"Feature list changed under {label}!"
        m_yr = (panel["year"] == t_cut).values
        col_diffs = np.max(np.abs(X[m_yr] - X_mut[m_yr]), axis=0)
        max_d = float(np.max(col_diffs))
        if max_d >= 1e-9:
            bad_cols = [
                f"{feature_names[j]}={col_diffs[j]:.3e}"
                for j in range(len(feature_names))
                if col_diffs[j] >= 1e-9
            ]
            raise AssertionError(
                f"CANARY C COUNTERFACTUAL FAIL ({label}): "
                f"perturbing year >= {t_cut} altered year == {t_cut} features: {bad_cols[:10]}"
            )
        counterfactual_checks[label] = {
            "cutoff_year": t_cut,
            "max_source_year_allowed": t_cut - 1,
            "rows_checked": int(m_yr.sum()),
            "n_features_checked": int(X.shape[1]),
            "max_abs_diff": max_d,
        }

    overall_max_diff = max(
        [direct_max_diff, v4_raw_cutoff_max_diff]
        + [v["max_abs_diff"] for v in counterfactual_checks.values()]
    )
    assert overall_max_diff < 1e-9, f"CANARY C overall max_abs_diff={overall_max_diff:.3e} >= 1e-9"

    return {
        "n_features_verified_counterfactually": int(X.shape[1]),
        "n_base_features_verified_directly": len(base_cols_present),
        "direct_raw_samples": sampled_rows,
        "direct_max_abs_diff": direct_max_diff,
        "v4_raw_le_t1_max_abs_diff": v4_raw_cutoff_max_diff,
        "counterfactual_checks": counterfactual_checks,
        "overall_max_abs_diff": overall_max_diff,
        "passed": True,
    }


def run_all_canaries(verbose: bool = True) -> dict[str, Any]:
    loaded = load_and_verify_all(verbose=False)
    df = loaded["df"]
    panel_res = build_radar_panel(df, verbose=False)
    X, feature_names, matrix_source = extract_radar_matrix(panel_res)

    guards = run_structural_guards(panel_res, feature_names)
    canary_a = run_canary_a_shuffled_labels(panel_res, X, seed=99)
    canary_b = run_canary_b_future_injection(df, panel_res, X, feature_names)
    canary_c = run_canary_c_max_source_year(df, panel_res, X, feature_names)

    report = {
        "gate": "G16",
        "matrix_source": matrix_source,
        "n_rows": int(X.shape[0]),
        "n_features": int(X.shape[1]),
        "feature_names": feature_names,
        "structural_guards": guards,
        "canary_a_shuffled_labels": canary_a,
        "canary_b_future_injection": canary_b,
        "canary_c_max_source_year": canary_c,
        "all_passed": True,
    }

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    out_path = WORK_DIR / "leakage_canaries_report.json"
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    if verbose:
        lr_m = canary_a["logistic_regression"]
        hgb_m = canary_a["hist_gradient_boosting"]
        print(
            f"[PASS] test_leakage_canaries.py (G16) | matrix={matrix_source} ({X.shape[0]}x{X.shape[1]})"
        )
        print(
            f"  [Canary A - Shuffled Labels (seed=99)] VALID base_rate={canary_a['valid_base_rate']:.4f} | "
            f"LR: ROC={lr_m['valid_roc_auc']:.4f}, PR={lr_m['valid_pr_auc']:.4f} | "
            f"HGB: ROC={hgb_m['valid_roc_auc']:.4f}, PR={hgb_m['valid_pr_auc']:.4f}"
        )
        print(
            f"  [Canary B - Future Injection] Clean=0 leaks (max_ROC={canary_b['clean_max_single_roc_t']:.4f}, "
            f"max_MI={canary_b['clean_max_single_mi_t']:.4f}) | "
            f"Injected n_damaging_t=CAUGHT (ROC={canary_b['injected_n_damaging_t_roc']:.4f}, "
            f"MI={canary_b['injected_n_damaging_t_mi']:.4f}) | Stealth log1p=CAUGHT"
        )
        print(
            f"  [Canary C - Max Source Year <= t-1] 12/12 split samples direct max_diff={canary_c['direct_max_abs_diff']:.2e} | "
            f"All {X.shape[1]} features counterfactual max_diff={canary_c['overall_max_abs_diff']:.2e} (2021/2022/2024/2025/2026)"
        )
        print(f"  Report saved -> {out_path}")

    return report


if __name__ == "__main__":
    run_all_canaries(verbose=True)
