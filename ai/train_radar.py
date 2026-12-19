"""
StrikeSense PS08 — Section 5: RadarNet Training, Expanding-Window CV, Calibration,
Monotone Risk Bands, Split-Conformal Uncertainty, and B0 / B2 Baselines.
"""
from __future__ import annotations

import math
from typing import Any

import numpy as np
from scipy.optimize import minimize
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

from ai.config import RADAR_FEATURES, SEED


def _clip_prob(p: np.ndarray, eps: float = 1e-6) -> np.ndarray:
    return np.clip(np.asarray(p, dtype=np.float64), eps, 1.0 - eps)


def sigmoid(z: np.ndarray) -> np.ndarray:
    z_c = np.clip(np.asarray(z, dtype=np.float64), -40.0, 40.0)
    return 1.0 / (1.0 + np.exp(-z_c))


def logit(p: np.ndarray) -> np.ndarray:
    pc = _clip_prob(p)
    return np.log(pc / (1.0 - pc))


def fit_platt(p_valid: np.ndarray, y_valid: np.ndarray) -> dict[str, float]:
    """Fit Platt map p = sigmoid(a * logit(p_avg) + b) strictly on VALID."""
    lg = logit(p_valid)
    y = np.asarray(y_valid, dtype=np.float64)

    def nll(params: np.ndarray) -> float:
        a, b = params
        z = a * lg + b
        # Stable softplus NLL: log(1+exp(z)) - y*z
        loss = np.mean(np.logaddexp(0.0, z) - y * z)
        reg = 1e-6 * ((a - 1.0) ** 2 + b ** 2)
        return float(loss + reg)

    res = minimize(nll, x0=np.array([1.0, 0.0]), method="BFGS")
    a_hat, b_hat = float(res.x[0]), float(res.x[1])
    return {"a": a_hat, "b": b_hat}


def apply_platt(p: np.ndarray, platt: dict[str, float]) -> np.ndarray:
    return sigmoid(platt["a"] * logit(p) + platt["b"])


def mlp_forward(X_scaled: np.ndarray, W_list: list[np.ndarray], b_list: list[np.ndarray]) -> np.ndarray:
    """Exact pure-NumPy ReLU + sigmoid forward pass (mirrors docs/js/ai.js)."""
    h = np.asarray(X_scaled, dtype=np.float64)
    for i in range(len(W_list) - 1):
        h = np.maximum(0.0, h @ W_list[i] + b_list[i])
    z = (h @ W_list[-1] + b_list[-1]).ravel()
    return sigmoid(z)


