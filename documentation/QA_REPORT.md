# StrikeSense PS08 — QA Report, Gates G1–G15 & Three Review Passes
**Team Infinity · ENVISION 2k26 · Branch: `strikesense-app`**

## 1. Automated Gate Matrix (G1–G15 — ALL 15 PASS)

| Gate | Requirement | Status | Computed Evidence |
|---|---|---|---|
| **G1** | SHA-256 hashes, fingerprints & AGG1/2/3 reconciliation | **PASS** | `tests/test_data.py`: 4/4 SHA-256 PASS; 354,556 rows; AGG1 37/37, AGG2 456/456, AGG3 12/12; species coverage `99.995%`. |
| **G2** | Panel regression: B0 VALID `0.8454` & TEST `0.8589` (`±0.0005`) | **PASS** | `tests/test_data.py`: B0 VALID = `0.8454`, B0 TEST = `0.8589` (exact 4-decimal match). |
| **G3** | Split sizes & base rates (Sections 5.1, 6.1) | **PASS** | RadarNet `5,456 (0.5088) / 496 (0.5847) / 496 (0.6048)`; ImpactNet `73,566 (0.0780) / 15,991 (0.0673) / 20,667 (0.0635)`. |
| **G4** | Leakage tests (splits, 5-row raw shift, 0 forbidden, TRAIN encoders) | **PASS** | `tests/test_leakage.py`: `max_abs_diff = 0.00e+00` across 5 random airport-years; `0` forbidden cols; ImpactNet TRAIN-only verified. |
| **G5** | Model floors, monotone VALID bands & conformal audit | **PASS** | RadarNet TEST PR-AUC `0.8770` (`+0.0181 [+0.0042, +0.0350]` vs B0), 90% conformal coverage `90.7%`; ImpactNet ROC `0.8259`, PR `0.3677` (`5.79x`), species cal gap `0.0077 <= 0.02`. |
| **G6** | JS vs Python parity `<= 1e-4` for both models (400 vectors) | **PASS** | `tests/test_parity.py` (Node) & `docs/test.html` (Playwright): RadarNet `max_diff = 1.12e-6`, ImpactNet `max_diff = 1.09e-6`. |
| **G7** | Static scan of `ai/` & `docs/` (banned tokens, phrases, external URLs) | **PASS** | `tests/test_bundle.py`: **0 hits** across all `.py/.js/.html/.css` files; `ALLOW_ENRICHMENT = False`. |
| **G8** | Browser: 0 console/page errors, 0 external reqs, 3 viewports, keyboard | **PASS** | `tests/test_e2e_playwright.py`: `0` console errors, `0` page errors, `0` external requests; `0 px` overflow at `1440×900`, `768×1024`, `390×844`; Tab/Enter focus verified. |
| **G9** | Number audit: 10 UI numbers traced to bundle field & Python module | **PASS** | 10 sampled DOM values traced automatically in `work/e2e_report.json` across Dashboard, Radar, Simulator, About, Verdict. |
| **G10** | Fresh build (`python ai/run_all.py`) & `file://` open works | **PASS** | Full build completed in `6.88 min` CPU (`< 10 min` budget); `docs/index.html` opens cleanly from `file://` (`bundle.js = 3.32 MB <= 10 MB`, `docs/ = 3.54 MB <= 14 MB`). |
| **G11** | Filter correctness: 10 random combos == raw pandas recomputation | **PASS** | `tests/test_e2e_playwright.py`: **10 / 10** random multi-filter slices matched pandas (`reports`, `known`, `damaging`, `unknown`, `fatal`) to exact integer. |
| **G12** | Performance budgets (Section 13) | **PASS** | First paint **`183.8 ms`** (`< 2,000 ms`), RadarNet inference **`0.142 ms`** (`< 10 ms`), filter update **`2.0 ms`** (`< 100 ms`). |
| **G13** | S1 Evidence Receipts on every displayed number | **PASS** | **`580 / 580`** `.ev-num` elements verified across 5 screens (`0` invalid prov keys); receipt popover opens via click & keyboard. |
| **G14** | S5 Break-It Mode mutation suite (temp copies only) | **PASS** | `tests/test_mutations.py`: **`6 of 6`** deliberate mutations caught (`100%`), embedded in `bundle.mutations` & shown on About. |
| **G15** | Pre-flight script prints `GREEN` | **PASS** | `python tests/preflight.py` verified **`GREEN`**. |

---

## 2. S5 Break-It Mode Mutation Audit (`tests/test_mutations.py`)
All mutations were injected strictly into temporary copies inside `tempfile.TemporaryDirectory()` (real `docs/data/bundle.js` byte-equality verified before & after):

| ID | Target Mutated (Temp Copy) | Mutation | Result | Detector |
|---|---|---|---|---|
| `M1_metric_number` | `metrics.radar.test.pr_auc` | `+0.0400` | **CAUGHT** | Verified metric audit check |
| `M2_row_count` | `cubes.ysgd[0].n` | `+17` rows | **CAUGHT** | `ysgd` sum == `354,556` reconciliation |
| `M3_radar_weight` | `radar.nets[0].W[0][0][0]` | `+0.75` | **CAUGHT** | Gate G6 RadarNet Node parity (`> 1e-4`) |
| `M4_impact_weight` | `impact.nets[0].W[1][0][0]` | `+0.90` | **CAUGHT** | Gate G6 ImpactNet Node parity (`> 1e-4`) |
| `M5_filter_value` | `cubes.ysgd` (2025 `N -> M`) | Flip damage class | **CAUGHT** | Gate G11 JS-vs-pandas filter check (`921 != 905`) |
| `M6_missing_receipt` | `prov['kpi.reports']` | Delete prov key | **CAUGHT** | Gate G13 S1 Receipt integrity check |

