"""
StrikeSense PS08 — Section 5.1-5.2 (RadarNet Panel) & Section 6.1-6.2 (ImpactNet Dataset).
Strict <= t-1 temporal discipline; zero forbidden inputs; exact split & base-rate assertions.
"""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from ai.config import (
    FORBIDDEN_INPUTS,
    IMPACT_AIRPORT_SMOOTHING,
    IMPACT_MIN_AIRPORT_TRAIN,
    IMPACT_MIN_SPECIES_TRAIN,
    IMPACT_TEST_YEARS,
    IMPACT_TRAIN_YEARS,
    IMPACT_VALID_YEARS,
    RADAR_FEATURES,
    RADAR_FORECAST_YEAR,
    RADAR_LOG1P_FEATURES,
    RADAR_TEST_YEARS,
    RADAR_TRAIN_YEARS,
    RADAR_VALID_YEARS,
)


def build_radar_panel(df: pd.DataFrame, verbose: bool = True) -> dict[str, Any]:
    """
    Section 5.1 & 5.2:
    - 248 eligible airports (known, not FN, >= 100 reports in 2000-2021)
    - Zero-filled grid 1990-2026
    - Exact 20 strictly-past (<= t-1) features with log1p on all count-valued inputs
    - Assert split sizes (5,456 / 496 / 496) and base rates (0.509 / 0.585 / 0.605 +/- 0.002)
    """
    known_non_fn = df[(~df["is_unknown_airport"]) & (~df["is_foreign"])].copy()
    elig_counts = (
        known_non_fn[known_non_fn["year"].between(RADAR_TRAIN_YEARS[0], RADAR_TRAIN_YEARS[1])]
        .groupby("airport_id_clean")
        .size()
    )
    eligible_ids = sorted(elig_counts[elig_counts >= 100].index.tolist())
    assert len(eligible_ids) == 248, f"Expected 248 eligible airports, got {len(eligible_ids)}"

    sub = known_non_fn[known_non_fn["airport_id_clean"].isin(eligible_ids)].copy()
    grid_idx = pd.MultiIndex.from_product([eligible_ids, range(1990, 2027)], names=["airport_id", "year"])

    agg = (
        sub.groupby(["airport_id_clean", "year"])
        .agg(
            n_reports=("year", "size"),
            n_damaging=("is_damaging", "sum"),
            n_serious=("is_serious", "sum"),
            n_unk_dmg=("damage_known", lambda s: int((~s).sum())),
            n_unk_sp=("is_unknown_species", "sum"),
        )
        .reindex(grid_idx, fill_value=0)
        .reset_index()
    )

    agg["y_damage"] = (agg["n_damaging"] > 0).astype(int)
    agg["_dshare_t"] = np.where(agg["n_reports"] > 0, agg["n_damaging"] / agg["n_reports"], 0.0)
    agg["_unkd_t"] = np.where(agg["n_reports"] > 0, agg["n_unk_dmg"] / agg["n_reports"], 0.0)
    agg["_unks_t"] = np.where(agg["n_reports"] > 0, agg["n_unk_sp"] / agg["n_reports"], 0.0)

    # National context from ALL rows shifted strictly to t-1
    nat = (
        df.groupby("year", as_index=False)
        .agg(nat_n=("year", "size"), nat_d=("is_damaging", "sum"))
    )
    nat["nat_dshare"] = nat["nat_d"] / nat["nat_n"]
    nat["year"] = nat["year"] + 1  # year t receives t-1 national stats
    agg = agg.merge(
        nat[["year", "nat_n", "nat_dshare"]].rename(columns={"nat_n": "nat_n_l1", "nat_dshare": "nat_d_l1"}),
        on="year",
        how="left",
    )

    # Strictly-past airport features (<= t-1)
    agg = agg.sort_values(["airport_id", "year"]).reset_index(drop=True)
    g = agg.groupby("airport_id", sort=False)

    for lag in (1, 2, 3):
        agg[f"n_l{lag}"] = g["n_reports"].shift(lag).fillna(0.0)
        agg[f"d_l{lag}"] = g["n_damaging"].shift(lag).fillna(0.0)
        agg[f"s_l{lag}"] = g["n_serious"].shift(lag).fillna(0.0)

    agg["dshare_l1"] = g["_dshare_t"].shift(1).fillna(0.0)

    n_s1 = g["n_reports"].shift(1)
    d_s1 = g["n_damaging"].shift(1)
    y_s1 = g["y_damage"].shift(1)

    agg["n_r3"] = n_s1.groupby(agg["airport_id"]).transform(lambda s: s.rolling(3, min_periods=1).mean()).fillna(0.0)
    agg["n_r5"] = n_s1.groupby(agg["airport_id"]).transform(lambda s: s.rolling(5, min_periods=1).mean()).fillna(0.0)
    agg["d_r3"] = d_s1.groupby(agg["airport_id"]).transform(lambda s: s.rolling(3, min_periods=1).mean()).fillna(0.0)
    agg["d_r5"] = d_s1.groupby(agg["airport_id"]).transform(lambda s: s.rolling(5, min_periods=1).mean()).fillna(0.0)

    agg["exp_dyr"] = y_s1.groupby(agg["airport_id"]).transform(lambda s: s.expanding(min_periods=1).mean()).fillna(0.0)
    agg["exp_n"] = n_s1.groupby(agg["airport_id"]).transform(lambda s: s.expanding(min_periods=1).mean()).fillna(0.0)

    agg["unkd_l1"] = g["_unkd_t"].shift(1).fillna(0.0)
    agg["unks_l1"] = g["_unks_t"].shift(1).fillna(0.0)

    # Restrict to 2000-2026 modelling + forecast window
    panel = agg[agg["year"].between(2000, RADAR_FORECAST_YEAR)].copy().reset_index(drop=True)

    # Keep raw pre-log copies for audit & game UI, and construct post-log1p feature matrix
    X_raw_log = panel[RADAR_FEATURES].astype(np.float64).copy()
    for col in RADAR_LOG1P_FEATURES:
        X_raw_log[col] = np.log1p(np.maximum(0.0, X_raw_log[col].values))

    # Strict forbidden-input check
    assert FORBIDDEN_INPUTS.isdisjoint(set(RADAR_FEATURES)), "Forbidden column found in RADAR_FEATURES!"
    assert not X_raw_log.isna().any().any(), "NaN found in RadarNet feature matrix!"

    # Attach airport region & TRAIN volume quartile metadata (strictly from TRAIN!)
    ap_meta = (
        known_non_fn[known_non_fn["airport_id_clean"].isin(eligible_ids)]
        .groupby("airport_id_clean", as_index=False)
        .agg(state=("state_clean", lambda s: s.value_counts().index[0]), region_type=("region_type", lambda s: s.value_counts().index[0]))
        .rename(columns={"airport_id_clean": "airport_id"})
    )
    tr_vol = (
        panel[panel["year"].between(*RADAR_TRAIN_YEARS)]
        .groupby("airport_id", as_index=False)["n_reports"]
        .sum()
        .rename(columns={"n_reports": "train_total_reports"})
    )
    tr_vol["vol_quartile"] = pd.qcut(
        tr_vol["train_total_reports"], q=4, labels=["Q1 (Lowest)", "Q2", "Q3", "Q4 (Highest)"]
    ).astype(str)
    panel = panel.merge(ap_meta, on="airport_id", how="left").merge(tr_vol, on="airport_id", how="left")

    # Split masks & assertions
    m_tr = panel["year"].between(*RADAR_TRAIN_YEARS).values
    m_va = panel["year"].between(*RADAR_VALID_YEARS).values
    m_te = panel["year"].between(*RADAR_TEST_YEARS).values
    m_fc = (panel["year"] == RADAR_FORECAST_YEAR).values

    assert int(m_tr.sum()) == 5456, f"TRAIN size mismatch: {m_tr.sum()}"
    assert int(m_va.sum()) == 496, f"VALID size mismatch: {m_va.sum()}"
    assert int(m_te.sum()) == 496, f"TEST size mismatch: {m_te.sum()}"
    assert int(m_fc.sum()) == 248, f"FORECAST size mismatch: {m_fc.sum()}"

    br_tr = float(panel.loc[m_tr, "y_damage"].mean())
    br_va = float(panel.loc[m_va, "y_damage"].mean())
    br_te = float(panel.loc[m_te, "y_damage"].mean())
    assert abs(br_tr - 0.509) <= 0.002, f"TRAIN base rate off: {br_tr:.4f}"
    assert abs(br_va - 0.585) <= 0.002, f"VALID base rate off: {br_va:.4f}"
    assert abs(br_te - 0.605) <= 0.002, f"TEST base rate off: {br_te:.4f}"

    # Strict temporal order assertion
    assert panel.loc[m_tr, "year"].max() < panel.loc[m_va, "year"].min() < panel.loc[m_te, "year"].min()

    split_code = np.full(len(panel), -1, dtype=np.int32)
    split_code[m_tr] = 0
    split_code[m_va] = 1
    split_code[m_te] = 2
    split_code[m_fc] = 3
    panel["split_code"] = split_code

    if verbose:
        print(
            f"[RadarNet Panel] 248 airports | TRAIN={int(m_tr.sum())} (br={br_tr:.4f}) | "
            f"VALID={int(m_va.sum())} (br={br_va:.4f}) | TEST={int(m_te.sum())} (br={br_te:.4f}) | "
            f"FORECAST 2026={int(m_fc.sum())} — ASSERTS PASSED"
        )

    return {
        "eligible_ids": eligible_ids,
        "panel": panel,
        "X_log": X_raw_log.values.astype(np.float64),
        "y": panel["y_damage"].values.astype(np.int32),
        "masks": {"train": m_tr, "valid": m_va, "test": m_te, "forecast": m_fc},
        "base_rates": {"train": br_tr, "valid": br_va, "test": br_te},
    }


