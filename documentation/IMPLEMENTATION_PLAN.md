# StrikeSense PS08 — Implementation Plan & Pre-Mortem
**Team Infinity · ENVISION 2k26 · Local Branch: `strikesense-app` · Master Spec v2 + v3 "Signature" Edition**

## 1. Mission & Non-Negotiable Architecture
Build a zero-network, single-folder static web application (`docs/index.html`, runs from double-click `file://` or `http://127.0.0.1:8000`) powered by two real calibrated neural networks trained strictly on the 4 SHA-256 verified files in `./data/` (`ALLOW_ENRICHMENT = False`):

1. **RadarNet (Airport-Year Risk AI):** 20 strictly past ($\le t-1$) features across 248 eligible US/territory airports (`TRAIN 2000–2021 = 5,456`, `VALID 2022–2023 = 496`, `TEST 2024–2025 = 496`, plus `2026` unlabeled forecast). Expanding-window yearly CV (`2016–2021`) selects `(hidden_layer_sizes, alpha)`; 5-seed `MLPClassifier` ensemble + VALID Platt calibration + monotone risk bands + VALID 90% split-conformal sets + 5-model AI agreement + live in-browser family occlusion + **S3 Time Machine** (`2000–2026`, strictly separating in-sample vs held-out vs 2026 forecast) + **S4 Devil's Advocate**.
2. **ImpactNet (Strike-Level Species Damage AI):** Known-damage non-Foreign strikes (`TRAIN 2010–2021 = 73,566`, `VALID 2022–2023 = 15,991`, `TEST 2024–2025 = 20,667`), one-hot kept species (`>=30` TRAIN rows) + TRAIN-only smoothed `airport_te` & `ap_logn`, 5-seed `MLPClassifier((16,), alpha=1e-3)` + VALID Platt calibration + species-vs-airport decomposition + Section 6.6 dual-era observed rates (`2010–2021` & `2022–2025`) + descriptive serious-damage Wilson 95% CIs (`n >= 20`).
3. **Interactive 7-Tab Sky-Themed Web Platform (`docs/`):**
   - **Tab 1 — Dashboard (`#dash`, P0):** Instant pure-JS cube aggregation (`ysgd`, `ayd`, `aegd`), 5 filters + opt-in 2026 partial toggle + Season-impossible info chip, 5 KPI cards, responsive hand-drawn SVG charts (Trend, Species Groups with Wilson 95% CIs, Severity Mix, Interactive US State Tile Map + Territories strip, Sortable Airport Leaderboard with Wilson lower bound, Airport Detail Drawer & 3-Airport Compare, Priorities panel, 6 auto-written Insight Cards `I1–I6`), accessible `"View as table"` toggles.
   - **Tab 2 — Radar (`#radar`, P0 + S2/S3/S4 + P1):** Live 5-MLP inference, animated SVG gauge, Okabe-Ito band badges, Split-Conformal chip, AI Agreement range, S3 Time Machine (`2000–2026`), S4 Devil's Advocate card, live family occlusion bars, What-If sliders (approximate), history chart, airport priorities, `INSUFFICIENT HISTORY` guard.
   - **Tab 3 — Simulator (`#sim`, P0 + S2):** Live 5-MLP ImpactNet inference, searchable emoji-grouped species picker + airport picker, animated impact meter, dual-era observed rates, 8 nearest-frequency species comparison bars, Species vs Airport effect decomposition, 2026 Radar band badge, descriptive serious-damage CI.
   - **Tab 4 — Lab (`#lab`, P1):** Live pure-JS `20-32-16-1` Adam MLP trainer running time-sliced in ~12 ms animation frames (`file://` safe), live SVG loss curve, VALID/TEST PR-AUC & ROC-AUC vs shipped RadarNet, `"Train again"` & `"Train 3 and average"`.
   - **Tab 5 — Play (`#play`, P1):** Beat the AI — 10-round game from held-out TEST rows (5 damaging / 5 non-damaging, seeded `UI-RANDOM-ONLY`), reveal truth & RadarNet verdict, `localStorage` personal best (`try/catch`).
   - **Tab 6 — About (`#about`, P0 + S5):** SHA-256 verification table, airport-count reconciliation (`456` vs `ayd` vs `248`), RadarNet CV grid, loss curves, full VALID/TEST metrics with 1,000-rep airport-clustered bootstrap 95% CIs vs baselines, slice tables, serious-damage drift proof, live JS-vs-Python Parity PASS, **S5 Break-It Mode** mutation score (`x of N`), R5 notice.
   - **Tab 7 — Verdict (`#verdict`, v3 Sec 4):** Data-concluded executive findings (6–8 templated sentences with S1 receipts), `"What the AI adds"`, `"What we cannot say"`, `"Next steps"`, R5 notice, `"Copy as text"` & `"Print view"`.