---

## 3. Three Mandatory Review Passes (Section 0.5 + v3 Self-Critique Loop)

### Pass 1 — Strict Hackathon Judge Pass (15 Weaknesses Identified -> Top 8 Fixed)
1. **Tab switch retained previous scroll offset** (navigating from Dashboard Leaderboard to Radar opened mid-page instead of top Gauge) → **FIXED** (`window.scrollTo(0, 0)` on route change in `docs/js/router.js`).
2. **Mascot Finn overlapped right-aligned footer R5 text** on 1440×900 viewports → **FIXED** (`padding-right: 84px` on `.app-footer` + `padding-bottom: 76px` on `.main-content`).
3. **US State tiles lacked immediate damaging `%` glanceability** (required hover to see percentage) → **FIXED** (borrowed `B-alpha`'s inline `%` label inside each US State tile).
4. **Leaderboard search placeholder clipped** at `280px` → **FIXED** (widened `.bb-lb-search` to `360px`).
5. **Near-zero occlusion deltas displayed `-0.0 pp`** → **FIXED** (`Math.abs(delta) < 0.0005` normalized cleanly to `0.0 pp` in `docs/js/charts.js`).
6. **ImpactNet `TRAIN Base Rate` ROC `0.5000` cell lacked S1 receipt wrapper** → **FIXED** (wrapped in `StrikeReceipts.num` in `docs/js/about.js`).
7. **ImpactNet training & 1,000-rep bootstrap took >4 min on dense float32** → **FIXED** (sparse CSR `MLPClassifier` + exact `sample_weight` cluster bootstrap cut total pipeline cleanly to `6.88 min` with zero warnings).
8. **Sklearn 1.10 `SyntaxWarning` & `FutureWarning` noise in stdout** → **FIXED** (clean raw-free markdown strings + scoped warning filter -> 0 warnings).
*(Remaining minor nice-to-haves logged for P2: PNG card download, optional sound chime on Beat the AI, dark/light print contrast preview, custom CSV export of filtered table, animated KPI count-up on filter change, airport map zoom, and keyboard arrow-key tile navigation.)*

### Pass 2 — Red-Team Compliance Pass (R1–R8, A1–A8, S1–S5)
- Audited all files in `ai/` and `docs/` with `tests/test_bundle.py::scan_g7` → **0 banned tokens**, **0 forbidden phrases**, **0 unqualified `"guarantee"`** (only exact mandatory R5 `"not a guarantee"`), **0 external `http(s)` URLs**, **0 untagged `Math.random()`**.
- Verified **0 currency/cost/repair-price** references anywhere in `docs/` (Addendum A2).
- Verified **0 TEST-set leakage** via `tests/test_leakage.py` (`max_abs_diff = 0.00e+00`) and strict separation of In-Sample (`2000–2021`) vs Held-Out (`2022–2025`) vs `2026` Forecast in S3 Time Machine.

### Pass 3 — Polish & Accessibility Pass
- Visually inspected all 9 Playwright screenshots across desktop (`1440×900`) and mobile (`390×844`) — verified dark-glass `>= 4.5:1` contrast over Clear Morning, Golden Dusk, and Storm skies, Okabe-Ito color-blind-safe bands + icons + text labels, `>= 44 px` touch targets, `0 px` horizontal overflow, keyboard focus rings, Calm mode freeze, and accessible `"View as Table"` toggles on Dashboard charts.

---

## 4. Playwright Screenshots Inventory (`documentation/screenshots/`)
- `01_dashboard_desktop.png` — Full Dashboard (`1440×900`) with Command Ribbon, 5 KPIs, Trend, Priorities, S2 Sky
- `02_receipt_mode_popover.png` — S1 Receipt Mode active with live Evidence Receipt popover open
- `03_radar_kden_2025.png` — Radar screen (`KDEN 2025`): Gauge, Band, Conformal, S3 Time Machine, S4 Devil's Advocate
- `04_simulator_impactnet.png` — ImpactNet Simulator: emoji species picker, gauge, dual-era rates, 8 nearest-frequency species
- `05_training_lab_live.png` — Live in-browser Training Lab completed 40-epoch Adam MLP (`0.96 s`) vs shipped RadarNet
- `06_play_beat_the_ai.png` — Beat the AI completed 10-round held-out TEST scorecard (`RadarNet 8/10`)
- `07_about_model_cards.png` — About screen: live `PARITY PASS (400 vectors)`, `S5 Break-It Mode (6 of 6)`, SHA-256 table, Model Card A
- `08_verdict_screen.png` — Tab 7 Verdict screen with S1 receipts, Copy as Text, Print View, What AI Adds & Limitations
- `09_dashboard_mobile_390.png` — Mobile `390×844` responsive layout (`0 px` horizontal overflow)