def build_impact_dataset(df: pd.DataFrame, verbose: bool = True) -> dict[str, Any]:
    """
    Section 6.1 & 6.2:
    - Known damage (damage_level != ""), known airport, not FN, year <= 2025
    - TRAIN 2010-2021 = 73,566 | VALID 2022-2023 = 15,991 | TEST 2024-2025 = 20,667
    - Kept species_id with >= 30 TRAIN rows (expect 157) + OTHER
    - TRAIN-only smoothed airport_te = (sum_damaging + 20*m0)/(n+20) & ap_logn = log1p(n_train)/6
    """
    sub = df[
        (df["damage_known"])
        & (~df["is_unknown_airport"])
        & (~df["is_foreign"])
        & (df["year"].between(IMPACT_TRAIN_YEARS[0], IMPACT_TEST_YEARS[1]))
    ].copy().reset_index(drop=True)

    m_tr = sub["year"].between(*IMPACT_TRAIN_YEARS).values
    m_va = sub["year"].between(*IMPACT_VALID_YEARS).values
    m_te = sub["year"].between(*IMPACT_TEST_YEARS).values

    assert int(m_tr.sum()) == 73566, f"ImpactNet TRAIN mismatch: {m_tr.sum()}"
    assert int(m_va.sum()) == 15991, f"ImpactNet VALID mismatch: {m_va.sum()}"
    assert int(m_te.sum()) == 20667, f"ImpactNet TEST mismatch: {m_te.sum()}"
    assert sub.loc[m_tr, "year"].max() < sub.loc[m_va, "year"].min() < sub.loc[m_te, "year"].min()

    tr_df = sub[m_tr]
    m0 = float(tr_df["is_damaging"].mean())

    # Species kept strictly from TRAIN (>= 30 TRAIN rows)
    sp_tr_cnt = tr_df["species_id"].value_counts()
    species_kept = sorted(sp_tr_cnt[sp_tr_cnt >= IMPACT_MIN_SPECIES_TRAIN].index.tolist())
    assert len(species_kept) == 157, f"Expected 157 kept species_id, got {len(species_kept)}"
    sp_to_idx = {sid: i for i, sid in enumerate(species_kept)}
    other_idx = len(species_kept)

    # Airport target encoding strictly from TRAIN
    ap_tr = tr_df.groupby("airport_id_clean").agg(
        n_train=("is_damaging", "size"),
        dmg_train=("is_damaging", "sum"),
    )
    ap_tr["te"] = (ap_tr["dmg_train"] + IMPACT_AIRPORT_SMOOTHING * m0) / (ap_tr["n_train"] + IMPACT_AIRPORT_SMOOTHING)
    ap_tr["ap_logn"] = np.log1p(ap_tr["n_train"]) / 6.0

    te_map = ap_tr["te"].to_dict()
    logn_map = ap_tr["ap_logn"].to_dict()
    n_train_map = ap_tr["n_train"].astype(int).to_dict()

    # Build feature matrix: [one-hot(species_kept + OTHER), airport_te, ap_logn]
    n_rows = len(sub)
    n_cols = other_idx + 1 + 2
    X = np.zeros((n_rows, n_cols), dtype=np.float32)

    sp_indices = np.array([sp_to_idx.get(sid, other_idx) for sid in sub["species_id"].values], dtype=np.int32)
    X[np.arange(n_rows), sp_indices] = 1.0

    ap_ids = sub["airport_id_clean"].values
    te_vals = np.array([te_map.get(a, m0) for a in ap_ids], dtype=np.float32)
    logn_vals = np.array([logn_map.get(a, 0.0) for a in ap_ids], dtype=np.float32)
    X[:, other_idx + 1] = te_vals
    X[:, other_idx + 2] = logn_vals

    y = sub["is_damaging"].astype(np.int32).values
    airports_arr = ap_ids

    # Descriptive species rates for Section 6.6 (2010-2021 vs 2022-2025)
    recent_df = sub[sub["year"].between(2022, 2025)]
    sp_tr_stats = tr_df.groupby("species_id").agg(n_train=("is_damaging", "size"), dmg_train=("is_damaging", "sum"))
    sp_rec_stats = recent_df.groupby("species_id").agg(n_recent=("is_damaging", "size"), dmg_recent=("is_damaging", "sum"))

    # TRAIN means of airport features for Simulator "Species effect vs Airport effect" decomposition
    mean_ap_te = float(X[m_tr, other_idx + 1].mean())
    mean_ap_logn = float(X[m_tr, other_idx + 2].mean())

    # Airports eligible for Simulator dropdown (>= 50 TRAIN rows)
    sim_airports = sorted(ap_tr[ap_tr["n_train"] >= IMPACT_MIN_AIRPORT_TRAIN].index.tolist())

    br_tr = float(y[m_tr].mean())
    br_va = float(y[m_va].mean())
    br_te = float(y[m_te].mean())

    if verbose:
        print(
            f"[ImpactNet Data] {len(species_kept)} kept species + OTHER ({n_cols} inputs) | "
            f"TRAIN={int(m_tr.sum()):,} (br={br_tr:.4f}) | VALID={int(m_va.sum()):,} (br={br_va:.4f}) | "
            f"TEST={int(m_te.sum()):,} (br={br_te:.4f}) | Sim airports (>={IMPACT_MIN_AIRPORT_TRAIN} TR)={len(sim_airports)} — ASSERTS PASSED"
        )

    return {
        "df_sub": sub,
        "X": X,
        "y": y,
        "airports": airports_arr,
        "species_ids": sub["species_id"].values,
        "masks": {"train": m_tr, "valid": m_va, "test": m_te},
        "species_kept": species_kept,
        "other_index": other_idx,
        "m0": m0,
        "smoothing": IMPACT_AIRPORT_SMOOTHING,
        "mean_airport_te": mean_ap_te,
        "mean_ap_logn": mean_ap_logn,
        "te_map": te_map,
        "logn_map": logn_map,
        "n_train_map": n_train_map,
        "sim_airports": sim_airports,
        "sp_tr_stats": sp_tr_stats,
        "sp_rec_stats": sp_rec_stats,
        "base_rates": {"train": br_tr, "valid": br_va, "test": br_te},
    }


if __name__ == "__main__":
    from ai.data import load_and_verify_all

    loaded = load_and_verify_all(verbose=True)
    build_radar_panel(loaded["df"], verbose=True)
    build_impact_dataset(loaded["df"], verbose=True)