def predict_radar_ensemble(
    X_log: np.ndarray,
    scaler_mean: np.ndarray,
    scaler_std: np.ndarray,
    nets: list[dict[str, Any]],
    platt: dict[str, float],
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Returns (cal_avg_p, raw_avg_p, per_net_cal_p [5, n])."""
    X_sc = (np.asarray(X_log, dtype=np.float64) - scaler_mean) / scaler_std
    per_raw = np.vstack([mlp_forward(X_sc, n["W_np"], n["b_np"]) for n in nets])
    raw_avg = per_raw.mean(axis=0)
    cal_avg = apply_platt(raw_avg, platt)
    per_cal = np.vstack([apply_platt(per_raw[i], platt) for i in range(len(nets))])
    return cal_avg, raw_avg, per_cal


def _select_bands_on_valid(p_va: np.ndarray, y_va: np.ndarray) -> tuple[list[float], str]:
    """
    Section 5.3(d): Default [0.33, 0.67]. On VALID each band must hold >= 3% of rows
    and observed damaging rate must strictly increase across LOW < MOD < HIGH.
    Adjust strictly on VALID only if needed.
    """
    candidates = [
        ([0.33, 0.67], "Default spec cut-offs [0.33, 0.67] verified >=3% share and monotone on VALID."),
        ([0.35, 0.65], "Adjusted on VALID to [0.35, 0.65] for >=3% share and monotonicity."),
        ([float(np.quantile(p_va, 0.33)), float(np.quantile(p_va, 0.67))], "Adjusted to VALID tertiles for monotonicity."),
    ]
    for cuts, note in candidates:
        t0, t1 = cuts
        b0 = p_va < t0
        b1 = (p_va >= t0) & (p_va < t1)
        b2 = p_va >= t1
        shares = [b0.mean(), b1.mean(), b2.mean()]
        if all(s >= 0.03 for s in shares):
            rates = [float(y_va[b0].mean()), float(y_va[b1].mean()), float(y_va[b2].mean())]
            if rates[0] < rates[1] < rates[2]:
                return [round(t0, 4), round(t1, 4)], note
    raise RuntimeError("Could not find monotone risk bands on VALID.")


def fit_split_conformal(p_va: np.ndarray, y_va: np.ndarray, alpha: float = 0.10) -> dict[str, float]:
    """
    Section 5.3(e): Nonconformity s_i = 1 - p(true class);
    q = ceil((n + 1)(1 - alpha)) / n quantile on VALID.
    """
    p = np.asarray(p_va, dtype=np.float64)
    y = np.asarray(y_va, dtype=np.int32)
    s = np.where(y == 1, 1.0 - p, p)
    n = len(s)
    k = int(math.ceil((n + 1) * (1.0 - alpha)))
    k = min(max(k, 1), n)
    q = float(np.sort(s)[k - 1])
    return {"alpha": float(alpha), "q": q, "n_cal": int(n)}


def train_radarnet(radar_data: dict[str, Any], verbose: bool = True) -> dict[str, Any]:
    panel = radar_data["panel"]
    X_log = radar_data["X_log"]
    y = radar_data["y"]
    m_tr = radar_data["masks"]["train"]
    m_va = radar_data["masks"]["valid"]
    m_te = radar_data["masks"]["test"]

    X_tr, y_tr = X_log[m_tr], y[m_tr]
    X_va, y_va = X_log[m_va], y[m_va]
    X_te, y_te = X_log[m_te], y[m_te]
    yrs_tr = panel.loc[m_tr, "year"].values

    # ---- Step 5.3(a): Expanding-window yearly CV inside TRAIN (validate on 2016..2021) ----
    hidden_grid = [(16,), (32, 16), (64, 32)]
    alpha_grid = [1e-3, 1e-2, 1e-1]
    cv_years = [2016, 2017, 2018, 2019, 2020, 2021]

    cv_rows = []
    for h_size in hidden_grid:
        n_params_proxy = sum(h_size)
        for alpha_val in alpha_grid:
            fold_scores = []
            for vy in cv_years:
                fm_tr = yrs_tr < vy
                fm_va = yrs_tr == vy
                sc_f = StandardScaler().fit(X_tr[fm_tr])
                Xf_tr = sc_f.transform(X_tr[fm_tr])
                Xf_va = sc_f.transform(X_tr[fm_va])
                clf = MLPClassifier(
                    hidden_layer_sizes=h_size,
                    activation="relu",
                    alpha=alpha_val,
                    early_stopping=True,
                    validation_fraction=0.15,
                    max_iter=400,
                    random_state=SEED,
                )
                clf.fit(Xf_tr, y_tr[fm_tr])
                p_f = clf.predict_proba(Xf_va)[:, 1]
                fold_scores.append(float(average_precision_score(y_tr[fm_va], p_f)))
            cv_rows.append(
                {
                    "hidden": list(h_size),
                    "alpha": float(alpha_val),
                    "mean_pr_auc": float(np.mean(fold_scores)),
                    "std_pr_auc": float(np.std(fold_scores)),
                    "fold_scores": [round(v, 5) for v in fold_scores],
                    "_size": n_params_proxy,
                }
            )

    # Pick by mean CV PR-AUC; tie (within 1e-4) -> smaller network
    best_score = max(r["mean_pr_auc"] for r in cv_rows)
    near_best = [r for r in cv_rows if best_score - r["mean_pr_auc"] <= 1e-4]
    chosen_cv = sorted(near_best, key=lambda r: (r["_size"], -r["mean_pr_auc"]))[0]
    for r in cv_rows:
        r["selected"] = (r["hidden"] == chosen_cv["hidden"]) and (r["alpha"] == chosen_cv["alpha"])
        del r["_size"]

    chosen_hidden = tuple(chosen_cv["hidden"])
    chosen_alpha = float(chosen_cv["alpha"])

    # ---- Step 5.3(b): Fit StandardScaler on TRAIN only + 5-seed MLP ensemble ----
    scaler = StandardScaler().fit(X_tr)
    sc_mean = scaler.mean_.astype(np.float64)
    sc_std = np.where(scaler.scale_ == 0, 1.0, scaler.scale_).astype(np.float64)

    X_tr_sc = (X_tr - sc_mean) / sc_std
    X_va_sc = (X_va - sc_mean) / sc_std
    X_te_sc = (X_te - sc_mean) / sc_std

    nets = []
    training_curves = []
    for seed_i in range(5):
        mlp = MLPClassifier(
            hidden_layer_sizes=chosen_hidden,
            activation="relu",
            alpha=chosen_alpha,
            early_stopping=True,
            validation_fraction=0.15,
            max_iter=400,
            random_state=seed_i,
        )
        mlp.fit(X_tr_sc, y_tr)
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

    # Verify numpy forward matches sklearn predict_proba to < 1e-10
    for net in nets:
        p_sk = net["mlp"].predict_proba(X_va_sc)[:, 1]
        p_np = mlp_forward(X_va_sc, net["W_np"], net["b_np"])
        assert np.max(np.abs(p_sk - p_np)) < 1e-10, "RadarNet numpy forward mismatch vs sklearn!"

    # ---- Step 5.3(c): Platt calibration strictly on VALID ----
    raw_va = np.mean([mlp_forward(X_va_sc, n["W_np"], n["b_np"]) for n in nets], axis=0)
    platt = fit_platt(raw_va, y_va)

    cal_all, raw_all, per_cal_all = predict_radar_ensemble(X_log, sc_mean, sc_std, nets, platt)
    p_va = cal_all[m_va]
    p_te = cal_all[m_te]

    # ---- Step 5.3(d): Risk bands on VALID ----
    bands, band_note = _select_bands_on_valid(p_va, y_va)

    # ---- Step 5.3(e): Split-Conformal on VALID (alpha = 0.10) ----
    conformal = fit_split_conformal(p_va, y_va, alpha=0.10)

    # ---- Step 5.4: Baselines B0 (airport prior) & B2 (LogisticRegression C=0.3) ----
    ap_prior_map = panel.loc[m_tr].groupby("airport_id")["y_damage"].mean().to_dict()
    b0_va = panel.loc[m_va, "airport_id"].map(ap_prior_map).values.astype(np.float64)
    b0_te = panel.loc[m_te, "airport_id"].map(ap_prior_map).values.astype(np.float64)

    b0_va_ap = float(average_precision_score(y_va, b0_va))
    b0_te_ap = float(average_precision_score(y_te, b0_te))
    # Gate G2 sanity floor: exact panel regression vs Colab notebook
    assert abs(b0_va_ap - 0.8454) <= 0.0005, f"G2 FAIL: B0 VALID PR-AUC={b0_va_ap:.4f} (expected 0.8454)"
    assert abs(b0_te_ap - 0.8589) <= 0.0005, f"G2 FAIL: B0 TEST PR-AUC={b0_te_ap:.4f} (expected 0.8589)"

    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", FutureWarning)
        b2 = LogisticRegression(C=0.3, max_iter=1000, random_state=SEED)
        b2.fit(X_tr_sc, y_tr)
    b2_va = b2.predict_proba(X_va_sc)[:, 1]
    b2_te = b2.predict_proba(X_te_sc)[:, 1]

    # Section 5.5 sanity floor on RadarNet TEST PR-AUC
    rn_va_ap = float(average_precision_score(y_va, p_va))
    rn_te_ap = float(average_precision_score(y_te, p_te))
    assert 0.85 <= rn_te_ap <= 0.95, f"G5 FAIL: RadarNet TEST PR-AUC={rn_te_ap:.4f} outside [0.85, 0.95]"

    # Agreement spread correlation check
    spread_te = per_cal_all[:, m_te].max(axis=0) - per_cal_all[:, m_te].min(axis=0)
    err_te = np.abs(y_te - p_te)
    agree_corr = float(np.corrcoef(spread_te, err_te)[0, 1]) if np.std(spread_te) > 0 else 0.0

    if verbose:
        print(
            f"[RadarNet] CV selected hidden={chosen_hidden}, alpha={chosen_alpha} (CV PR-AUC={chosen_cv['mean_pr_auc']:.4f})"
        )
        print(
            f"[RadarNet] Platt (VALID): a={platt['a']:.4f}, b={platt['b']:.4f} | "
            f"Bands={bands} | Conformal q={conformal['q']:.4f}"
        )
        print(
            f"[RadarNet] B0 PR-AUC VALID={b0_va_ap:.4f} TEST={b0_te_ap:.4f} [G2 PASS] | "
            f"B2 TEST={average_precision_score(y_te, b2_te):.4f} | "
            f"RadarNet VALID={rn_va_ap:.4f} TEST={rn_te_ap:.4f} [G5 PASS]"
        )
        print(
            f"[RadarNet] 5-net agreement spread mean={float(spread_te.mean()):.4f}, corr(|err|)={agree_corr:.3f}"
        )

    return {
        "features": list(RADAR_FEATURES),
        "chosen_hidden": list(chosen_hidden),
        "chosen_alpha": chosen_alpha,
        "cv_grid": cv_rows,
        "scaler_mean": sc_mean,
        "scaler_std": sc_std,
        "nets": nets,
        "training_curves": training_curves,
        "platt": platt,
        "bands": bands,
        "band_note": band_note,
        "conformal": conformal,
        "preds": {
            "cal_all": cal_all,
            "raw_all": raw_all,
            "per_cal_all": per_cal_all,
            "va": p_va,
            "te": p_te,
            "b0_va": b0_va,
            "b0_te": b0_te,
            "b2_va": b2_va,
            "b2_te": b2_te,
        },
        "agreement_stats": {
            "test_mean_spread": float(spread_te.mean()),
            "test_corr_abs_err": agree_corr,
        },
    }
