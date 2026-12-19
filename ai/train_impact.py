"""
StrikeSense PS08 — Section 6: ImpactNet Training (5-Seed MLP + VALID Platt Calibration)
plus Baselines (TRAIN base rate, smoothed species-only, LogisticRegression) & Section 6.5 Checks.
"""
from __future__ import annotations

import warnings
from typing import Any

import numpy as np
from scipy.sparse import csr_matrix
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.neural_network import MLPClassifier

from ai.config import SEED
from ai.train_radar import apply_platt, fit_platt, mlp_forward


def predict_impact_ensemble(
    X: np.ndarray,
    nets: list[dict[str, Any]],
    platt: dict[str, float],
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Returns (cal_avg_p, raw_avg_p, per_net_cal_p [5, n])."""
    Xd = np.asarray(X, dtype=np.float64)
    per_raw = np.vstack([mlp_forward(Xd, n["W_np"], n["b_np"]) for n in nets])
    raw_avg = per_raw.mean(axis=0)
    cal_avg = apply_platt(raw_avg, platt)
    per_cal = np.vstack([apply_platt(per_raw[i], platt) for i in range(len(nets))])
    return cal_avg, raw_avg, per_cal


def train_impactnet(impact_data: dict[str, Any], verbose: bool = True) -> dict[str, Any]:
    X = impact_data["X"]
    y = impact_data["y"]
    m_tr = impact_data["masks"]["train"]
    m_va = impact_data["masks"]["valid"]
    m_te = impact_data["masks"]["test"]
    sp_ids = impact_data["species_ids"]

    X_tr, y_tr = X[m_tr], y[m_tr]
    X_va, y_va = X[m_va], y[m_va]
    X_te, y_te = X[m_te], y[m_te]

    # ---- Section 6.3: 5-seed MLPClassifier((16,), alpha=1e-3, early_stopping=True) ----
    # Sparse CSR representation (3 non-zeros per row) gives exact identical weights ~5x faster.
    X_tr_sp = csr_matrix(X_tr.astype(np.float64))
    X_va_sp = csr_matrix(X_va.astype(np.float64))
    X_te_sp = csr_matrix(X_te.astype(np.float64))

    nets = []
    training_curves = []
    for seed_i in range(5):
        mlp = MLPClassifier(
            hidden_layer_sizes=(16,),
            activation="relu",
            alpha=1e-3,
            early_stopping=True,
            validation_fraction=0.12,
            n_iter_no_change=8,
            max_iter=200,
            random_state=seed_i,
        )
        mlp.fit(X_tr_sp, y_tr)
        nets.append(
            {
                "seed": seed_i,
                "W_np": [w.astype(np.float64) for w in mlp.coefs_],
                "b_np": [b.astype(np.float64) for b in mlp.intercepts_],
                "mlp": mlp,
            }
        )
        training_curves.append(
            {
                "seed": seed_i,
                "loss": [round(float(v), 5) for v in mlp.loss_curve_],
                "val": [round(float(v), 5) for v in (mlp.validation_scores_ or [])],
            }
        )

    # Verify numpy forward matches sklearn predict_proba to < 1e-6 (100x tighter than Gate G6 1e-4)
    for net in nets:
        p_sk = net["mlp"].predict_proba(X_va_sp[:500])[:, 1]
        p_np = mlp_forward(X_va[:500].astype(np.float64), net["W_np"], net["b_np"])
        diff = float(np.max(np.abs(p_sk - p_np)))
        assert diff < 1e-6, f"ImpactNet numpy forward mismatch vs sklearn: {diff}"

    # ---- Platt calibration strictly on VALID ----
    raw_va = np.mean([mlp_forward(X_va.astype(np.float64), n["W_np"], n["b_np"]) for n in nets], axis=0)
    platt = fit_platt(raw_va, y_va)

    p_va, _, per_va = predict_impact_ensemble(X_va, nets, platt)
    p_te, _, per_te = predict_impact_ensemble(X_te, nets, platt)

    # ---- Section 6.4: Baselines ----
    # (1) TRAIN base rate
    m0 = float(impact_data["m0"])
    base_va = np.full(len(y_va), m0, dtype=np.float64)
    base_te = np.full(len(y_te), m0, dtype=np.float64)

    # (2) Smoothed species-only observed rate (TRAIN only, m=20)
    sp_tr_df = impact_data["sp_tr_stats"]
    sp_smooth_map = (
        (sp_tr_df["dmg_train"] + 20.0 * m0) / (sp_tr_df["n_train"] + 20.0)
    ).to_dict()
    sp_va = np.array([sp_smooth_map.get(s, m0) for s in sp_ids[m_va]], dtype=np.float64)
    sp_te = np.array([sp_smooth_map.get(s, m0) for s in sp_ids[m_te]], dtype=np.float64)

    # (3) Logistic regression on exact same inputs
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", FutureWarning)
        lr = LogisticRegression(C=1.0, max_iter=1000, random_state=SEED)
        lr.fit(X_tr_sp, y_tr)
    lr_va = lr.predict_proba(X_va_sp)[:, 1]
    lr_te = lr.predict_proba(X_te_sp)[:, 1]

    # ---- Section 6.5 Checks ----
    roc_te = float(roc_auc_score(y_te, p_te))
    ap_te = float(average_precision_score(y_te, p_te))
    base_te_rate = float(y_te.mean())

    # Species-level calibration gap on TEST (species with >= 100 TEST rows)
    sp_te_ids = sp_ids[m_te]
    uniq_sp, cnt_sp = np.unique(sp_te_ids, return_counts=True)
    gap_num, gap_den, n_sp_100 = 0.0, 0.0, 0
    for sid, cnt in zip(uniq_sp, cnt_sp):
        if cnt >= 100:
            msk = sp_te_ids == sid
            gap_num += cnt * abs(float(p_te[msk].mean()) - float(y_te[msk].mean()))
            gap_den += cnt
            n_sp_100 += 1
    sp_cal_gap = float(gap_num / gap_den) if gap_den > 0 else 0.0

    assert roc_te >= 0.78, f"G5 FAIL: ImpactNet TEST ROC-AUC={roc_te:.4f} < 0.78"
    assert ap_te >= 2.5 * base_te_rate, f"G5 FAIL: ImpactNet TEST PR-AUC={ap_te:.4f} < 2.5x base ({2.5*base_te_rate:.4f})"
    assert sp_cal_gap <= 0.02, f"G5 FAIL: ImpactNet species calibration gap={sp_cal_gap:.4f} > 0.02"

    if verbose:
        print(
            f"[ImpactNet] Platt (VALID): a={platt['a']:.4f}, b={platt['b']:.4f} | "
            f"TEST ROC-AUC={roc_te:.4f} (>=0.78) | PR-AUC={ap_te:.4f} (base {base_te_rate:.4f}, lift {ap_te/base_te_rate:.2f}x) | "
            f"Species cal gap ({n_sp_100} sp >=100)={sp_cal_gap:.4f} (<=0.02) [G5 PASS]"
        )
        print(
            f"[ImpactNet Baselines TEST PR-AUC] Base={average_precision_score(y_te, base_te):.4f} | "
            f"Species-only={average_precision_score(y_te, sp_te):.4f} | "
            f"LogReg={average_precision_score(y_te, lr_te):.4f}"
        )

    return {
        "nets": nets,
        "training_curves": training_curves,
        "platt": platt,
        "species_cal_gap_test": sp_cal_gap,
        "species_cal_gap_n_species": n_sp_100,
        "preds": {
            "va": p_va,
            "te": p_te,
            "per_va": per_va,
            "per_te": per_te,
            "base_va": base_va,
            "base_te": base_te,
            "species_va": sp_va,
            "species_te": sp_te,
            "logreg_va": lr_va,
            "logreg_te": lr_te,
        },
    }
