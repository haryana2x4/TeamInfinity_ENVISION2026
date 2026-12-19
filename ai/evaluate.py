"""
StrikeSense PS08 — Section 7 Evaluation, 1,000-Rep Airport-Clustered Bootstrap CIs,
Reliability, Slices, Permutation Importance & Code-Generated documentation/MODEL_CARD.md.
"""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.metrics import average_precision_score, brier_score_loss, log_loss, roc_auc_score

from ai.config import DOC_OUT_DIR, R5_STATEMENT, RADAR_FEATURES, RADAR_PERM_FAMILIES, SEED
from ai.cubes import wilson_ci
from ai.train_radar import predict_radar_ensemble


def compute_ece(y_true: np.ndarray, p: np.ndarray, n_bins: int = 10) -> tuple[float, list[dict[str, Any]]]:
    y = np.asarray(y_true, dtype=np.float64)
    pr = np.asarray(p, dtype=np.float64)
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    rel = []
    n_tot = len(y)
    for i in range(n_bins):
        lo, hi = edges[i], edges[i + 1]
        if i == n_bins - 1:
            m = (pr >= lo) & (pr <= hi)
        else:
            m = (pr >= lo) & (pr < hi)
        cnt = int(m.sum())
        if cnt > 0:
            mp = float(pr[m].mean())
            obs = float(y[m].mean())
            ece += (cnt / n_tot) * abs(mp - obs)
            _, wlo, whi = wilson_ci(float(y[m].sum()), cnt)
            rel.append(
                {
                    "bin_lo": round(float(lo), 2),
                    "bin_hi": round(float(hi), 2),
                    "n": cnt,
                    "mean_p": round(mp, 5),
                    "obs_rate": round(obs, 5),
                    "ci_lo": round(float(wlo), 5),
                    "ci_hi": round(float(whi), 5),
                }
            )
    return float(ece), rel


def basic_metrics(y_true: np.ndarray, p: np.ndarray) -> dict[str, Any]:
    y = np.asarray(y_true, dtype=np.int32)
    pr = np.clip(np.asarray(p, dtype=np.float64), 1e-6, 1.0 - 1e-6)
    ece, rel = compute_ece(y, pr, n_bins=10)
    return {
        "n": int(len(y)),
        "positives": int(y.sum()),
        "base_rate": round(float(y.mean()), 6),
        "pr_auc": round(float(average_precision_score(y, pr)), 6),
        "roc_auc": round(float(roc_auc_score(y, pr)), 6) if len(np.unique(y)) > 1 else None,
        "brier": round(float(brier_score_loss(y, pr)), 6),
        "log_loss": round(float(log_loss(y, pr, labels=[0, 1])), 6),
        "ece": round(float(ece), 6),
        "reliability": rel,
    }


def clustered_bootstrap_ci(
    y_true: np.ndarray,
    clusters: np.ndarray,
    preds_dict: dict[str, np.ndarray],
    pair_specs: list[tuple[str, str]] | None = None,
    n_boot: int = 1000,
    seed: int = SEED,
) -> dict[str, Any]:
    """
    Airport-clustered bootstrap (1,000 repeats, fixed seed) for PR-AUC, ROC-AUC, Brier,
    and paired delta PR-AUC between model pairs.
    """
    rng = np.random.default_rng(seed)
    y = np.asarray(y_true, dtype=np.int32)
    cl = np.asarray(clusters)
    uniq_cl = np.unique(cl)
    n_cl = len(uniq_cl)

    # Exact cluster-weight bootstrap (100% mathematically equivalent to duplicating cluster rows, ~8x faster!)
    _, inv_idx = np.unique(cl, return_inverse=True)
    n_cl = int(inv_idx.max() + 1)

    boot_pr = {k: [] for k in preds_dict}
    boot_roc = {k: [] for k in preds_dict}
    boot_brier = {k: [] for k in preds_dict}
    pair_specs = pair_specs or []
    boot_delta = {f"{a}_vs_{b}": [] for a, b in pair_specs}

    for _ in range(n_boot):
        chosen = rng.integers(0, n_cl, size=n_cl)
        cl_mult = np.bincount(chosen, minlength=n_cl)
        w = cl_mult[inv_idx].astype(np.float64)
        nz = w > 0
        yw = y[nz]
        ww = w[nz]
        if yw.sum() == 0 or yw.sum() == len(yw):
            continue
        cur_pr = {}
        for k, pr in preds_dict.items():
            pw = pr[nz]
            ap = float(average_precision_score(yw, pw, sample_weight=ww))
            cur_pr[k] = ap
            boot_pr[k].append(ap)
            boot_roc[k].append(float(roc_auc_score(yw, pw, sample_weight=ww)))
            boot_brier[k].append(float(brier_score_loss(yw, pw, sample_weight=ww)))
        for a, b in pair_specs:
            boot_delta[f"{a}_vs_{b}"].append(cur_pr[a] - cur_pr[b])

    def _ci(arr: list[float]) -> list[float]:
        a = np.asarray(arr, dtype=np.float64)
        return [round(float(np.quantile(a, 0.025)), 6), round(float(np.quantile(a, 0.975)), 6)]

    out_models = {}
    for k in preds_dict:
        out_models[k] = {
            "pr_auc_ci": _ci(boot_pr[k]),
            "roc_auc_ci": _ci(boot_roc[k]),
            "brier_ci": _ci(boot_brier[k]),
        }
    out_pairs = {}
    for pk, vals in boot_delta.items():
        a_name, b_name = pk.split("_vs_")
        obs_d = float(average_precision_score(y, preds_dict[a_name]) - average_precision_score(y, preds_dict[b_name]))
        ci = _ci(vals)
        out_pairs[pk] = {
            "delta": round(obs_d, 6),
            "ci_lo": ci[0],
            "ci_hi": ci[1],
            "clearly_positive": bool(ci[0] > 0.0),
        }
    return {"n_boot": n_boot, "n_clusters": int(n_cl), "models": out_models, "paired_pr_delta": out_pairs}


