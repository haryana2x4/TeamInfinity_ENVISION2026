# PS08 | Airport Wildlife Intelligence: Predicting Aircraft-Wildlife Collision Risks

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/haryana2x4/TeamInfinity_ENVISION2026/blob/main/PS08_Airport_Wildlife_Intelligence.ipynb)

- **Google Colab Link:** https://colab.research.google.com/github/haryana2x4/TeamInfinity_ENVISION2026/blob/main/PS08_Airport_Wildlife_Intelligence.ipynb

**ENVISION 2k26 Datathon (TECHNEX '26) — Team Infinity Unified End-to-End Decision-Support System**

> **Result — Top 10 Grand Finale Finalist (Round 4):** Competed as **Team Infinity** among **75+ offline & online teams** at **ENVISION 2026 — Data Science & AI Datathon (TECHNEX '26, SVPCET Nagpur)** — cleared simultaneous **Rounds 1 & 2**, shortlisted among **36 teams for Round 3**, and advanced to the **Top 10 Grand Finale Finalists** (20 December 2026).

> **Problem Statement (Organiser Wording):**
> Estimate wildlife-strike risk for airport and time-period combinations from historical records. Handle missing values, duplicates, inconsistent categories, class imbalance and voluntary-reporting bias. Show which factors drive the estimate. Present monitoring and prevention priorities in an interactive dashboard. 24-hour target: enter an airport and time-related features, estimate a defined risk category, show the contributing factors. It is decision support, never autonomous.

> **Honest Interpretation Notice:**
> Every risk estimate produced by this project **estimates the chance that a damaging strike is REPORTED at this airport in this period, from voluntarily reported records**. It never claims to predict accidents autonomously, and serves strictly as decision support for wildlife safety teams.

---

## Repository Deliverables

| File | Description |
|---|---|
| [`PS08_Airport_Wildlife_Intelligence.ipynb`](./PS08_Airport_Wildlife_Intelligence.ipynb) | Complete, self-contained unified Google Colab / Jupyter notebook (27 cells, saved with rendered outputs, auto-fetches SHA-256 verified starter files in Colab, runs via `Runtime -> Run all` in ~5.4 min CPU). |
| [`PS08_Airport_Wildlife_Intelligence_Report.pdf`](./PS08_Airport_Wildlife_Intelligence_Report.pdf) | **Concise 2-page precision summary PDF** covering (1) Source & verified full links, (2) Relevance & VALID ablation verdicts, (3) Exact dataset sizes & coverage, held-out TEST benchmarks, TreeSHAP drivers, live Risk Estimator demos, and 12/12 Quality Scorecard. |
| [`reports/data_audit_report.xlsx`](./reports/data_audit_report.xlsx) | Formatted 5-sheet corporate Navy Excel Data Quality & Hygiene Audit workbook (`1_Executive_KPI`, `2_Validation_SHA256`, `3_Columns_Hygiene`, `4_Species_Size_Audit`, `5_Top_Airports`) with embedded charts. |
| [`reports/data_quality.json`](./reports/data_quality.json) | Structured JSON cleaning & text-hygiene audit log. |
| [`dashboard_snapshot.html`](./dashboard_snapshot.html) | Standalone interactive Plotly HTML dashboard snapshot (13 interactive charts; open in any browser without running Python). |
| [`DATA_MANIFEST.json`](./DATA_MANIFEST.json) | Machine-generated provenance manifest listing every core & public enrichment source, SHA-256 digest, licence URL, 5-question acceptance test, join coverage, merged notebook audit, and VALID ablation verdict. |
| [`DATA_VALIDATION_REPORT.md`](./DATA_VALIDATION_REPORT.md) | Independent data audit report for the four validated starter files. |
| [`data/`](./data/) | The four SHA-256 verified starter files (`wildlife_strike_rows_1990_2026_csv.gz`, `wildlife_strikes_by_airport.csv`, `wildlife_strikes_by_year.csv`, `wildlife_top_species.csv`). |

---

## Verified Data Sources — (1) Source & Link, (2) Relevance, (3) Size

| 1. Source & Verified Link | 2. Relevance & VALID Ablation Verdict | 3. Exact Size & Scope |
|---|---|---|
| **Core: Strike Rows** ([`data/wildlife_strike_rows_1990_2026_csv.gz`](./data/wildlife_strike_rows_1990_2026_csv.gz)) | Primary modelling dataset (1990–2026 voluntary FAA strike reports); produces `y_damage`, `y_serious`, and all $\le t-1$ lag/rolling/species features. (**CORE — SHA-256**) | **1.47 MB** gz (21.14 MB CSV) · `354,556 × 8` |
| **Core: Reconciliation Aggs** ([`data/`](./data/)) | Independent yearly (`AGG1`), airport (`AGG2`), and top-species (`AGG3`) reconciliation tables (`37/37` yrs, `456/456` airports, `12/12` species). (**CORE — SHA-256**) | **24.67 KB** · `456 + 37 + 12` rows |
| **E2: OurAirports** ([`airports.csv`](https://davidmegginson.github.io/ourairports-data/airports.csv) · Public Domain) | Airport coordinates, elevation, and airport size class; powers Albers USA risk map & 5-nearest-neighbor $t-1$ damaging rates. (**KEEP** on VALID, $\Delta$Brier `-0.0013`) | **12.79 MB** · `86,582` airports (`248/248 = 100%`) |
| **E3: FAA TAF Traffic** ([`APO100_TAF_Final_2025.zip`](https://taf.faa.gov/Downloads/APO100_TAF_Final_2025.zip) · US Gov PD) | `#1` TEST permutation driver (`+0.0128` PR-AUC drop); actual annual movements (`scenario==0`, 1990–2024; forecasts dropped) prove `10.3x` traffic-adjusted reporting surge. (**KEEP**, VALID $\Delta$PR `+0.0013`) | **15.67 MB** · `107,022` ops rows (`246/248 = 99.2%`) |
| **E4: NOAA NCEI Weather** ([`ghcnd-stations.txt`](https://www.ncei.noaa.gov/pub/data/ghcn/daily/ghcnd-stations.txt) + GSOY · PD/CC0) | Nearest WBAN station ($\le 50$ km, median `0.87 km`) prior-year temperature, rain & freezing anomalies vs airport TRAIN mean. (**DROP** on VALID, $\Delta$PR `-0.0000`) | **11.44 MB** idx · `8,056` ap-yrs (`247/248 = 99.6%`) |
| **E5: USFWS Flyways** ([Waterfowl Flyway GeoJSON](https://gis-fws.opendata.arcgis.com/datasets/fws::fws-hq-mb-administrative-waterfowl-flyway-boundaries/about) · US Gov PD) | Point-in-polygon assignment to Atlantic, Mississippi, Central & Pacific migratory corridors. (**KEEP**, VALID $\Delta$PR `+0.0014`) | **39.65 KB** · `4` flyways (`236/248 = 95.2%`) |
| **E6: Runways & Tower** ([`runways.csv`](https://davidmegginson.github.io/ourairports-data/runways.csv) + FAA `ATCT_FLAG` · PD) | Active runway count, max/total runway length, lighting & control tower indicator. (**KEEP**, VALID $\Delta$PR `+0.0008`) | **4.09 MB** · `49,955` runways (`248/248 = 100%`) |
| **E1: FAA Full 98-Field DB** ([`wildlife.faa.gov/search`](https://wildlife.faa.gov/search) · US Gov PD) | Monthly/flight-phase MODE B upgrade candidate; Angular SPA requires interactive browser click (`401` on direct GET). (**NOT USED**; `./data/official/` hook ready) | **0 B** (Not downloaded) |

---

## Headline Results (Held-Out TEST 2024–2025, 496 Airport-Years across 248 Eligible Airports)

| Model (`y_damage`; TEST Base Rate `0.605`) | VALID PR-AUC | TEST PR-AUC [95% CI] | TEST ROC-AUC | Brier | ECE | $\Delta$ PR-AUC vs B0 [95% CI] |
|---|---:|---:|---:|---:|---:|---:|
| `B0_AirportPrior` (TRAIN prior) | 0.8454 | 0.8589 `[0.8149, 0.8920]` | 0.7862 | 0.1908 | 0.0960 | — |
| `B1_Persistence` ($y_{t-1}$) | 0.6940 | 0.7067 `[0.6481, 0.7552]` | 0.6729 | 0.3165 | 0.3165 | `-0.1522 [-0.1875, -0.1156]` |
| `M2_LightGBM` (Optuna) | 0.8576 | 0.8655 `[0.8242, 0.8971]` | 0.8079 | 0.1744 | 0.0303 | `+0.0066 [-0.0072, +0.0225]` |
| `M2_XGBoost` (Optuna) | 0.8598 | 0.8657 `[0.8247, 0.8977]` | 0.8094 | 0.1755 | 0.0337 | `+0.0068 [-0.0075, +0.0240]` |
| **`M4_Ensemble`** (`ProbAvg(B2_LogisticL1, M1_ExtraTrees, M2_XGBoost)`) | **0.8768** | **0.8807 `[0.8417, 0.9110]`** | **0.8130** | **0.1726** | **0.0471** | **`+0.0218 [+0.0093, +0.0366]`** *(95% CI > 0)* |

- **Monotonic Calibrated Risk Bands (TEST):** `LOW (<0.33)` **24.8%** → `MODERATE (0.33–0.67)` **53.8%** → `HIGH (>=0.67)` **86.6%**.
- **Split-Conformal 90% Coverage (TEST):** **89.9%** (`61.7%` singletons); **Rolling-Origin Stability:** Beats `B0` in **4/4** horizons (`2016–2023`, including COVID `2020–21`).
- **Offline Verification (`USE_ENRICHMENT=False`):** **12/12 PASS** (`TEST PR-AUC = 0.8769`, proving `+0.0038` online enrichment lift).
- **Rare-Event Target (`y_serious`, 18 TEST positives):** `M4_Ensemble` TEST PR-AUC **0.1627**, ROC-AUC **0.8242**, Brier **0.0357** (halves `B0` `0.0764`).

---

## How to Run in Google Colab
1. Click the **Open In Colab** badge above.
2. In Cell 1, fill `DATA_SOURCE_NOTE` with the origin of the four starter files. (All 4 starter files auto-load from this GitHub repository and pass SHA-256 verification automatically.)
3. Click **Runtime → Restart session and run all** (CPU runtime; finishes cleanly in ~5.4 minutes).

---

## Competition Recognition

- **Event:** ENVISION 2026 — Data Science & AI Datathon (TECHNEX 2026), organized by Team ENVISION at **St. Vincent Pallotti College of Engineering & Technology (SVPCET), Nagpur** (20 December 2026)
- **Team:** Team Infinity
- **Scale & Progression:** **75+ offline & online teams** → simultaneous **Rounds 1 & 2** → **Top 36 Selected Teams (Round 3)** → **Top 10 Grand Finale Finalists (Round 4)**

### Team Infinity at ENVISION 2026 (SVPCET, Nagpur)

![Team Infinity at ENVISION 2026 Datathon — SVPCET, Nagpur](./docs/envision_2026_team_infinity.jpg)

| Round 4 Grand Finale Finalists (Top 10) | Round 3 Selected Teams (Top 36) |
| :---: | :---: |
| ![ENVISION 2026 Round 4 Finalists — Team Infinity](./docs/envision_2026_round4_finalists.png) | ![ENVISION 2026 Round 3 Selected Teams — Team Infinity](./docs/envision_2026_round3_selected.png) |
