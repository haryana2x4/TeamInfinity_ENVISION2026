"""
StrikeSense PS08 — Section 4 Data Verification, Reconciliation & Deterministic Cleaning.
Strictly reads ONLY the 4 SHA-256 locked files in ./data/ (ALLOW_ENRICHMENT = False).
"""
from __future__ import annotations

import hashlib
import re
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from ai.config import (
    ALLOW_ENRICHMENT,
    COMPILED_SPECIES_RULES,
    DAMAGE_CODES,
    DAMAGING_SET,
    DATA_DIR,
    EXPECTED_FILES,
    SERIOUS_SET,
    US_STATES_DC,
    US_TERRITORIES,
)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_hashes(data_dir: Path = DATA_DIR) -> list[dict[str, Any]]:
    """Section 4.1: Verify exact SHA-256 of all 4 core files before reading."""
    assert ALLOW_ENRICHMENT is False, "Rule R3 violation: ALLOW_ENRICHMENT must be False."
    file_records: list[dict[str, Any]] = []
    for key, spec in EXPECTED_FILES.items():
        p = data_dir / spec["filename"]
        if not p.is_file():
            raise FileNotFoundError(f"RULE R7 STOP: Missing required data file: {p}")
        obs_sha = sha256_file(p)
        if obs_sha != spec["sha256"]:
            raise ValueError(
                f"RULE R7 STOP: SHA-256 mismatch for {p.name}: "
                f"expected {spec['sha256']}, got {obs_sha}"
            )
        file_records.append(
            {
                "key": key,
                "name": p.name,
                "role": spec["role"],
                "bytes": int(p.stat().st_size),
                "sha256": obs_sha,
            }
        )
    return file_records


def classify_species(name: str) -> str:
    s = str(name).strip()
    for grp, rxs in COMPILED_SPECIES_RULES:
        for rx in rxs:
            if rx.search(s):
                return grp
    return "Other"


def map_region_type(st: str) -> str:
    s = str(st).strip().upper()
    if s in US_STATES_DC:
        return "US"
    if s in US_TERRITORIES:
        return "US territory"
    if s == "FN":
        return "Foreign"
    if s == "" or s == "UNKNOWN":
        return "Unknown"
    return "Other"


def _clean_display_name(s: str) -> str:
    t = str(s).replace("\u00a0", " ").replace("\u2019", "'").replace("\u2018", "'")
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"\bMUNCIPAL\b", "MUNICIPAL", t, flags=re.IGNORECASE)
    return t


