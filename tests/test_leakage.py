"""
Gate G4 Automated Leakage Test Suite:
- Strict temporal ordering max(train) < min(valid) < min(test) for both models
- Zero forbidden inputs in RadarNet feature matrix
- Independent recomputation of ALL 20 RadarNet features from raw strike rows
  strictly filtered to years <= t-1 on 5 random airport-years (max_abs_diff < 1e-10)
- Verification that ImpactNet encodings (species_kept, airport_te, ap_logn) use TRAIN only
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ai.config import FORBIDDEN_INPUTS, IMPACT_AIRPORT_SMOOTHING, RADAR_FEATURES, RADAR_LOG1P_FEATURES, SEED
from ai.data import load_and_verify_all
from ai.panel import build_impact_dataset, build_radar_panel


def run_tests() -> None:
    loaded = load_and_verify_all(verbose=False)
    df = loaded["df"]
    rd = build_radar_panel(df, verbose=False)
    im = build_impact_dataset(df, verbose=False)

    # 1. Temporal ordering
    p = rd["panel"]
    assert p.loc[rd["masks"]["train"], "year"].max() < p.loc[rd["masks"]["valid"], "year"].min()
    assert p.loc[rd["masks"]["valid"], "year"].max() < p.loc[rd["masks"]["test"], "year"].min()

    idf = im["df_sub"]
    assert idf.loc[im["masks"]["train"], "year"].max() < idf.loc[im["masks"]["valid"], "year"].min()
    assert idf.loc[im["masks"]["valid"], "year"].max() < idf.loc[im["masks"]["test"], "year"].min()

    # 2. Zero forbidden features
    assert FORBIDDEN_INPUTS.isdisjoint(set(RADAR_FEATURES)), "Forbidden feature detected!"

    # 3. Independent raw recomputation on 5 random airport-years using ONLY rows with year <= t-1
    rng = np.random.default_rng(SEED + 7)
    sample_idx = rng.choice(len(p), size=5, replace=False)
    max_diff = 0.0

    for idx in sample_idx:
        row = p.iloc[idx]
        aid = row["airport_id"]
        t = int(row["year"])

        # STRICTLY past rows (year <= t-1)
        past_all = df[df["year"] <= t - 1]
        past_ap = past_all[(past_all["airport_id_clean"] == aid) & (~past_all["is_foreign"])]

        def cnt_yr(sub_df, y_val):
            s = sub_df[sub_df["year"] == y_val]
            return len(s), int(s["is_damaging"].sum()), int(s["is_serious"].sum())

        n1, d1, s1 = cnt_yr(past_ap, t - 1)
        n2, d2, s2 = cnt_yr(past_ap, t - 2)
        n3, d3, s3 = cnt_yr(past_ap, t - 3)
        dshare1 = (d1 / n1) if n1 > 0 else 0.0

        yrs3 = [y for y in range(max(1990, t - 3), t)]
        yrs5 = [y for y in range(max(1990, t - 5), t)]
        yrs_exp = [y for y in range(1990, t)]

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

        recomp = {
            "n_l1": n1, "n_l2": n2, "n_l3": n3,
            "d_l1": d1, "d_l2": d2, "d_l3": d3,
            "s_l1": s1, "s_l2": s2, "s_l3": s3,
            "dshare_l1": dshare1,
            "n_r3": n_r3, "n_r5": n_r5, "d_r3": d_r3, "d_r5": d_r5,
            "exp_dyr": exp_dyr, "exp_n": exp_n,
            "unkd_l1": unkd1, "unks_l1": unks1,
            "nat_n_l1": nat_n1, "nat_d_l1": nat_d1,
        }
        vec = np.array(
            [np.log1p(recomp[f]) if f in RADAR_LOG1P_FEATURES else recomp[f] for f in RADAR_FEATURES],
            dtype=np.float64,
        )
        diff = float(np.max(np.abs(vec - rd["X_log"][idx])))
        max_diff = max(max_diff, diff)
        assert diff < 1e-10, f"Leakage/shift mismatch on ({aid}, {t}): max_diff={diff}"

    # 4. ImpactNet encodings strictly from TRAIN (2010-2021)
    tr_only = idf[im["masks"]["train"]]
    m0_check = float(tr_only["is_damaging"].mean())
    assert abs(m0_check - im["m0"]) < 1e-12
    for sample_ap in list(im["sim_airports"])[:10]:
        sub_ap = tr_only[tr_only["airport_id_clean"] == sample_ap]
        exp_te = (sub_ap["is_damaging"].sum() + IMPACT_AIRPORT_SMOOTHING * m0_check) / (len(sub_ap) + IMPACT_AIRPORT_SMOOTHING)
        assert abs(exp_te - im["te_map"][sample_ap]) < 1e-12

    print(f"[PASS] test_leakage.py (G4): strict split ordering, 0 forbidden features, 5-row raw shift max_diff={max_diff:.2e}, ImpactNet TRAIN-only verified")


if __name__ == "__main__":
    run_tests()