4. **Signature Features (S1–S5) & Global Experience:**
   - **S1 Evidence Receipts (`js/receipts.js` + `bundle.prov`):** Every rendered number is clickable/focusable with a provenance receipt (`field`, `module`, `function`, `denominator`, `formula`) + global `"Receipt mode"` outline toggle + Gate G13 automated DOM walk.
   - **S2 Fog of the Unknown (`js/sky.js`):** Data-driven atmospheric haze density (unknown-damage share on Dashboard; airport unknown-damage/species + conformal Toss-up on Radar/Simulator) with a live computed legend.
   - **S3 Time Machine (`js/radar.js`):** `2000–2026` scrubber strictly separating in-sample (`2000–2021`), held-out (`2022–2025`), and forecast (`2026`).
   - **S4 Devil's Advocate (`js/radar.js`):** Live occlusion card showing top 2 up-drivers, top 2 down-drivers, and 5-MLP AI agreement spread.
   - **S5 Break-It Mode (`tests/test_mutations.py`):** Automated mutation suite corrupting copies only (value, row count, weight, filter, receipt) and recording exact `caught/total` in `bundle.js` & `QA_REPORT.md`.
   - **Sky Canvas + Calm Mode + Mascot "Finn" + 4-Step Tour + Presenter Mode (`P` / `Esc`) + Local Demo Kit (`.vscode/`, `run_demo.bat`, `run_demo.sh`, `tests/preflight.py`).**

---

## 2. Pre-Mortem: 15 Ways StrikeSense Could Fail in Front of Judges (+ Guard / Test for Each)