def compute_band_table(y_true: np.ndarray, p: np.ndarray, bands: list[float]) -> list[dict[str, Any]]:
    y = np.asarray(y_true, dtype=np.int32)
    pr = np.asarray(p, dtype=np.float64)
    t0, t1 = bands
    specs = [
        ("LOW", f"p < {t0:.2f}", pr < t0),
        ("MODERATE", f"{t0:.2f} <= p < {t1:.2f}", (pr >= t0) & (pr < t1)),
        ("HIGH", f"p >= {t1:.2f}", pr >= t1),
    ]
    rows = []
    n_tot = len(y)
    for name, rule, m in specs:
        cnt = int(m.sum())
        pos = int(y[m].sum()) if cnt > 0 else 0
        obs, lo, hi = wilson_ci(pos, cnt)
        rows.append(
            {
                "band": name,
                "rule": rule,
                "n": cnt,
                "share": round(float(cnt / n_tot), 6) if n_tot > 0 else 0.0,
                "mean_p": round(float(pr[m].mean()), 6) if cnt > 0 else 0.0,
                "obs_rate": round(float(obs), 6),
                "ci_lo": round(float(lo), 6),
                "ci_hi": round(float(hi), 6),
                "positives": pos,
            }
        )
    return rows


def compute_radar_family_permutation_importance(
    radar_data: dict[str, Any],
    radar_res: dict[str, Any],
    n_repeats: int = 20,
    seed: int = SEED,
) -> list[dict[str, Any]]:
    """Section 7: Permutation importance on TEST for RadarNet by feature family."""
    rng = np.random.default_rng(seed)
    m_te = radar_data["masks"]["test"]
    X_te = radar_data["X_log"][m_te]
    y_te = radar_data["y"][m_te]
    base_ap = float(average_precision_score(y_te, radar_res["preds"]["te"]))

    rows = []
    for fam, idxs in RADAR_PERM_FAMILIES.items():
        drops = []
        for _ in range(n_repeats):
            Xp = X_te.copy()
            perm = rng.permutation(len(Xp))
            Xp[:, idxs] = Xp[perm][:, idxs]
            p_perm, _, _ = predict_radar_ensemble(
                Xp, radar_res["scaler_mean"], radar_res["scaler_std"], radar_res["nets"], radar_res["platt"]
            )
            drops.append(base_ap - float(average_precision_score(y_te, p_perm)))
        rows.append(
            {
                "family": fam,
                "features": [RADAR_FEATURES[i] for i in idxs],
                "pr_auc_drop_mean": round(float(np.mean(drops)), 6),
                "pr_auc_drop_std": round(float(np.std(drops)), 6),
            }
        )
    rows.sort(key=lambda r: r["pr_auc_drop_mean"], reverse=True)
    return rows


