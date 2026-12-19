# PS08 | Airport Wildlife Intelligence: Predicting Aircraft-Wildlife Collision Risks

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/haryana2x4/TeamInfinity_ENVISION2026/blob/main/PS08_Airport_Wildlife_Intelligence.ipynb)


**ENVISION 2k26 Datathon (TECHNEX '26) — Complete Decision-Support Notebook, Technical Report & Interactive Dashboard**

> **Problem Statement (Organiser Wording):**
> Estimate wildlife-strike risk for airport and time-period combinations from historical records. Handle missing values, duplicates, inconsistent categories, class imbalance and voluntary-reporting bias. Show which factors drive the estimate. Present monitoring and prevention priorities in an interactive dashboard. 24-hour target: enter an airport and time-related features, estimate a defined risk category, show the contributing factors. It is decision support, never autonomous.

> **Honest Interpretation Notice:**
> Every risk estimate produced by this project **estimates the chance that a damaging strike is REPORTED at this airport in this period, from voluntarily reported records**. It never claims to predict accidents autonomously, and serves strictly as decision support for wildlife safety teams.

---

## Repository Deliverables

| File | Description |
|---|---|
| [`PS08_Airport_Wildlife_Intelligence.ipynb`](./PS08_Airport_Wildlife_Intelligence.ipynb) | Complete, self-contained Google Colab / Jupyter notebook (27 cells, saved with rendered outputs, runs cleanly via `Runtime -> Run all` under 20 min CPU). |
| [`PS08_Airport_Wildlife_Intelligence_Report.pdf`](./PS08_Airport_Wildlife_Intelligence_Report.pdf) | Executive technical PDF report containing all verified interactive charts rendered at print quality, ablation results, model leaderboards with 95% CIs, Risk Estimator demos, provenance manifest, and 12/12 Quality Scorecard. |
| [`PS08_Airport_Wildlife_Intelligence_Notebook.pdf`](./PS08_Airport_Wildlife_Intelligence_Notebook.pdf) | Complete cell-by-cell PDF export of the executed notebook (code + outputs). |
| [`dashboard_snapshot.html`](./dashboard_snapshot.html) | Standalone interactive Plotly HTML dashboard snapshot (open in any browser without running Python). |
| [`DATA_MANIFEST.json`](./DATA_MANIFEST.json) | Machine-generated data provenance manifest listing every core and public enrichment source, SHA-256 digest, licence URL, 5-question acceptance test, join coverage, and VALID ablation verdict. |
| [`DATA_VALIDATION_REPORT.md`](./DATA_VALIDATION_REPORT.md) | Independent data audit report for the four validated starter files. |
| [`data/`](./data/) | The four SHA-256 verified starter files (`wildlife_strike_rows_1990_2026_csv.gz`, `wildlife_strikes_by_airport.csv`, `wildlife_strikes_by_year.csv`, `wildlife_top_species.csv`). |

---

## Headline Results (Held-Out TEST 2024–2025, 496 Airport-Years across 248 Eligible Airports)

All uncertainty intervals come from **1,000 airport-clustered paired bootstrap replicates** (`SEED = 42`). Model selection, hyperparameter tuning (Optuna over expanding-window yearly CV `2016–2021`), feature-group ablation, calibration (`Platt` vs `Isotonic`), and risk-band thresholds were chosen **strictly on TRAIN/VALID**; TEST (`2024–2025`) was evaluated once at the end.

### Headline Target: `y_damage` ($\ge 1$ Damaging Strike Reported; TEST Base Rate `0.605`)

| Model | VALID PR-AUC | TEST PR-AUC [95% CI] | TEST ROC-AUC | Brier | ECE | $\Delta$ PR-AUC vs B0 [95% CI] |
|---|---:|---:|---:|---:|---:|---:|
| `B0_AirportPrior` (TRAIN prior) | 0.8454 | 0.8589 `[0.8149, 0.8920]` | 0.7862 | 0.1908 | 0.0960 | — |
| `B1_Persistence` ($y_{t-1}$) | 0.6940 | 0.7067 `[0.6481, 0.7552]` | 0.6729 | 0.3165 | 0.3165 | `-0.1522 [-0.1875, -0.1156]` |
| `M2_LightGBM` (Optuna) | 0.8576 | 0.8655 `[0.8242, 0.8971]` | 0.8079 | 0.1744 | 0.0303 | `+0.0066 [-0.0072, +0.0225]` |
| `M2_XGBoost` (Optuna) | 0.8598 | 0.8657 `[0.8247, 0.8977]` | 0.8094 | 0.1755 | 0.0337 | `+0.0068 [-0.0075, +0.0240]` |
| **`M4_Ensemble`** (`ProbAvg(B2_LogisticL1, M1_ExtraTrees, M2_XGBoost)`) | **0.8768** | **0.8807 `[0.8417, 0.9110]`** | **0.8130** | **0.1726** | **0.0471** | **`+0.0218 [+0.0093, +0.0366]`** *(95% CI > 0)* |

- **Monotonic Calibrated Risk Bands (TEST 2024–2025):** `LOW (<0.33)` **24.8%** observed rate (n=113) → `MODERATE (0.33–0.67)` **53.8%** (n=182) → `HIGH (>=0.67)` **86.6%** (n=201).
- **Split-Conformal 90% Prediction Sets (calibrated on VALID):** Empirical TEST coverage **89.9%** (`61.7%` decisive singletons).
- **Rolling-Origin Stability (2015–2021):** Beats `B0_AirportPrior` across all four expanding horizons (`2016–17`, `2018–19`, `2020–21` COVID disruption, `2022–23`).
- **Offline Resilience (`USE_ENRICHMENT=False`):** Passes 12/12 Quality Scorecard checks offline (`TEST PR-AUC = 0.8769`), demonstrating a genuine `+0.0038` generalization lift from VALID-selected public enrichments.
- **Rare-Event Target (`y_serious`, ONLY 18 TEST Positives, 3.6% base rate):** `M4_Ensemble` achieves TEST PR-AUC **0.1627 `[0.0846, 0.2878]`**, ROC-AUC **0.8242**, and Brier **0.0357** (cutting Brier error in half vs `B0` `0.0764`).

---

## Verified Public-Domain Enrichment Sources & VALID Ablation

| Source | Publisher & Licence | Eligible Coverage | VALID Ablation Verdict |
|---|---|---|---|
| **E2 — OurAirports `airports.csv`** | OurAirports (Public Domain) | 248 / 248 (100.0%) | **KEEP** (lat/lon/elev/type + 5-nearest-neighbor $t-1$ signal) |
| **E3 — FAA TAF Operations (`scenario==0` actuals, 1990–2024)** | US FAA APO-100 (Public Domain) | 246 / 248 (99.2%) | **KEEP** (+0.0013 VALID PR-AUC, #1 TEST permutation driver) |
| **E4 — NOAA NCEI GHCN/GSOY Weather ($\le 50$ km)** | NOAA NCEI (Public Domain / CC0) | 247 / 248 (99.6%, med 0.87 km) | **DROP** (did not improve VALID PR-AUC; transparently reported) |
| **E5 — USFWS Administrative Waterfowl Flyways** | US Fish & Wildlife Service (Public Domain) | 236 / 248 (95.2% in 4 flyways) | **KEEP** (+0.0014 VALID PR-AUC) |
| **E6 — OurAirports `runways.csv` + FAA Tower Flag** | OurAirports + US FAA (Public Domain) | 248 / 248 (100.0%) | **KEEP** (+0.0008 VALID PR-AUC) |
| **E1 — Official FAA 98-Field Strike DB** | US FAA (`wildlife.faa.gov/search`) | N/A | **NOT USED** (interactive Angular SPA download; `./data/official/` MODE B hook ready) |

---

## Key Limitations & Voluntary Reporting Bias
- **Year-Level Scope (MODE A):** The starter extract has `incident_year` only (no month/date), so seasonality cannot be modelled and **Year Range / Era** replaces Season.
- **No Flight-Level Context:** No phase of flight, altitude, airspeed, time of day, weather-at-strike, aircraft type, or free-text narrative.
- **Reporting Drift:** Annual reports grew **11.5x** (`1990–2025`, and **10.3x** even per 10,000 FAA TAF aircraft movements) while reported damaging share dropped from **17.5%** to **3.7%**, with **35.3%** `UNKNOWN` damage and **39.6%** unknown species.

---

## How to Run in Google Colab
1. Upload `PS08_Airport_Wildlife_Intelligence.ipynb` to [Google Colab](https://colab.research.google.com/).
2. In Cell 1, fill `DATA_SOURCE_NOTE` with the origin of the four starter files (and optionally `DRIVE_FOLDER_ID` for shared Drive auto-loading, or upload the four files from `./data/` into `/content/data/`).
3. Click **Runtime → Restart session and run all** (CPU runtime; finishes cleanly under 20 minutes).