| # | Failure Mode in Front of Judges | Preventive Guard / Automated Test |
|---|---|---|
| 1 | **Typed-in or stale number contradicts raw CSV** (e.g., hardcoding a stat from the spec) | Every number read from `window.STRIKESENSE` or computed from cubes; **S1 Evidence Receipts** + **G9/G13** DOM number walk fails on any unreceipted number. |
| 2 | **JS neural network diverges from Python `MLPClassifier`** (wrong sigmoid/ReLU/Platt/scaler math) | `ai/parity_vectors.py` exports 200 random vectors per model; **G6** (`test_parity.py` via Node + `docs/test.html` in Playwright) asserts `max_abs_diff <= 1e-4`. |
| 3 | **Dashboard filter math mismatches raw rows** (double-counting `ZZZZ`/`FN` or missing 2026 exclusion) | Clean cube partition (`ysgd`, `ayd`, `aegd`) with explicit filter scope labels; **G11** tests 10 random filter combinations in browser vs pandas raw-row recomputation (`0` diff). |
| 4 | **Empty chart / `NaN%` / broken SVG when restrictive filters return 0 rows** | Dedicated `renderEmptyState()` in every widget + `safeDiv` helper returning `null` ("—") when denominator is `0`; verified by E2E filter-to-zero test. |
| 5 | **Temporal leakage allegation** (using `year`, `fatalities`, or year-$t$ counts in features, or fitting Platt/scaler/encoders on TEST) | Explicit `FORBIDDEN_FEATURES` guard; **G4** (`test_leakage.py`) asserts `max(train)<min(valid)<min(test)`, zero forbidden columns, TRAIN-only scaler/`airport_te`, and independent 5-row raw recomputation (`diff < 1e-10`). |
| 6 | **Panel mismatch vs Colab notebook baseline** (`B0` drifts off `0.8454` VALID / `0.8589` TEST) | Exact Rule 4.4 cleaning (`KDEN*` preserved, duplicates kept, `FN`/`ZZZZ`/blank excluded, `>=100` in `2000–2021` -> `assert 248`); **G2** asserts `B0` within `±0.0005`. |
| 7 | **App fails on `file://` double-click** (CORS blocking `fetch()` or ES module or Web Worker) | Data loaded via `<script src="data/bundle.js">` setting `window.STRIKESENSE`; classic ordered `<script defer>` tags (no ES-module CORS block); Training Lab time-sliced on main thread (no `file://` Worker). |
| 8 | **Accidental external network request** (CDN, Google Fonts, favicon, external link asset) | Zero external `<script>`, `<link>`, `<img>`, or `fetch`; inline SVG favicon data URI; **G7** static scan + **G8** Playwright network listener asserts `0` external requests. |
| 9 | **Slow filter lag or UI freeze during Training Lab / sky canvas** | Typed flat arrays for cubes (<30 ms filter pass); canvas DPR capped at 2, pauses on `visibilitychange`, Calm mode freezes canvas; Lab yields every ~12 ms via `requestAnimationFrame`; **G12** verifies `<100 ms` filter, `<10 ms` inference, `<2 s` first paint. |
| 10 | **Forbidden / dishonest wording slips into copy** ("predicts accidents", "safe airport", cost/money claims) | Centralized `js/copy.js` with R5 sentence injected on Radar, Simulator, About, Verdict; **G7** automated scan across `ai/` and `docs/` checks forbidden tokens & phrases + Addendum A2 (no currency/cost). |
| 11 | **Ineligible airport displays a bogus probability on Radar** | Explicit membership check in `bundle.radar.eligible`; non-eligible airports render `INSUFFICIENT HISTORY` panel with zero probability and no gauge needle. |
| 12 | **In-sample Time Machine years (`2000–2021`) mistaken for held-out accuracy** | S3 visual badge + dashed amber styling explicitly labels `2000–2021` *"In-sample (the model saw these years while learning)"* vs solid teal `"HELD-OUT"` (`2022–2025`) vs `"2026 FORECAST"`, never pooled into one accuracy metric. |
| 13 | **Low contrast or broken mobile/keyboard UX** | Dark-glass card surface `rgba(12,24,48,0.72)` guarantees `>= 4.5:1` contrast over all 3 sky states; Okabe-Ito band colors + icons + labels; `>= 44 px` touch targets; mobile filter drawer; keyboard-only E2E check in **G8**. |
| 14 | **Bundle bloat breaks GitHub or slow-laptop load (> 10 MB bundle / > 14 MB `docs/`)** | Compact integer-indexed cubes + base64 `Float32Array` for `x_b64` + 6-sig-fig float rounding; **G10/G15** asserts `bundle.js <= 10 MB` and `docs/ <= 14 MB`. |
| 15 | **Tests pass on paper but don't catch silent tampering / regressions** | **S5 Break-It Mode** (`tests/test_mutations.py`) deliberately corrupts copies of bundle values, counts, weights, filters, and receipts and verifies **G14** catches every mutation (`x/N`). |

---

## 3. Milestones & Parallel Execution Schedule
- **Milestone 0 (Contracts & Data Verification):** Branch `strikesense-app`, spec copied, `IMPLEMENTATION_PLAN.md`, `bundle.schema.md`, `DECISIONS.md`, `BUILD_LOG.md`, `ai/config.py`, `ai/data.py` -> assert G1.
- **Milestone 1 (AI Pipeline & Data Bundle v1):** `ai/panel.py`, `ai/cubes.py`, `ai/train_radar.py`, `ai/train_impact.py`, `ai/evaluate.py`, `ai/parity_vectors.py`, `ai/export_web.py`, `ai/run_all.py` -> `docs/data/bundle.js` + `documentation/MODEL_CARD.md` -> assert G1–G5.
- **Milestone 2 (Dashboard Design Tournament):** Parallel subagents build competing layouts `B-alpha` and `B-beta` against real `bundle.js`; Playwright screenshots + rubric scoring logged in `DECISIONS.md`; winning layout + runner-up best features promoted into `docs/`.
- **Milestone 3 (Full 7-Tab App + S1–S5 + P1):** Modular `docs/css/` + `docs/js/` + `docs/index.html` + `docs/test.html`.
- **Milestone 4 (QA Suite, S5 Mutations, 3 Review Passes & Local Demo Kit):** `tests/*`, `tests/preflight.py`, `.vscode/`, `run_demo.bat`, `run_demo.sh`, `DEMO_SCRIPT.md`, `JUDGE_QA.md`, `QA_REPORT.md`, Judge / Red-team / Polish passes -> verify G1–G15 GREEN!
- **Milestone 5 (Local Commit & GitHub Gate STOP):** Clean local commits on `strikesense-app`; print Section 18 Final Report and wait for explicit human push phrase.