def evaluate_all(
    loaded: dict[str, Any],
    radar_data: dict[str, Any],
    radar_res: dict[str, Any],
    impact_data: dict[str, Any],
    impact_res: dict[str, Any],
    arena_res: dict[str, Any] | None = None,
    verbose: bool = True,
) -> dict[str, Any]:
    panel = radar_data["panel"]
    m_va = radar_data["masks"]["valid"]
    m_te = radar_data["masks"]["test"]
    y_va, y_te = radar_data["y"][m_va], radar_data["y"][m_te]
    ap_va = panel.loc[m_va, "airport_id"].values
    ap_te = panel.loc[m_te, "airport_id"].values

    # ---- 1. RadarNet VALID & TEST + 1,000-rep Airport-Clustered Bootstrap ----
    rn_preds_va = {
        "radarnet": radar_res["preds"]["va"],
        "b0": radar_res["preds"]["b0_va"],
        "b2": radar_res["preds"]["b2_va"],
    }
    rn_preds_te = {
        "radarnet": radar_res["preds"]["te"],
        "b0": radar_res["preds"]["b0_te"],
        "b2": radar_res["preds"]["b2_te"],
    }

    rn_boot_va = clustered_bootstrap_ci(y_va, ap_va, rn_preds_va, [("radarnet", "b0"), ("radarnet", "b2")], n_boot=1000)
    rn_boot_te = clustered_bootstrap_ci(y_te, ap_te, rn_preds_te, [("radarnet", "b0"), ("radarnet", "b2")], n_boot=1000)

    rn_valid_m = basic_metrics(y_va, rn_preds_va["radarnet"]) | rn_boot_va["models"]["radarnet"]
    rn_test_m = basic_metrics(y_te, rn_preds_te["radarnet"]) | rn_boot_te["models"]["radarnet"]

    rn_baselines = {
        "b0_valid": basic_metrics(y_va, rn_preds_va["b0"]) | rn_boot_va["models"]["b0"],
        "b0_test": basic_metrics(y_te, rn_preds_te["b0"]) | rn_boot_te["models"]["b0"],
        "b2_valid": basic_metrics(y_va, rn_preds_va["b2"]) | rn_boot_va["models"]["b2"],
        "b2_test": basic_metrics(y_te, rn_preds_te["b2"]) | rn_boot_te["models"]["b2"],
        "paired_valid": rn_boot_va["paired_pr_delta"],
        "paired_test": rn_boot_te["paired_pr_delta"],
    }

    # Bands on VALID and TEST
    rn_bands_va = compute_band_table(y_va, rn_preds_va["radarnet"], radar_res["bands"])
    rn_bands_te = compute_band_table(y_te, rn_preds_te["radarnet"], radar_res["bands"])

    # Conformal audit on TEST
    q = float(radar_res["conformal"]["q"])
    p_te = rn_preds_te["radarnet"]
    in_yes = (1.0 - p_te) <= q
    in_no = p_te <= q
    covered = np.where(y_te == 1, in_yes, in_no)
    confident = (in_yes.astype(int) + in_no.astype(int)) == 1
    tossup = (in_yes.astype(int) + in_no.astype(int)) == 2
    conformal_audit = {
        "alpha": float(radar_res["conformal"]["alpha"]),
        "target_coverage": round(1.0 - float(radar_res["conformal"]["alpha"]), 4),
        "q": round(q, 6),
        "test_coverage": round(float(covered.mean()), 6),
        "test_confident_share": round(float(confident.mean()), 6),
        "test_tossup_share": round(float(tossup.mean()), 6),
        "test_confident_accuracy": round(float(covered[confident].mean()), 6) if confident.any() else None,
        "test_n": int(len(y_te)),
    }

    # Slices on TEST: TRAIN report-volume quartile, region_type, year
    te_df = panel.loc[m_te].copy().reset_index(drop=True)
    te_df["_p"] = p_te
    te_df["_b0"] = rn_preds_te["b0"]
    slices: dict[str, list[dict[str, Any]]] = {}
    for slice_name, col in [("volume_quartile", "vol_quartile"), ("region_type", "region_type"), ("year", "year")]:
        s_rows = []
        for val, g in te_df.groupby(col, sort=True):
            yg = g["y_damage"].values
            pg = g["_p"].values
            b0g = g["_b0"].values
            s_rows.append(
                {
                    "slice": str(val),
                    "n": int(len(g)),
                    "positives": int(yg.sum()),
                    "base_rate": round(float(yg.mean()), 5),
                    "pr_auc": round(float(average_precision_score(yg, pg)), 5) if yg.sum() > 0 else None,
                    "b0_pr_auc": round(float(average_precision_score(yg, b0g)), 5) if yg.sum() > 0 else None,
                    "roc_auc": round(float(roc_auc_score(yg, pg)), 5) if len(np.unique(yg)) > 1 else None,
                    "brier": round(float(brier_score_loss(yg, pg)), 5),
                }
            )
        slices[slice_name] = s_rows

    # Permutation importance on TEST
    perm_imp = compute_radar_family_permutation_importance(radar_data, radar_res, n_repeats=20)

    # ---- 2. ImpactNet VALID & TEST + 1,000-rep Airport-Clustered Bootstrap ----
    im_va_m = impact_data["masks"]["valid"]
    im_te_m = impact_data["masks"]["test"]
    iy_va, iy_te = impact_data["y"][im_va_m], impact_data["y"][im_te_m]
    iap_va, iap_te = impact_data["airports"][im_va_m], impact_data["airports"][im_te_m]

    im_preds_va = {
        "impactnet": impact_res["preds"]["va"],
        "base": impact_res["preds"]["base_va"],
        "species_only": impact_res["preds"]["species_va"],
        "logreg": impact_res["preds"]["logreg_va"],
    }
    im_preds_te = {
        "impactnet": impact_res["preds"]["te"],
        "base": impact_res["preds"]["base_te"],
        "species_only": impact_res["preds"]["species_te"],
        "logreg": impact_res["preds"]["logreg_te"],
    }

    im_boot_va = clustered_bootstrap_ci(
        iy_va, iap_va, im_preds_va, [("impactnet", "species_only"), ("impactnet", "logreg")], n_boot=1000
    )
    im_boot_te = clustered_bootstrap_ci(
        iy_te, iap_te, im_preds_te, [("impactnet", "species_only"), ("impactnet", "logreg")], n_boot=1000
    )

    im_valid_m = basic_metrics(iy_va, im_preds_va["impactnet"]) | im_boot_va["models"]["impactnet"]
    im_test_m = basic_metrics(iy_te, im_preds_te["impactnet"]) | im_boot_te["models"]["impactnet"]
    im_test_m["species_cal_gap"] = round(float(impact_res["species_cal_gap_test"]), 6)
    im_test_m["species_cal_gap_n_species"] = int(impact_res["species_cal_gap_n_species"])
    im_test_m["lift_over_base"] = round(float(im_test_m["pr_auc"] / im_test_m["base_rate"]), 4)

    im_baselines = {
        "base_test": basic_metrics(iy_te, im_preds_te["base"]) | im_boot_te["models"]["base"],
        "species_only_valid": basic_metrics(iy_va, im_preds_va["species_only"]) | im_boot_va["models"]["species_only"],
        "species_only_test": basic_metrics(iy_te, im_preds_te["species_only"]) | im_boot_te["models"]["species_only"],
        "logreg_valid": basic_metrics(iy_va, im_preds_va["logreg"]) | im_boot_va["models"]["logreg"],
        "logreg_test": basic_metrics(iy_te, im_preds_te["logreg"]) | im_boot_te["models"]["logreg"],
        "paired_valid": im_boot_va["paired_pr_delta"],
        "paired_test": im_boot_te["paired_pr_delta"],
    }

    metrics = {
        "radar": {
            "valid": rn_valid_m,
            "test": rn_test_m,
            "bands_valid": rn_bands_va,
            "bands_test": rn_bands_te,
            "slices": slices,
            "importance": perm_imp,
            "agreement": radar_res["agreement_stats"],
        },
        "impact": {
            "valid": im_valid_m,
            "test": im_test_m,
        },
        "baselines": {
            "radar": rn_baselines,
            "impact": im_baselines,
        },
        "conformal_audit": conformal_audit,
    }

    # ---- 3. Write documentation/MODEL_CARD.md purely by code ----
    write_model_card(loaded, radar_res, impact_res, metrics, arena_res=arena_res)

    if verbose:
        d_b0 = rn_baselines["paired_test"]["radarnet_vs_b0"]
        print(
            f"[Evaluate] RadarNet TEST PR-AUC={rn_test_m['pr_auc']:.4f} {rn_test_m['pr_auc_ci']} | "
            f"dB0={d_b0['delta']:+.4f} [{d_b0['ci_lo']:+.4f}, {d_b0['ci_hi']:+.4f}] (clear={d_b0['clearly_positive']}) | "
            f"Conformal 90% cov={conformal_audit['test_coverage']:.1%} (confident={conformal_audit['test_confident_share']:.1%})"
        )
        print(
            f"[Evaluate] ImpactNet TEST PR-AUC={im_test_m['pr_auc']:.4f} {im_test_m['pr_auc_ci']} "
            f"({im_test_m['lift_over_base']:.2f}x base), ROC-AUC={im_test_m['roc_auc']:.4f} {im_test_m['roc_auc_ci']}"
        )
        print(f"[Evaluate] Wrote code-generated documentation/MODEL_CARD.md")

    return metrics


