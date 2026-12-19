# StrikeSense PS08 — Judge Q&A (All Numbers Computed From Verified Bundle)
**Team Infinity · ENVISION 2k26**

### Q1. Why two small neural networks instead of a giant gradient-boosted ensemble?
On these exact four files (`ALLOW_ENRICHMENT = False`), a compact 5-seed `MLPClassifier` (`hidden=(64, 32)`, `alpha=0.001`) trained on 20 strictly-past features reaches **TEST PR-AUC `0.8770 [0.8352, 0.9082]`**, matching the offline multi-model notebook ensemble (`0.8769`) while beating the B0 airport-prior baseline (`0.8589`) by **`+0.0181 [+0.0042, +0.0350]`** (95% airport-clustered CI strictly > 0) and improving Brier from `0.1908` to `0.1726`. Small MLPs also serialize cleanly into JSON weights, execute in **`0.14 ms`** inside any offline browser with `1.12e-6` JS-vs-Python parity, enable live family occlusion (**S4 Devil's Advocate**), and allow live 1-second browser training (**Training Lab**).

### Q2. Where did the data come from, and how can we prove nothing was fabricated or enriched?
Every calculation uses strictly the four starter files in `./data/` (`354,556` strike rows from `1990–2026` plus `AGG1`, `AGG2`, `AGG3` for independent reconciliation). `ai/config.py` locks `ALLOW_ENRICHMENT = False` and `ai/data.py` asserts exact SHA-256 hashes before reading a single byte:
- `wildlife_strike_rows_1990_2026_csv.gz` (`1,466,579 B`): `dc01026bf2f1f8931b707c5437eb7dcad64fcd4ec79e069049f6ed122ab4b9e5`
- `wildlife_strikes_by_airport.csv` (`23,851 B`): `8646ff4272a98148db0d642fdae116d4b661593940a05fabf497909fd868ac44`
- `wildlife_strikes_by_year.csv` (`554 B`): `4b489030f59829156bd0b4b4a19503762375b194aca9b481f7e466eb47833842`
- `wildlife_top_species.csv` (`264 B`): `92684a45bd87b6d7fbb6b533832d3e14c87540678bd980989b05c7ce45940cff`

In addition, **S1 Evidence Receipts** map every visible number in the app (`580` tested DOM elements, `0` invalid) back to its exact bundle field, Python module, denominator, and formula, and **S5 Break-It Mode** proves our test suite catches **`6 of 6`** deliberate corruptions.

### Q3. How did you prevent temporal and target leakage?
1. **Strict chronological splits:** RadarNet `TRAIN 2000–2021 (5,456) < VALID 2022–2023 (496) < TEST 2024–2025 (496)`; ImpactNet `TRAIN 2010–2021 (73,566) < VALID 2022–2023 (15,991) < TEST 2024–2025 (20,667)`. Partial year `2026` (`10,999` rows) is never a label or split member.
2. **Strict $\le t-1$ feature lags:** Every RadarNet feature for year $t$ uses only records from years $\le t-1$. Calendar `year`, same-year counts, and `fatalities` are explicitly forbidden (`FORBIDDEN_INPUTS`).
3. **Fit-once preprocessing:** `StandardScaler`, `species_kept` (`157` species $\ge 30$ TRAIN rows), and smoothed `airport_te` (`m=20`) fit strictly on TRAIN; Platt calibration, risk bands, and conformal `q` fit strictly on VALID; TEST is touched once for reporting.
4. **Automated Gate G4 (`tests/test_leakage.py`):** Independently recomputes all 20 features from raw rows filtered to `year <= t-1` on 5 random airport-years — observed `max_abs_diff = 0.00e+00`.

### Q4. What do the Risk Bands, Confidence Chip, and AI Agreement mean?
- **Risk Bands (`LOW < 0.33`, `MODERATE 0.33–0.67`, `HIGH >= 0.67`):** Verified monotone on VALID and on held-out TEST (`2024–2025`), where observed damaging-year rates rise cleanly across LOW, MODERATE, and HIGH (displayed on Radar & About with Wilson 95% CIs).
- **Split-Conformal Confidence Chip (`alpha = 0.10`, VALID `q = 0.6392`):** A mathematical prediction set guarantee on exchangeable data. `"Confident"` means only one outcome (`{Yes}` or `{No}`) passes threshold `q`; `"Toss-up"` means both `{No, Yes}` remain plausible. On TEST, empirical coverage is **`90.7%`** (target `90.0%`) with **`58.9%`** confident single-answer calls.
- **5-Network AI Agreement:** Shows `min` to `max` Platt-calibrated probability across the 5 random-seed MLPs; its spread averages `0.069` on TEST and correlates **`+0.518`** with absolute prediction error.

### Q5. Why is there no predictive model for serious damage (`S` or `D`)?
Among known-damage damaging strikes at known non-Foreign airports, the serious (`S` or `D`) share collapsed from **`16.76%`** (`TRAIN 2010–2021`) to **`3.89%`** (`TEST 2024–2025`) — a >4x temporal coding shift that makes any historical serious-damage classifier systematically overconfident in recent years. StrikeSense honestly reports this drift and displays serious-damage rates strictly descriptively with Wilson 95% CIs (hiding `n < 20`).

### Q6. How do voluntary reporting and coding drift limit the system?
- Annual reports rose **`11.5x`** (`2,120` in 1990 → `24,458` in 2025) while recorded damaging share of known-damage rows dropped from **`21.8%`** to **`5.6%`** (`35.3%` blank damage `U`, `39.6%` unknown bird species, `13.4%` unknown airport/state).
- Consequently, every estimate reflects **the probability that a damaging strike is REPORTED**, never true unrecorded strike incidence or accident risk. All screens carry the mandatory Rule R5 honesty statement.

### Q7. Why do the airport counts differ (`456` vs `425` vs `248` vs `223`)?
- **`456`** in `AGG2`: airports with $\ge 50$ total reports excluding `ZZZZ` and closed `KDEN*` (92 rows), **including `32` Foreign (`FN`) airports**.
- **`425`** in Dashboard `ayd` cube: non-Foreign known airports with $\ge 50$ total reports, preserving closed `KDEN*` distinct from `KDEN`.
- **`248`** in RadarNet: non-Foreign known airports with $\ge 100$ reports in `TRAIN 2000–2021`.
- **`223`** in ImpactNet Simulator: non-Foreign known airports with $\ge 50$ known-damage rows in `TRAIN 2010–2021`.

### Q8. What would we add next with richer official data?
Strictly derived from our documented limitations: (1) official monthly incident dates for seasonal migration forecasting, (2) annual/monthly aircraft movement denominators (traffic exposure), (3) phase-of-flight, altitude, and time-of-day fields, and (4) airport-level weather observations.
