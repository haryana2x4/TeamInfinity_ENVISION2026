# StrikeSense PS08 — Feature Catalog (Rule R3: Given Data Only)

*Verified strictly against the 4 SHA-256 locked starter files in `./data/`. `ALLOW_ENRICHMENT = False`. Zero external datasets.*

---

## 1. Raw Columns Inventory (4 Starter Files)

### File 1 — `data/wildlife_strike_rows_1990_2026_csv.gz` (`354,556` rows × `8` columns, `1,466,579` bytes) — **PRIMARY MODELLING SOURCE**

| Raw Column | Non-Empty | Unique | Observed Domain / Examples | Permitted Role & Derivation Rules |
|---|---:|---:|---|---|
| `incident_year` | 100.0% | 37 | `1990..2026` (`2026` partial: 10,999 rows) | **Temporal index & split key only.** NEVER an input feature (`FORBIDDEN_INPUTS`). Used strictly to shift lag/rolling/expanding features to `<= year - 1`. |
| `airport_id` | 99.9997% | 2,797 | `KDEN`, `KDFW`, `ZZZZ` (48,013), `KDEN*` (92) | **Entity key.** Excludes `ZZZZ`/blank from airport models & airport views; preserves `KDEN*` distinct from `KDEN`. |
| `airport` | 100.0% | 2,797 | `DENVER INTL AIRPORT`, etc. | **Display name only** (most frequent name per `airport_id`). Not used as numeric model input. |
| `state` | 86.4% | 68 | US states + DC, territories (`PR`, `VI`, `GU`), Foreign (`FN`), blank | Excludes `FN` from models & airport lists. Used to derive **strictly prior-year leave-one-airport-out state context** (`<= year - 1`). |
| `damage_level` | 64.7% | 6 | `N`, `M`, `M?`, `S`, `D`, blank `""` (`U`) | **Target & strictly-past (`<= t-1`) feature source.** Blank mapped to `U` (never `N`). Damaging = `{M, M?, S, D}`; Serious = `{S, D}`. |
| `fatalities` | 0.007% | 7 | `1..8` (25 rows, sum=52) | **DESCRIPTIVE OUTCOME ONLY (`FORBIDDEN_INPUTS`).** Never used as a feature in any model. |
| `species_id` | 100.0% | 974 | `O2111`, `UNKBL`, `UNKBM`, `K1002`, etc. | Used for ImpactNet one-hot (157 species with `>= 30` TRAIN rows + `OTHER`). |
| `species` | 100.0% | 974 | `Mourning dove`, `Canada goose`, `Unknown bird - large`, etc. | Mapped deterministically to 15 `species_group` classes (99.995% non-Other coverage) to derive **strictly prior-year species composition & high-hazard-group volume** (`<= t-1`). |

### Files 2–4 — Reconciliation Aggregates Only (NEVER Model Input)
- `wildlife_strikes_by_year.csv` (`37 × 3`: `year, total, damaging`) — G1 reconciliation only.
- `wildlife_strikes_by_airport.csv` (`456 × 8`: `airport_id, name, state, total, damaging, fatalities, first_year, last_year`) — G1 reconciliation only.
- `wildlife_top_species.csv` (`12 × 2`: `species, strikes`) — G1 reconciliation only.

### What CANNOT Be Derived From These Files (Honest Limits)
- **No month, day, season, or time of day** (only calendar year exists).
- **No aircraft movements / traffic exposure denominator** (cannot compute strikes per 10,000 operations).
- **No flight phase, altitude, speed, aircraft type, or engine count**.
- **No weather, habitat, runway geometry, or migration flyway data**.
- **No repair cost, monetary loss, or aircraft downtime** (Addendum A2).

---

## 2. Engineered Feature Catalog — RadarNet & CountNet (`<= year - 1` Strictly)

All features for target `(airport a, year t)` are computed strictly from raw strike rows with `incident_year <= t - 1`. Every feature's max source year is verified by automated leakage tests (`G4` + `G16` canary assertions).

### Group A — Core 20 Spec v2 Features (Preserved Identically for G2 & Before/After Parity)

| # | Feature | Transform | Formula (strictly `<= t - 1`) | Leakage Proof |
|---:|---|---|---|---|
| 0–2 | `n_l1, n_l2, n_l3` | `log1p` | Airport total strike reports in `t-1, t-2, t-3` | `.shift(1..3)` per airport |
| 3–5 | `d_l1, d_l2, d_l3` | `log1p` | Airport damaging strikes (`M,M?,S,D`) in `t-1, t-2, t-3` | `.shift(1..3)` per airport |
| 6–8 | `s_l1, s_l2, s_l3` | `log1p` | Airport serious strikes (`S,D`) in `t-1, t-2, t-3` | `.shift(1..3)` per airport |
| 9 | `dshare_l1` | raw | `d_l1 / n_l1` (`0` if `n_l1 == 0`) | Ratio of `t-1` only |
| 10–11 | `n_r3, n_r5` | `log1p` | Rolling 3y / 5y mean of `n_reports` over `[t-3..t-1]` / `[t-5..t-1]` | Rolling on `.shift(1)` |
| 12–13 | `d_r3, d_r5` | `log1p` | Rolling 3y / 5y mean of `n_damaging` over `[t-3..t-1]` / `[t-5..t-1]` | Rolling on `.shift(1)` |
| 14 | `exp_dyr` | raw | Expanding share of years `1990..t-1` with `n_damaging >= 1` | Expanding on `.shift(1)` |
| 15 | `exp_n` | `log1p` | Expanding mean of yearly reports over `1990..t-1` | Expanding on `.shift(1)` |
| 16–17 | `unkd_l1, unks_l1` | raw | Share of `t-1` reports with blank damage (`U`) / `"Unknown..."` species | `.shift(1)` only |
| 18–19 | `nat_n_l1, nat_d_l1` | `log1p` / raw | National all-rows report count and damaging share in `t-1` | Merged on `year = year + 1` |

