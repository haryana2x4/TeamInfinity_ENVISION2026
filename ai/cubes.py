"""
StrikeSense PS08 — Section 8 & 9 Data Cubes, Dictionaries & National Stats.
Computes ysgd, ayd, aegd flat integer cubes + Wilson 95% CIs + drift & concentration tables.
"""
from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from ai.config import DAMAGE_CODES, DAMAGE_INDEX, ERAS, SPECIES_GROUP_ORDER


def wilson_ci(k: float | np.ndarray, n: float | np.ndarray, z: float = 1.959963984540054):
    k_a = np.asarray(k, dtype=np.float64)
    n_a = np.asarray(n, dtype=np.float64)
    with np.errstate(divide="ignore", invalid="ignore"):
        p = np.where(n_a > 0, k_a / n_a, 0.0)
        denom = 1.0 + z * z / np.where(n_a > 0, n_a, 1.0)
        center = (p + z * z / (2.0 * np.where(n_a > 0, n_a, 1.0))) / denom
        half = (z * np.sqrt((p * (1.0 - p) + z * z / (4.0 * np.where(n_a > 0, n_a, 1.0))) / np.where(n_a > 0, n_a, 1.0))) / denom
        lo = np.where(n_a > 0, np.clip(center - half, 0.0, 1.0), 0.0)
        hi = np.where(n_a > 0, np.clip(center + half, 0.0, 1.0), 0.0)
    return p, lo, hi


