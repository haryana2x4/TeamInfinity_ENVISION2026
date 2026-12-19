# PS08 | StrikeSense — Airport Wildlife Intelligence (Team Infinity · ENVISION 2k26)

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/haryana2x4/TeamInfinity_ENVISION2026/blob/main/PS08_Airport_Wildlife_Intelligence.ipynb)

- **Google Colab Link:** https://colab.research.google.com/github/haryana2x4/TeamInfinity_ENVISION2026/blob/main/PS08_Airport_Wildlife_Intelligence.ipynb

> **Honest Interpretation Notice (Rule R5):**
> Estimate from voluntarily reported FAA strike records. Decision support only, not a guarantee.

---

## StrikeSense Web App — Local Demo Kit (v6 "Field Guide × Flight Deck" Edition)

Run the full 7-tab interactive aviation intelligence platform (**Day "Paper" & Dusk "Night Shift" themes · 15 code-drawn wildlife species plates · Murmuration 60 fps canvas · Year Flight · 7-model Arena · Poisson CountNet · ImpactNet · Live Neural Lab · Beat the AI · Signature Features S1–S5 · Sober Mode · Offline Style Guide**) locally on any laptop in **3 steps**:

1. **Install Python 3.10+ & dependencies:**
   ```bash
   pip install numpy pandas scikit-learn scipy
   # Or install the full datathon & QA environment:
   pip install -r requirements.txt
   python verify_env.py
   ```
2. **Build the verified AI models & offline data bundle (`docs/data/bundle.js`):**
   ```bash
   python ai/run_all.py
   ```
3. **Open the app offline (zero network requests):**
   - Double-click **`docs/index.html`** (or **`docs/styleguide.html`** for the living design system guide), OR run **`run_demo.bat`** (Windows) / **`./run_demo.sh`** (macOS/Linux).
   - Run **`python tests/preflight.py`** before presenting to verify **`GREEN`** (and `python tests/test_v6_gates.py` for full Gates G33–G39 QA).
   - Press **`P`** on any screen for the **90-second Presenter Mode** bar (`Esc` to exit).

### VS Code Direct-Run Workflow (`.vscode/` — One Keypress!)
Open this repository folder in VS Code, then choose ANY one-click option:
- **Press `F5`** → runs **`StrikeSense: Run Live Demo (Browser + Local Server)`** ([`.vscode/launch.json`](./.vscode/launch.json)) — starts `scripts/start_vscode_demo.py` on `http://127.0.0.1:8000` (auto-picks a free port if busy), builds `bundle.js` only if missing, and opens your browser directly.
- **Press `Ctrl+Shift+B`** → runs the default build task **`StrikeSense: Start Demo (Serve & Open Browser)`** ([`.vscode/tasks.json`](./.vscode/tasks.json)).
- **Other `Terminal → Run Task` options:**
  - `StrikeSense: open app (zero-server file://)` — opens `docs/index.html` directly from `file://`.
  - `StrikeSense: serve docs (http://127.0.0.1:8000)` — serves `docs/` on localhost only.
  - `StrikeSense: build everything (python ai/run_all.py)` — rebuilds all 45 features, Model Arena, CountNet, cubes, parity vectors & runs Python/Node suites.
  - `StrikeSense: preflight check (GREEN)` — runs `python tests/preflight.py` (default test task).
- **Zero-dependency workspace settings:** [`.vscode/settings.json`](./.vscode/settings.json) automatically pins `.venv\Scripts\python.exe` and configures Live Server root `/docs`.
- Recommended extensions (`.vscode/extensions.json`): **Live Server** (`ritwickdey.LiveServer`) and **Python** (`ms-python.python`).

---

## Round 1, Round 2 & Final Submission Repository Deliverables

| File | Description |
|---|---|
| [`docs/index.html`](./docs/index.html) | **StrikeSense PS08 v6 (`Field Guide × Flight Deck`)** — 100% offline 7-tab web app verified across Gates G1–G20 & G33–G40 (`docs/styleguide.html` living style guide, `docs/VOICE.md` copy spec). |
| [`Infinity.ipynb`](./Infinity.ipynb) | **Round 3 Final Submission Notebook** (19 cells with rendered outputs) consolidating RadarNet, ImpactNet, and Round 3 3-class severity models strictly on the 4 SHA-256 locked starter files. |
| [`PS08_Airport_Wildlife_Intelligence.ipynb`](./PS08_Airport_Wildlife_Intelligence.ipynb) | Complete, self-contained unified Google Colab / Jupyter notebook (27 cells, saved with rendered outputs, auto-fetches SHA-256 verified starter files in Colab, runs via `Runtime -> Run all` in ~5.4 min CPU). |
| [`PS08_Airport_Wildlife_Intelligence_Report.pdf`](./PS08_Airport_Wildlife_Intelligence_Report.pdf) | **Concise 2-page precision summary PDF** covering (1) Source & verified full links, (2) Relevance & VALID ablation verdicts, (3) Exact dataset sizes & coverage, held-out TEST benchmarks, TreeSHAP drivers, live Risk Estimator demos, and 12/12 Quality Scorecard. |
| [`requirements.txt`](./requirements.txt) & [`verify_env.py`](./verify_env.py) | Full Python environment manifest and automated dependency/CUDA/Playwright readiness verification script. |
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