### Group B — v4 Enriched Features (All Strictly `<= t - 1`, Same 4 Files Only)

| # | Feature | Transform | Formula (strictly `<= t - 1`) | Physical Rationale & Leakage Proof |
|---:|---|---|---|---|
| 20–21 | `n_l4, n_l5` | `log1p` | Airport report counts in `t-4, t-5` | Captures multi-year reporting cycles (`.shift(4..5)`). |
| 22–23 | `d_l4, d_l5` | `log1p` | Airport damaging strikes in `t-4, t-5` | Captures intermittent rare-event recurrence (`.shift(4..5)`). |
| 24 | `ewm_n_a04` | `log1p` | Exponentially weighted mean (`alpha=0.4`) of `n_reports` through `t-1` | Weights recent years smoothly without hard window cliffs (`.shift(1)` then `ewm`). |
| 25 | `ewm_d_a04` | `log1p` | Exponentially weighted mean (`alpha=0.4`) of `n_damaging` through `t-1` | Captures recency-weighted damaging intensity (`.shift(1)` then `ewm`). |
| 26 | `ewm_y_a04` | raw | Exponentially weighted mean (`alpha=0.4`) of `y_damage` through `t-1` | Smoothed recent probability of damaging years (`.shift(1)` then `ewm`). |
| 27 | `dshare_r3` | raw | `sum(d, t-3..t-1) / sum(n, t-3..t-1)` (`0` if denom 0) | Lower-variance 3y damaging rate vs noisy 1y `dshare_l1`. |
| 28 | `dshare_r5` | raw | `sum(d, t-5..t-1) / sum(n, t-5..t-1)` (`0` if denom 0) | Stable 5y damaging share (`<= t-1`). |
| 29 | `known_dshare_l1` | raw | `d_l1 / n_known_l1` (`0` if 0) | Separates true recorded damaging rate from blank-damage (`U`) reporting gaps in `t-1`. |
| 30 | `known_dshare_r3` | raw | `sum(d, 3y) / sum(n_known, 3y)` (`<= t-1`) | Low-variance known-damage severity rate immune to blank-damage inflation. |
| 31 | `n_trend_3v5` | raw | `log1p(n_r3) - log1p(n_r5)` | Short-vs-medium-term report volume acceleration (`<= t-1`). |
| 32 | `d_trend_3v5` | raw | `log1p(d_r3) - log1p(d_r5)` | Short-vs-medium-term damaging strike acceleration (`<= t-1`). |
| 33 | `y_streak_pos` | `log1p` | Consecutive years immediately prior to `t` with `y_damage == 1` | Direct persistence signal computed sequentially from `<= t-1`. |
| 34 | `years_since_dmg` | raw | Years elapsed since last `y_damage == 1` before `t` (capped at `10`) | Recency decay signal for mid-size/small airports (`<= t-1`). |
| 35 | `yrs_active_hist` | `log1p` | Count of prior years `1990..t-1` with `n_reports > 0` | Airport reporting tenure strictly up to `t-1` (no future peek). |
| 36 | `exp_d_mean` | `log1p` | Expanding mean of `n_damaging` over `1990..t-1` | Long-run average damaging count (key predictor for Poisson count head). |
| 37 | `unkd_r3` | raw | 3-year share of blank damage reports over `t-3..t-1` | Data-completeness stability over prior 3 years. |
| 38 | `unks_r3` | raw | 3-year share of unknown-species reports over `t-3..t-1` | Species identification completeness over prior 3 years. |
| 39 | `sp_highrisk_r3` | raw | 3y share of high-mass groups (`Waterfowl, Vultures, Raptors, Mammals, Herons/Cranes`) | Captures wildlife body-mass hazard mix at the airport (`<= t-1`). |
| 40 | `sp_highrisk_n_r3` | `log1p` | 3y mean annual count of high-mass group strikes (`<= t-1`) | Combines airport volume with physical strike hazard (`<= t-1`). |
| 41 | `sp_gulls_r3` | raw | 3y share of `Gulls` strikes (`<= t-1`) | Coastal/landfill flocking risk (`<= t-1`). |
| 42 | `sp_doves_song_r3` | raw | 3y share of small-bird strikes (`Doves/Pigeons + Songbirds + Swallows/Swifts`) | Low-damage-rate flock composition control (`<= t-1`). |
| 43 | `state_d_rate_l1_loo` | raw | Prior-year (`t-1`) leave-one-airport-out state damaging share (smoothed with `nat_d_l1`, `k=50`) | Regional `t-1` context strictly excluding the airport itself (`<= t-1`). |
| 44 | `state_n_mean_l1_loo` | `log1p` | Prior-year (`t-1`) leave-one-airport-out mean reports per active airport in same state | Regional `t-1` reporting intensity excluding self (`<= t-1`). |

*Total v4 Radar/Count Feature Count: **45 strictly past (`<= t-1`) features**.*