def build_cubes_and_stats(
    df: pd.DataFrame,
    eligible_radar_ids: list[str],
    impact_data: dict[str, Any],
) -> dict[str, Any]:
    """Builds compact dictionaries, strided cubes (ysgd, ayd, aegd), and national stats."""
    # ---- 1. Dictionaries ----
    states_list = sorted(df["state_clean"].unique().tolist())
    state_to_idx = {s: i for i, s in enumerate(states_list)}

    state_region_map = df.groupby("state_clean")["region_type"].agg(lambda s: s.value_counts().index[0]).to_dict()
    state_regions = [state_region_map[s] for s in states_list]

    groups_list = list(SPECIES_GROUP_ORDER)
    grp_to_idx = {g: i for i, g in enumerate(groups_list)}

    # Airports dictionary: ALL known non-Foreign airports sorted by total reports desc
    # (so array index "a" covers every airport in ayd, RadarNet 248, and ImpactNet sim_airports!)
    known_non_fn = df[(~df["is_unknown_airport"]) & (~df["is_foreign"])].copy()
    ap_agg = (
        known_non_fn.groupby("airport_id_clean", as_index=False)
        .agg(
            name=("airport_name", "first"),
            state=("state_clean", lambda s: s.value_counts().index[0]),
            region=("region_type", lambda s: s.value_counts().index[0]),
            n_all=("year", "size"),
            n_full=("partial_year", lambda s: int((~s).sum())),
            n_2026=("partial_year", lambda s: int(s.sum())),
            n_2026_dmg=("is_damaging", lambda s: 0),  # filled below cleanly
            n_unkd=("damage_known", lambda s: int((~s).sum())),
            n_unks=("is_unknown_species", "sum"),
            first_y=("year", "min"),
            last_y=("year", "max"),
        )
        .sort_values(["n_all", "airport_id_clean"], ascending=[False, True])
        .reset_index(drop=True)
    )
    # Exact 2026 partial damaging count per airport
    p26 = known_non_fn[known_non_fn["partial_year"]].groupby("airport_id_clean")["is_damaging"].sum().to_dict()
    ap_agg["n_2026_dmg"] = ap_agg["airport_id_clean"].map(lambda a: int(p26.get(a, 0)))

    elig_set = set(eligible_radar_ids)
    sim_set = set(impact_data["sim_airports"])
    ap_id_to_idx = {aid: i for i, aid in enumerate(ap_agg["airport_id_clean"].tolist())}

    airports_dict = []
    for i, r in ap_agg.iterrows():
        aid = r["airport_id_clean"]
        n_a = int(r["n_all"])
        airports_dict.append(
            {
                "id": aid,
                "name": str(r["name"]),
                "state": str(r["state"]),
                "s": int(state_to_idx[r["state"]]),
                "region": str(r["region"]),
                "eligible": aid in elig_set,
                "in_sim": aid in sim_set,
                "in_ayd": n_a >= 50,
                "n_all": n_a,
                "n_full": int(r["n_full"]),
                "n_2026": int(r["n_2026"]),
                "n_2026_dmg": int(r["n_2026_dmg"]),
                "unkd_share": round(float(r["n_unkd"] / n_a), 5) if n_a > 0 else 0.0,
                "unks_share": round(float(r["n_unks"] / n_a), 5) if n_a > 0 else 0.0,
                "first_y": int(r["first_y"]),
                "last_y": int(r["last_y"]),
            }
        )

    # Species dictionary (all 974 distinct species_id, sorted by total volume desc)
    sp_tr_stats = impact_data["sp_tr_stats"]
    sp_rec_stats = impact_data["sp_rec_stats"]
    kept_map = {sid: i for i, sid in enumerate(impact_data["species_kept"])}

    df_full = df[~df["partial_year"]]
    sp_all = (
        df_full.groupby("species_id", as_index=False)
        .agg(
            name=("species", lambda s: s.value_counts().index[0]),
            group=("species_group", "first"),
            n_all=("year", "size"),
            n_known=("damage_known", "sum"),
            n_dmg=("is_damaging", "sum"),
            n_ser=("is_serious", "sum"),
        )
        .sort_values(["n_all", "species_id"], ascending=[False, True])
        .reset_index(drop=True)
    )
    # Include any species appearing only in 2026 if any exist
    missing_sp = set(df["species_id"].unique()) - set(sp_all["species_id"].unique())
    if missing_sp:
        extra_sp = (
            df[df["species_id"].isin(missing_sp)]
            .groupby("species_id", as_index=False)
            .agg(name=("species", "first"), group=("species_group", "first"))
        )
        extra_sp["n_all"] = 0
        extra_sp["n_known"] = 0
        extra_sp["n_dmg"] = 0
        extra_sp["n_ser"] = 0
        sp_all = pd.concat([sp_all, extra_sp], ignore_index=True)

    sp_id_to_idx = {sid: i for i, sid in enumerate(sp_all["species_id"].tolist())}
    species_dict = []
    for _, r in sp_all.iterrows():
        sid = str(r["species_id"])
        n_tr = int(sp_tr_stats.loc[sid, "n_train"]) if sid in sp_tr_stats.index else 0
        dmg_tr = int(sp_tr_stats.loc[sid, "dmg_train"]) if sid in sp_tr_stats.index else 0
        n_rec = int(sp_rec_stats.loc[sid, "n_recent"]) if sid in sp_rec_stats.index else 0
        dmg_rec = int(sp_rec_stats.loc[sid, "dmg_recent"]) if sid in sp_rec_stats.index else 0
        n_kn = int(r["n_known"])
        n_sr = int(r["n_ser"])
        p_s, lo_s, hi_s = wilson_ci(n_sr, n_kn)
        species_dict.append(
            {
                "id": sid,
                "name": str(r["name"]),
                "g": int(grp_to_idx[r["group"]]),
                "n_train": n_tr,
                "obs_train": round(float(dmg_tr / n_tr), 6) if n_tr > 0 else None,
                "n_recent": n_rec,
                "obs_recent": round(float(dmg_rec / n_rec), 6) if n_rec > 0 else None,
                "n_all": int(r["n_all"]),
                "n_known": n_kn,
                "n_dmg": int(r["n_dmg"]),
                "n_ser": n_sr,
                "ser_rate": round(float(p_s), 6) if n_kn >= 20 else None,
                "ser_lo": round(float(lo_s), 6) if n_kn >= 20 else None,
                "ser_hi": round(float(hi_s), 6) if n_kn >= 20 else None,
                "kept": sid in kept_map,
                "kept_idx": int(kept_map[sid]) if sid in kept_map else int(impact_data["other_index"]),
            }
        )

    # ---- 2. Cubes ----
    # (a) ysgd: ALL 354,556 rows -> year x state x group x damage -> n, fatal_reports
    work_c = pd.DataFrame(
        {
            "y": df["year"].values.astype(np.int32),
            "s": df["state_clean"].map(state_to_idx).values.astype(np.int32),
            "g": df["species_group"].map(grp_to_idx).values.astype(np.int32),
            "d": df["damage_code"].map(DAMAGE_INDEX).values.astype(np.int32),
            "f": df["has_fatality"].astype(np.int32).values,
        }
    )
    ysgd_df = (
        work_c.groupby(["y", "s", "g", "d"], as_index=False)
        .agg(n=("y", "size"), f=("f", "sum"))
        .sort_values(["y", "s", "g", "d"])
    )
    ysgd_flat = ysgd_df[["y", "s", "g", "d", "n", "f"]].astype(int).values.ravel().tolist()

    # (b) ayd: known non-FN airports with >= 50 total reports -> a x y x d -> n, f
    ayd_ids = set(ap_agg.loc[ap_agg["n_all"] >= 50, "airport_id_clean"].tolist())
    kn_ayd = known_non_fn[known_non_fn["airport_id_clean"].isin(ayd_ids)].copy()
    kn_ayd["a"] = kn_ayd["airport_id_clean"].map(ap_id_to_idx).astype(np.int32)
    kn_ayd["d"] = kn_ayd["damage_code"].map(DAMAGE_INDEX).astype(np.int32)
    kn_ayd["f"] = kn_ayd["has_fatality"].astype(np.int32)
    ayd_df = (
        kn_ayd.groupby(["a", "year", "d"], as_index=False)
        .agg(n=("year", "size"), f=("f", "sum"))
        .rename(columns={"year": "y"})
        .sort_values(["a", "y", "d"])
    )
    ayd_flat = ayd_df[["a", "y", "d", "n", "f"]].astype(int).values.ravel().tolist()

    # (c) aegd: same >=50 non-FN airports -> a x era (0=1990-2009, 1=2010-2025, 2=2026) x g x d -> n
    kn_ayd["e"] = np.where(kn_ayd["year"] <= 2009, 0, np.where(kn_ayd["year"] <= 2025, 1, 2)).astype(np.int32)
    kn_ayd["g"] = kn_ayd["species_group"].map(grp_to_idx).astype(np.int32)
    aegd_df = (
        kn_ayd.groupby(["a", "e", "g", "d"], as_index=False)
        .size()
        .rename(columns={"size": "n"})
        .sort_values(["a", "e", "g", "d"])
    )
    aegd_flat = aegd_df[["a", "e", "g", "d", "n"]].astype(int).values.ravel().tolist()

    # Per-airport observed species frequencies (for Simulator's 8 nearest-frequency species comparison)
    # Store for all ImpactNet sim_airports using 1990-2025 complete years
    sim_kn = known_non_fn[(known_non_fn["airport_id_clean"].isin(sim_set)) & (~known_non_fn["partial_year"])].copy()
    sim_kn["a"] = sim_kn["airport_id_clean"].map(ap_id_to_idx).astype(int)
    sim_kn["sp"] = sim_kn["species_id"].map(sp_id_to_idx).astype(int)
    ap_sp_grp = (
        sim_kn.groupby(["a", "sp"], as_index=False)
        .agg(n=("year", "size"), n_kn=("damage_known", "sum"), n_dmg=("is_damaging", "sum"))
        .sort_values(["a", "n"], ascending=[True, False])
    )
    airport_species: dict[str, list[list[int]]] = {}
    for a_idx, sub_g in ap_sp_grp.groupby("a"):
        # Keep top 45 observed species per airport (covers >95% frequency spectrum, compact)
        top_g = sub_g.head(45)
        airport_species[str(int(a_idx))] = top_g[["sp", "n", "n_dmg", "n_kn"]].astype(int).values.tolist()

    # ---- 3. National Stats (Drift, Concentration, Fatalities, Species-Group Hazard) ----
    yr_st = (
        df.groupby("year", as_index=False)
        .agg(
            reports=("year", "size"),
            known=("damage_known", "sum"),
            damaging=("is_damaging", "sum"),
            serious=("is_serious", "sum"),
            unk_dmg=("damage_known", lambda s: int((~s).sum())),
            zzzz=("airport_id_clean", lambda s: int((s == "ZZZZ").sum())),
            unk_sp=("is_unknown_species", "sum"),
            fatal_reports=("has_fatality", "sum"),
            fatalities=("fatalities_num", "sum"),
            distinct_airports=("airport_id_clean", lambda s: int(s[~s.isin(["ZZZZ", ""])].nunique())),
        )
        .sort_values("year")
    )
    drift_series = []
    for _, r in yr_st.iterrows():
        rep = int(r["reports"])
        kn = int(r["known"])
        drift_series.append(
            {
                "year": int(r["year"]),
                "reports": rep,
                "known": kn,
                "damaging": int(r["damaging"]),
                "serious": int(r["serious"]),
                "damaging_share_known": round(float(r["damaging"] / kn), 6) if kn > 0 else 0.0,
                "damaging_share_all": round(float(r["damaging"] / rep), 6) if rep > 0 else 0.0,
                "unk_dmg_share": round(float(r["unk_dmg"] / rep), 6) if rep > 0 else 0.0,
                "zzzz_share": round(float(r["zzzz"] / rep), 6) if rep > 0 else 0.0,
                "unk_sp_share": round(float(r["unk_sp"] / rep), 6) if rep > 0 else 0.0,
                "distinct_airports": int(r["distinct_airports"]),
                "fatal_reports": int(r["fatal_reports"]),
                "fatalities": int(r["fatalities"]),
            }
        )

    # Airport concentration (known non-Foreign, 1990-2025)
    ap_c = (
        known_non_fn[~known_non_fn["partial_year"]]
        .groupby("airport_id_clean", as_index=False)
        .size()
        .rename(columns={"size": "n"})
        .sort_values("n", ascending=False)
        .reset_index(drop=True)
    )
    tot_c = int(ap_c["n"].sum())
    n_ap_c = len(ap_c)
    concentration = []
    for pct in (1, 5, 10):
        k_ap = max(1, int(np.ceil(n_ap_c * pct / 100.0)))
        share = float(ap_c.head(k_ap)["n"].sum() / tot_c)
        concentration.append({"pct": pct, "n_airports": k_ap, "share": round(share, 6), "total_airports": n_ap_c})

    # Fatalities summary (descriptive only)
    fat_df = df[df["has_fatality"]]
    fat_by_grp = (
        fat_df.groupby("species_group", as_index=False)
        .agg(reports=("year", "size"), fatalities=("fatalities_num", "sum"))
        .sort_values("fatalities", ascending=False)
    )
    fatalities_summary = {
        "total_reports": int(len(fat_df)),
        "total_fatalities": int(fat_df["fatalities_num"].sum()),
        "max_single_incident": int(fat_df["fatalities_num"].max()),
        "by_group": [
            {"group": str(r["species_group"]), "reports": int(r["reports"]), "fatalities": int(r["fatalities"])}
            for _, r in fat_by_grp.iterrows()
        ],
    }

    # Species-group hazard table (all complete years 1990-2025, with descriptive serious-damage Wilson CI)
    grp_st = (
        df_full.groupby("species_group", as_index=False)
        .agg(
            n_all=("year", "size"),
            n_known=("damage_known", "sum"),
            n_dmg=("is_damaging", "sum"),
            n_ser=("is_serious", "sum"),
        )
    )
    species_group_hazard = []
    for _, r in grp_st.sort_values("n_dmg", ascending=False).iterrows():
        n_kn = int(r["n_known"])
        p_d, lo_d, hi_d = wilson_ci(int(r["n_dmg"]), n_kn)
        p_s, lo_s, hi_s = wilson_ci(int(r["n_ser"]), n_kn)
        species_group_hazard.append(
            {
                "group": str(r["species_group"]),
                "g": int(grp_to_idx[r["species_group"]]),
                "n_all": int(r["n_all"]),
                "n_known": n_kn,
                "n_dmg": int(r["n_dmg"]),
                "n_ser": int(r["n_ser"]),
                "dmg_share_known": round(float(p_d), 6),
                "dmg_lo": round(float(lo_d), 6),
                "dmg_hi": round(float(hi_d), 6),
                "ser_share_known": round(float(p_s), 6) if n_kn >= 20 else None,
                "ser_lo": round(float(lo_s), 6) if n_kn >= 20 else None,
                "ser_hi": round(float(hi_s), 6) if n_kn >= 20 else None,
            }
        )

    return {
        "dict": {
            "states": states_list,
            "state_regions": state_regions,
            "groups": groups_list,
            "damage": list(DAMAGE_CODES),
            "eras": list(ERAS),
            "airports": airports_dict,
            "species": species_dict,
        },
        "ap_id_to_idx": ap_id_to_idx,
        "sp_id_to_idx": sp_id_to_idx,
        "cubes": {
            "ysgd": {"cols": ["y", "s", "g", "d", "n", "f"], "data": ysgd_flat},
            "ayd": {"cols": ["a", "y", "d", "n", "f"], "data": ayd_flat},
            "aegd": {"cols": ["a", "e", "g", "d", "n"], "data": aegd_flat},
        },
        "airport_species": airport_species,
        "stats": {
            "drift": drift_series,
            "concentration": concentration,
            "fatalities": fatalities_summary,
            "species_group_hazard": species_group_hazard,
        },
    }