def load_and_verify_all(data_dir: Path = DATA_DIR, verbose: bool = True) -> dict[str, Any]:
    """
    Runs Section 4.1 (SHA-256), 4.2 (Fingerprints), 4.3 (AGG1/2/3 Reconciliation),
    and 4.4 (Deterministic Cleaning). Returns cleaned DataFrame + verified metadata.
    """
    file_records = verify_hashes(data_dir)

    rows_path = data_dir / EXPECTED_FILES["ROWS"]["filename"]
    agg1_path = data_dir / EXPECTED_FILES["AGG1"]["filename"]
    agg2_path = data_dir / EXPECTED_FILES["AGG2"]["filename"]
    agg3_path = data_dir / EXPECTED_FILES["AGG3"]["filename"]

    df_raw = pd.read_csv(rows_path, dtype=str, keep_default_na=False)
    agg1 = pd.read_csv(agg1_path, dtype=str, keep_default_na=False)
    agg2 = pd.read_csv(agg2_path, dtype=str, keep_default_na=False)
    agg3 = pd.read_csv(agg3_path, dtype=str, keep_default_na=False)

    # ---- Section 4.2 exact fingerprints ----
    expected_cols = [
        "incident_year", "airport_id", "airport", "state",
        "damage_level", "fatalities", "species_id", "species",
    ]
    assert list(df_raw.columns) == expected_cols, f"Columns mismatch: {list(df_raw.columns)}"
    assert len(df_raw) == 354556, f"Row count mismatch: {len(df_raw)}"

    yr_int = df_raw["incident_year"].astype(int)
    assert int(yr_int.min()) == 1990 and int(yr_int.max()) == 2026
    assert int((yr_int <= 2025).sum()) == 343557
    assert int((yr_int == 2026).sum()) == 10999
    assert int((df_raw["airport_id"] == "ZZZZ").sum()) == 48013
    assert int((df_raw["airport_id"] == "").sum()) == 1

    dmg_vc = df_raw["damage_level"].value_counts().to_dict()
    for code, exp_cnt in [("N", 207257), ("", 125089), ("M?", 8911), ("M", 8795), ("S", 4413), ("D", 91)]:
        assert int(dmg_vc.get(code, 0)) == exp_cnt, f"Damage {code!r}: {dmg_vc.get(code)}"

    fat_nonblank = int((df_raw["fatalities"] != "").sum())
    fat_sum = int(pd.to_numeric(df_raw["fatalities"], errors="coerce").fillna(0).sum())
    assert fat_nonblank == 25 and fat_sum == 52

    exact_dups = int(df_raw.duplicated().sum())
    assert exact_dups == 204534, f"Exact duplicates mismatch: {exact_dups}"

    unk_species_n = int(df_raw["species"].str.startswith("Unknown").sum())
    assert unk_species_n == 140471, f"Unknown species mismatch: {unk_species_n}"

    # ---- Section 4.3 aggregate reconciliation on RAW ids ----
    tmp = pd.DataFrame(
        {
            "year": yr_int.astype("int64"),
            "airport_id": df_raw["airport_id"],
            "is_damaging": df_raw["damage_level"].isin(DAMAGING_SET).astype("int64"),
            "fatalities": pd.to_numeric(df_raw["fatalities"], errors="coerce").fillna(0).astype("int64"),
            "species": df_raw["species"],
        }
    )

    # AGG1: 37 years
    recomp_yr = (
        tmp.groupby("year", as_index=False)
        .agg(total=("year", "size"), damaging=("is_damaging", "sum"))
        .sort_values("year")
        .reset_index(drop=True)
    )
    agg1_chk = agg1.copy()
    for col in ["year", "total", "damaging"]:
        agg1_chk[col] = agg1_chk[col].astype("int64")
        recomp_yr[col] = recomp_yr[col].astype("int64")
    agg1_chk = agg1_chk.sort_values("year").reset_index(drop=True)
    assert len(agg1_chk) == 37
    assert recomp_yr[["year", "total", "damaging"]].equals(agg1_chk[["year", "total", "damaging"]])

    # AGG2: 456 airports (= ids with >= 50 reports minus "ZZZZ" and "KDEN*")
    recomp_ap = (
        tmp[~tmp["airport_id"].isin(["ZZZZ", "KDEN*"])]
        .groupby("airport_id", as_index=False)
        .agg(
            total=("year", "size"),
            damaging=("is_damaging", "sum"),
            fatalities=("fatalities", "sum"),
            first_year=("year", "min"),
            last_year=("year", "max"),
        )
    )
    recomp_ap50 = recomp_ap[recomp_ap["total"] >= 50].sort_values("airport_id").reset_index(drop=True)
    agg2_chk = agg2.copy()
    for col in ["total", "damaging", "fatalities", "first_year", "last_year"]:
        agg2_chk[col] = agg2_chk[col].astype("int64")
        recomp_ap50[col] = recomp_ap50[col].astype("int64")
    agg2_chk = agg2_chk.sort_values("airport_id").reset_index(drop=True)
    assert len(agg2_chk) == 456 and len(recomp_ap50) == 456
    assert recomp_ap50[["airport_id", "total", "damaging", "fatalities", "first_year", "last_year"]].equals(
        agg2_chk[["airport_id", "total", "damaging", "fatalities", "first_year", "last_year"]]
    )

    # AGG3: 12 top species
    recomp_sp = tmp.groupby("species", as_index=False).size().rename(columns={"size": "strikes"})
    agg3_chk = agg3.copy()
    agg3_chk["strikes"] = agg3_chk["strikes"].astype("int64")
    m_sp = agg3_chk.merge(recomp_sp, on="species", suffixes=("_file", "_recomp"), how="left")
    assert len(agg3_chk) == 12
    assert (m_sp["strikes_file"] == m_sp["strikes_recomp"]).all()

    # ---- Section 4.4 Deterministic Cleaning ----
    df = df_raw.copy()
    df["year"] = yr_int.astype(int)
    df["partial_year"] = df["year"] == 2026

    # Preserve '*' (KDEN* != KDEN)
    df["airport_id_clean"] = df["airport_id"].str.strip().str.upper()
    assert int((df["airport_id_clean"] == "KDEN*").sum()) == 92

    df["is_unknown_airport"] = df["airport_id_clean"].isin(["ZZZZ", ""])
    df["state_raw"] = df["state"].str.strip().str.upper()
    df["state_clean"] = np.where(df["state_raw"] == "", "Unknown", df["state_raw"])
    df["region_type"] = df["state_clean"].map(map_region_type)
    df["is_foreign"] = df["state_raw"] == "FN"

    # Modal airport display name per airport_id_clean
    modal_names = {
        aid: _clean_display_name(nm)
        for aid, nm in df.groupby("airport_id_clean")["airport"].agg(lambda s: s.value_counts().index[0]).items()
    }
    df["airport_name"] = df["airport_id_clean"].map(modal_names)

    # Blank damage -> "U" (UNKNOWN), never "N"
    df["damage_code"] = df["damage_level"].replace("", "U")
    assert set(df["damage_code"].unique()) == set(DAMAGE_CODES)
    df["damage_known"] = df["damage_code"] != "U"
    df["is_damaging"] = df["damage_code"].isin(DAMAGING_SET)
    df["is_serious"] = df["damage_code"].isin(SERIOUS_SET)

    # Fatalities: descriptive outcome only, NEVER a model input
    df["has_fatality"] = df["fatalities"] != ""
    df["fatalities_num"] = pd.to_numeric(df["fatalities"], errors="coerce").fillna(0).astype(int)

    # Species group taxonomy
    sp_unique = df["species"].unique()
    sp_map = {sp: classify_species(sp) for sp in sp_unique}
    df["species_group"] = df["species"].map(sp_map)
    df["is_unknown_species"] = df["species"].str.startswith("Unknown")

    mapped_rows = int((df["species_group"] != "Other").sum())
    mapped_share = mapped_rows / len(df)
    assert mapped_share >= 0.95, f"Species mapping coverage below 95%: {mapped_share:.4%}"

    other_top20 = (
        df[df["species_group"] == "Other"]["species"]
        .value_counts()
        .head(20)
        .reset_index()
    )
    other_top20.columns = ["species", "rows"]

    # Addendum A3: Exact airport-count reconciliation
    known_non_fn = df[(~df["is_unknown_airport"]) & (~df["is_foreign"])]
    ap_totals = known_non_fn.groupby("airport_id_clean").size()
    n_all_known_non_fn = int(len(ap_totals))
    n_ayd_ge50_non_fn = int((ap_totals >= 50).sum())

    ap_2000_2021 = known_non_fn[known_non_fn["year"].between(2000, 2021)].groupby("airport_id_clean").size()
    n_radar_eligible = int((ap_2000_2021 >= 100).sum())
    assert n_radar_eligible == 248, f"Expected 248 RadarNet eligible airports, got {n_radar_eligible}"

    # Count Foreign >= 50 to explain AGG2 (456) vs ayd (~425) cleanly
    known_all_ap = df[~df["is_unknown_airport"]].groupby(["airport_id_clean", "is_foreign"]).size().reset_index(name="n")
    ap_fn_ge50 = int(((known_all_ap["is_foreign"]) & (known_all_ap["n"] >= 50)).sum())
    # Note: KDEN* (92 rows, non-FN) IS included in ayd (because KDEN* is preserved per Rule 4.4) and omitted from AGG2!
    airport_counts = {
        "all_known_non_fn": n_all_known_non_fn,
        "agg2_file": int(len(agg2_chk)),
        "agg2_foreign_ge50": ap_fn_ge50,
        "kden_star_rows": int((df["airport_id_clean"] == "KDEN*").sum()),
        "ayd_cube_ge50_non_fn": n_ayd_ge50_non_fn,
        "radar_eligible_2000_2021_ge100": n_radar_eligible,
        "explanation": (
            f"AGG2 has {len(agg2_chk)} airports (>=50 total reports, excluding ZZZZ and closed KDEN*, "
            f"including {ap_fn_ge50} Foreign 'FN' airports). The Dashboard ayd cube has {n_ayd_ge50_non_fn} airports "
            f"(>=50 reports, excluding ZZZZ and Foreign 'FN', keeping closed KDEN* distinct). "
            f"RadarNet models {n_radar_eligible} eligible airports (known, non-Foreign, >=100 reports in TRAIN 2000-2021)."
        ),
    }

    # Serious-damage drift check (Section 1 & Section 6.7)
    kn_non_fn = df[(df["damage_known"]) & (~df["is_unknown_airport"]) & (~df["is_foreign"]) & (~df["partial_year"])]
    tr_kn = kn_non_fn[kn_non_fn["year"].between(2010, 2021)]
    te_kn = kn_non_fn[kn_non_fn["year"].between(2024, 2025)]
    serious_drift = {
        "train_2010_2021_serious_of_damaging": float(tr_kn.loc[tr_kn["is_damaging"], "is_serious"].mean()),
        "test_2024_2025_serious_of_damaging": float(te_kn.loc[te_kn["is_damaging"], "is_serious"].mean()),
        "train_2010_2021_serious_of_known": float(tr_kn["is_serious"].mean()),
        "test_2024_2025_serious_of_known": float(te_kn["is_serious"].mean()),
        "train_2010_2021_damaging_n": int(tr_kn["is_damaging"].sum()),
        "test_2024_2025_damaging_n": int(te_kn["is_damaging"].sum()),
    }

    if verbose:
        print("=" * 72)
        print("SECTION 4 DATA VERIFICATION & RECONCILIATION — ALL ASSERTS PASSED")
        print("=" * 72)
        for rec in file_records:
            print(f"  [SHA-256 PASS] {rec['key']:4s} {rec['name']} ({rec['bytes']:,} B)")
        print(f"  ROWS: {len(df):,} (1990-2025: {int((~df['partial_year']).sum()):,}, 2026 partial: {int(df['partial_year'].sum()):,})")
        print(f"  AGG1: 37/37 yrs | AGG2: 456/456 airports | AGG3: 12/12 species")
        print(f"  Species taxonomy coverage (non-Other): {mapped_rows:,}/{len(df):,} ({mapped_share:.3%})")
        print(f"  Top residual 'Other' species ({len(other_top20)}):")
        for _, r in other_top20.iterrows():
            print(f"    - {r['species']}: {int(r['rows'])}")
        print(f"  Airport counts (Addendum A3): {airport_counts['explanation']}")
        print(
            f"  Serious-of-damaging drift: TRAIN 2010-2021 = {serious_drift['train_2010_2021_serious_of_damaging']:.2%} "
            f"-> TEST 2024-2025 = {serious_drift['test_2024_2025_serious_of_damaging']:.2%}"
        )

    return {
        "df": df,
        "files": file_records,
        "airport_counts": airport_counts,
        "serious_drift": serious_drift,
        "other_top20": other_top20.to_dict("records"),
        "species_coverage": float(mapped_share),
        "exact_duplicates": exact_dups,
    }


if __name__ == "__main__":
    load_and_verify_all(verbose=True)