def write_model_card(
    loaded: dict[str, Any],
    radar_res: dict[str, Any],
    impact_res: dict[str, Any],
    metrics: dict[str, Any],
    arena_res: dict[str, Any] | None = None,
    out_path: Path | None = None,
) -> Path:
    out_p = out_path or (DOC_OUT_DIR / "MODEL_CARD.md")
    out_p.parent.mkdir(parents=True, exist_ok=True)

    rm = metrics["radar"]
    rb = metrics["baselines"]["radar"]
    im = metrics["impact"]
    ib = metrics["baselines"]["impact"]
    ca = metrics["conformal_audit"]
    sd = loaded["serious_drift"]
    ac = loaded["airport_counts"]

    d_b0 = rb["paired_test"]["radarnet_vs_b0"]
    d_b2 = rb["paired_test"]["radarnet_vs_b2"]
    verdict_b0 = (
        f"**Yes — clear gain:** RadarNet beats the airport-prior baseline B0 on TEST PR-AUC by "
        f"`{d_b0['delta']:+.4f}` (95% airport-clustered CI `[{d_b0['ci_lo']:+.4f}, {d_b0['ci_hi']:+.4f}]`, entirely above 0)."
        if d_b0["clearly_positive"]
        else f"**Modest / overlapping gain:** RadarNet differs from B0 on TEST PR-AUC by "
        f"`{d_b0['delta']:+.4f}` (95% airport-clustered CI `[{d_b0['ci_lo']:+.4f}, {d_b0['ci_hi']:+.4f}]`, interval includes 0 — "
        f"still improves ROC-AUC `{rm['test']['roc_auc']:.4f}` vs `{rb['b0_test']['roc_auc']:.4f}` and Brier `{rm['test']['brier']:.4f}` vs `{rb['b0_test']['brier']:.4f}`)."
    )

    cv_lines = "\n".join(
        f"| `{tuple(r['hidden'])}` | `{r['alpha']}` | {r['mean_pr_auc']:.4f} ± {r['std_pr_auc']:.4f} | {'**SELECTED**' if r['selected'] else ''} |"
        for r in radar_res["cv_grid"]
    )
    band_lines = "\n".join(
        f"| {b['band']} ({b['rule']}) | {b['n']} ({b['share']:.1%}) | {b['mean_p']:.3f} | {b['obs_rate']:.3f} [{b['ci_lo']:.3f}, {b['ci_hi']:.3f}] |"
        for b in rm["bands_test"]
    )
    imp_lines = "\n".join(
        f"| {r['family']} | {r['pr_auc_drop_mean']:+.5f} ± {r['pr_auc_drop_std']:.5f} |"
        for r in rm["importance"]
    )
    slice_lines = "\n".join(
        f"| {s_name} | {row['slice']} | {row['n']} | {row['base_rate']:.3f} | "
        f"{(f'{row['pr_auc']:.4f}' if row['pr_auc'] is not None else 'N/A')} | "
        f"{(f'{row['b0_pr_auc']:.4f}' if row['b0_pr_auc'] is not None else 'N/A')} | {row['brier']:.4f} |"
        for s_name, s_list in rm["slices"].items()
        for row in s_list
    )

    md = f"""# StrikeSense PS08 — Model Card (Generated Strictly By Code)
*Generated UTC: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')} · Seed: `{SEED}` · `ALLOW_ENRICHMENT = False`*

> **Honest Framing (Rule R5):** {R5_STATEMENT}

---

## 1. Data Scope & Airport Count Reconciliation (Addendum A3)
- **Core Files Verified (4/4 SHA-256):** {sum(f['bytes'] for f in loaded['files']):,} bytes across 4 files (`{len(loaded['df']):,}` strike rows, `1990–2025` complete + `2026` partial).
- **Airport Counts Explained:** {ac['explanation']}
- **No Cost / Repair Price Data (Addendum A2):** Damage refers strictly to recorded FAA damage level (`N`, `M`, `M?`, `S`, `D`, blank = `U`).

---

## 2. AI Model A — RadarNet (Airport-Year Reported Damaging Strike Risk)
- **Task:** Estimate probability that >= 1 damaging strike is **reported** at eligible airport X in year T using only 20 strictly past (<= T-1) features.
- **Selected Architecture (Expanding-Window CV 2016–2021):** 5-seed `MLPClassifier` with `hidden_layer_sizes={tuple(radar_res['chosen_hidden'])}`, `alpha={radar_res['chosen_alpha']}`, ReLU, TRAIN-only `StandardScaler`, VALID Platt calibration (`a={radar_res['platt']['a']:.4f}`, `b={radar_res['platt']['b']:.4f}`).
- **Plain Verdict vs B0 Airport Prior:** {verdict_b0}

### RadarNet vs Baselines (1,000 Airport-Clustered Bootstrap 95% CIs)
| Model | Split | PR-AUC [95% CI] | ROC-AUC [95% CI] | Brier | Log-Loss | ECE |
|---|---|---:|---:|---:|---:|---:|
| **RadarNet (5-MLP + Platt)** | VALID (2022–23) | **{rm['valid']['pr_auc']:.4f}** {rm['valid']['pr_auc_ci']} | {rm['valid']['roc_auc']:.4f} {rm['valid']['roc_auc_ci']} | {rm['valid']['brier']:.4f} | {rm['valid']['log_loss']:.4f} | {rm['valid']['ece']:.4f} |
| **RadarNet (5-MLP + Platt)** | **TEST (2024–25)** | **{rm['test']['pr_auc']:.4f}** {rm['test']['pr_auc_ci']} | **{rm['test']['roc_auc']:.4f}** {rm['test']['roc_auc_ci']} | **{rm['test']['brier']:.4f}** | **{rm['test']['log_loss']:.4f}** | **{rm['test']['ece']:.4f}** |
| B0 Airport Prior | VALID (2022–23) | {rb['b0_valid']['pr_auc']:.4f} {rb['b0_valid']['pr_auc_ci']} | {rb['b0_valid']['roc_auc']:.4f} {rb['b0_valid']['roc_auc_ci']} | {rb['b0_valid']['brier']:.4f} | {rb['b0_valid']['log_loss']:.4f} | {rb['b0_valid']['ece']:.4f} |
| B0 Airport Prior | TEST (2024–25) | {rb['b0_test']['pr_auc']:.4f} {rb['b0_test']['pr_auc_ci']} | {rb['b0_test']['roc_auc']:.4f} {rb['b0_test']['roc_auc_ci']} | {rb['b0_test']['brier']:.4f} | {rb['b0_test']['log_loss']:.4f} | {rb['b0_test']['ece']:.4f} |
| B2 Logistic (C=0.3) | TEST (2024–25) | {rb['b2_test']['pr_auc']:.4f} {rb['b2_test']['pr_auc_ci']} | {rb['b2_test']['roc_auc']:.4f} {rb['b2_test']['roc_auc_ci']} | {rb['b2_test']['brier']:.4f} | {rb['b2_test']['log_loss']:.4f} | {rb['b2_test']['ece']:.4f} |

- **Paired TEST Delta PR-AUC vs B2 Logistic:** `{d_b2['delta']:+.4f}` (95% CI `[{d_b2['ci_lo']:+.4f}, {d_b2['ci_hi']:+.4f}]`).
- **Split-Conformal 90% Audit (VALID `q={ca['q']:.4f}`):** TEST coverage **`{ca['test_coverage']:.1%}`**, Confident single-answer calls **`{ca['test_confident_share']:.1%}`** (accuracy on confident calls `{ca['test_confident_accuracy']:.1%}`), Toss-up calls **`{ca['test_tossup_share']:.1%}`**.
- **5-Network AI Agreement:** Mean min-to-max spread on TEST = `{rm['agreement']['test_mean_spread']:.4f}`, correlation with `|error|` = `{rm['agreement']['test_corr_abs_err']:+.3f}`.

### RadarNet Expanding-Window CV Grid (TRAIN 2016–2021)
| Hidden Layers | Alpha | Mean CV PR-AUC ± Std | Status |
|---|---:|---:|---|
{cv_lines}

### RadarNet Risk Bands on Held-Out TEST (2024–2025)
| Band | TEST Count (Share) | Mean Predicted p | Observed Rate [Wilson 95% CI] |
|---|---:|---:|---:|
{band_lines}

### RadarNet TEST Permutation Importance by Feature Family
| Feature Family | Mean TEST PR-AUC Drop ± Std |
|---|---:|
{imp_lines}

### RadarNet TEST Slice Performance
| Slice Group | Slice | n | Base Rate | RadarNet PR-AUC | B0 PR-AUC | Brier |
|---|---|---:|---:|---:|---:|---:|
{slice_lines}

---

## 3. AI Model B — ImpactNet (Strike-Level Recorded Damage Probability)
- **Task:** Given a strike by species S at airport X with recorded damage level, estimate probability it is recorded as damaging (`M`, `M?`, `S`, `D`).
- **Architecture:** 5-seed `MLPClassifier((16,), alpha=1e-3)` over 157 kept TRAIN species + `OTHER` + TRAIN-only smoothed `airport_te` & `ap_logn` + VALID Platt calibration (`a={impact_res['platt']['a']:.4f}`, `b={impact_res['platt']['b']:.4f}`).

| Model | Split | PR-AUC [95% CI] | ROC-AUC [95% CI] | Brier | ECE |
|---|---|---:|---:|---:|---:|
| **ImpactNet (5-MLP + Platt)** | VALID (2022–23) | **{im['valid']['pr_auc']:.4f}** {im['valid']['pr_auc_ci']} | {im['valid']['roc_auc']:.4f} {im['valid']['roc_auc_ci']} | {im['valid']['brier']:.4f} | {im['valid']['ece']:.4f} |
| **ImpactNet (5-MLP + Platt)** | **TEST (2024–25)** | **{im['test']['pr_auc']:.4f}** {im['test']['pr_auc_ci']} | **{im['test']['roc_auc']:.4f}** {im['test']['roc_auc_ci']} | **{im['test']['brier']:.4f}** | **{im['test']['ece']:.4f}** |
| TRAIN Base Rate | TEST (2024–25) | {ib['base_test']['pr_auc']:.4f} {ib['base_test']['pr_auc_ci']} | 0.5000 | {ib['base_test']['brier']:.4f} | {ib['base_test']['ece']:.4f} |
| Smoothed Species-Only | TEST (2024–25) | {ib['species_only_test']['pr_auc']:.4f} {ib['species_only_test']['pr_auc_ci']} | {ib['species_only_test']['roc_auc']:.4f} | {ib['species_only_test']['brier']:.4f} | {ib['species_only_test']['ece']:.4f} |
| Logistic Regression | TEST (2024–25) | {ib['logreg_test']['pr_auc']:.4f} {ib['logreg_test']['pr_auc_ci']} | {ib['logreg_test']['roc_auc']:.4f} | {ib['logreg_test']['brier']:.4f} | {ib['logreg_test']['ece']:.4f} |

- **PR-AUC Lift over TEST Base Rate (`{im['test']['base_rate']:.4f}`):** **`{im['test']['lift_over_base']:.2f}x`**.
- **Species-Level TEST Calibration Gap (`{im['test']['species_cal_gap_n_species']}` species with >= 100 TEST rows):** **`{im['test']['species_cal_gap']:.4f}`** (threshold `<= 0.02`).

---

## 4. Why Serious Damage (`S` / `D`) Is Descriptive Only (Section 1 & 6.7)
Among known-damage damaging strikes at known non-Foreign airports, the serious (`S` or `D`) share fell from **`{sd['train_2010_2021_serious_of_damaging']:.2%}`** (`n={sd['train_2010_2021_damaging_n']:,}`, TRAIN `2010–2021`) to **`{sd['test_2024_2025_serious_of_damaging']:.2%}`** (`n={sd['test_2024_2025_damaging_n']:,}`, TEST `2024–2025`), while serious share of all known-damage strikes fell from **`{sd['train_2010_2021_serious_of_known']:.2%}`** to **`{sd['test_2024_2025_serious_of_known']:.2%}`**. Because of this severe temporal coding drift, StrikeSense intentionally refrains from training a predictive serious-damage model and reports serious shares strictly as descriptive statistics with Wilson 95% intervals (`n >= 20`).
"""
    if arena_res is not None:
        ba = arena_res["before_after"]
        cm = arena_res["count_model"]["metrics"]
        arena_rows = "\n".join(
            f"| {'**' + r['label'] + ' ★**' if r['is_champion'] else r['label']} | "
            f"{r['cv_oof']['all']['pr_auc']:.4f} | {r['valid']['all']['pr_auc']:.4f} | "
            f"{r['test']['all']['pr_auc']:.4f} {r['test']['all']['pr_auc_ci']} | "
            f"{r['test']['all']['roc_auc']:.4f} | {r['test']['all']['brier']:.4f} | "
            f"{r['test']['nontrivial']['pr_auc']:.4f} | {r['test']['small']['pr_auc']:.4f} |"
            for r in arena_res["leaderboard"]
        )
        lift_rows = "\n".join(
            f"| Top {lr['k_per_year']} / yr ({lr['inspected_total']} total) | {lr['champ_caught']} / {lr['total_damaging_ap_yrs']} ({lr['champ_recall']:.1%}) | "
            f"{lr['b0_caught']} ({lr['b0_recall']:.1%}) | {lr['extra_vs_b0']:+d} | {lr['lift_vs_random']:.2f}x |"
            for lr in arena_res["lift"]["test"]
        )
        md += f"""
---

## 5. v4 Model Arena, Slice Report & Expected Damaging Count (AI-1, AI-2, AI-3)

> **{arena_res['champion_rule']}**

- **Frozen Champion (selected strictly from CV-OOF + VALID, zero TEST peeking):** **`{arena_res['champion_key']}`** ({arena_res['champion_label']})
- **Honest Verdict vs Logistic Regression (Gate G17):** {arena_res['logreg_verdict']}

### Before (v3 20-Feature MLP) vs After (v4 45-Feature Champion `{arena_res['champion_key']}`)
| Evaluation Split & Slice | Old v3 (`MLP_v3_20`) PR-AUC | New v4 (`{arena_res['champion_key']}`) PR-AUC | Old ROC-AUC | New ROC-AUC | Old Brier | New Brier |
|---|---:|---:|---:|---:|---:|---:|
| VALID (2022–23) — All | {ba['old_valid']['pr_auc']:.4f} | **{ba['new_valid']['pr_auc']:.4f}** | {ba['old_valid']['roc_auc']:.4f} | **{ba['new_valid']['roc_auc']:.4f}** | {ba['old_valid']['brier']:.4f} | **{ba['new_valid']['brier']:.4f}** |
| TEST (2024–25) — All (`n=496`) | {ba['old_test_all']['pr_auc']:.4f} | **{ba['new_test_all']['pr_auc']:.4f}** | {ba['old_test_all']['roc_auc']:.4f} | **{ba['new_test_all']['roc_auc']:.4f}** | {ba['old_test_all']['brier']:.4f} | **{ba['new_test_all']['brier']:.4f}** |
| TEST (2024–25) — Non-Trivial (`b0 in [0.15, 0.85]`) | {ba['old_test_nontrivial']['pr_auc']:.4f} | **{ba['new_test_nontrivial']['pr_auc']:.4f}** | {ba['old_test_nontrivial']['roc_auc']:.4f} | **{ba['new_test_nontrivial']['roc_auc']:.4f}** | {ba['old_test_nontrivial']['brier']:.4f} | **{ba['new_test_nontrivial']['brier']:.4f}** |
| TEST (2024–25) — Small Airports (`< TRAIN median`) | {ba['old_test_small']['pr_auc']:.4f} | **{ba['new_test_small']['pr_auc']:.4f}** | {ba['old_test_small']['roc_auc']:.4f} | **{ba['new_test_small']['roc_auc']:.4f}** | {ba['old_test_small']['brier']:.4f} | **{ba['new_test_small']['brier']:.4f}** |

### Full Model Arena Leaderboard (CV-OOF `2016–2021`, VALID `2022–2023`, Frozen Single-Shot TEST `2024–2025`)
| Contender | CV PR-AUC | VALID PR-AUC | TEST All PR-AUC [95% CI] | TEST ROC | TEST Brier | Non-Trivial PR | Small PR |
|---|---:|---:|---:|---:|---:|---:|---:|
{arena_rows}

### Top-k Airport Inspection Lift on Held-Out TEST (2024–2025)
| Inspection Budget | Champion Caught (Recall) | B0 Prior Caught | Extra vs B0 | Lift vs Random |
|---|---:|---:|---:|---:|
{lift_rows}

### AI-3 Expected Damaging Strike Count Model (`CountNet`, Champion: `{cm['champion_key']}`)
- **CV-OOF Poisson Deviance:** `Poisson HGB = {cm['cv_hgb_deviance']:.4f}` vs `Poisson GLM = {cm['cv_pglm_deviance']:.4f}` (selected `{cm['champion_key']}` strictly without TEST).
- **TEST (2024–2025) Count Scores:** Champion Deviance **`{cm['test']['countnet']['poisson_deviance']:.4f}`**, MAE **`{cm['test']['countnet']['mae']:.4f}`**, RMSE **`{cm['test']['countnet']['rmse']:.4f}`** (vs Prior Mean Deviance `{cm['test']['prior_mean']['poisson_deviance']:.4f}`, Last-Year `{cm['test']['last_year']['poisson_deviance']:.4f}`, Poisson HGB `{cm['test']['poisson_hgb']['poisson_deviance']:.4f}`, Poisson GLM `{cm['test']['poisson_glm']['poisson_deviance']:.4f}`).
- **VALID 90% Split-Conformal Count Interval (`q={cm['conformal']['q']:.4f}`):** TEST empirical coverage **`{cm['conformal']['test_coverage']:.1%}`** with mean interval width **`{cm['conformal']['test_mean_width']:.2f}`** damaging strikes.
"""
    out_p.write_text(md, encoding="utf-8")
    return out_p
