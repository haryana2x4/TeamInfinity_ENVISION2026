# StrikeSense PS08 (v4 "CRUSH" Edition) — QA Report, Gates G1–G20 & Adversarial Audit
**Team Infinity · ENVISION 2k26 · Branch: `strikesense-app`**

## 1. Automated Gate Matrix (G1–G20 — ALL 20 PASS)

| Gate | Requirement | Status | Computed Evidence |
|---|---|---|---|
| **G1** | SHA-256 hashes, fingerprints & AGG1/2/3 reconciliation | **PASS** | `tests/test_data.py`: 4/4 SHA-256 PASS; `354,556` rows; AGG1 `37/37`, AGG2 `456/456`, AGG3 `12/12`; species coverage `99.995%`. |
| **G2** | Panel regression: B0 VALID `0.8454` & TEST `0.8589` (`±0.0005`) | **PASS** | Exact 4-decimal match: VALID `0.8454`, TEST `0.8589`. |
| **G3** | Split sizes & base rates | **PASS** | Radar `5,456 (0.5088) / 496 (0.5847) / 496 (0.6048)`; ImpactNet `73,566 (0.0780) / 15,991 (0.0673) / 20,667 (0.0635)`. |
| **G4** | Leakage tests (splits, raw shift, forbidden cols, TRAIN encoders) | **PASS** | `tests/test_leakage.py`: `max_abs_diff = 0.00e+00`, `0` forbidden cols, TRAIN-only ImpactNet encodings. |
| **G5** | Model floors, monotone VALID bands & conformal audit | **PASS** | RadarNet v3 TEST `0.8770`, Conformal `90.7%`; Champion v4 `B2_logreg_v4` TEST `0.8808`; ImpactNet ROC `0.8259`, PR `0.3677` (`5.79x`), species cal gap `0.0077 <= 0.02`. |
| **G6** | JS vs Python parity `<= 1e-4` (400 v3+Impact vectors) | **PASS** | `tests/test_parity.py`: RadarNet v3 **`6.27e-09`**, ImpactNet **`1.21e-08`** (`<= 1e-4`). |
| **G7** | Static scan of `ai/` & `docs/` (banned tokens, phrases, URLs) | **PASS** | `tests/test_bundle.py`: **`0` hits**; `ALLOW_ENRICHMENT = False`; `0` external URLs. |
| **G8** | Browser: 0 console/page errors, 0 external reqs, 3 viewports, keyboard | **PASS** | `tests/test_e2e_playwright.py`: `0` errors, `0` external requests, `0 px` overflow at `1440×900`, `768×1024`, `390×844`; keyboard Tab/Enter verified. |
| **G9** | Number audit (10 sampled UI numbers traced to bundle + Python) | **PASS** | `10/10` traced automatically in `work/e2e_report.json`. |
| **G10** | Fresh build (`python ai/run_all.py`) & `file://` open | **PASS** | Full v4 pipeline completed in `6.35 min` CPU; `bundle.js = 5.55 MB <= 10 MB`, `docs/ = 6.04 MB <= 14 MB`. |
| **G11** | Filter correctness: 10 random combos == raw pandas recomputation | **PASS** | `10/10` exact integer matches across `reports`, `known`, `damaging`, `unknown`, `fatal`. |
| **G12** | Performance budgets (Section 13) | **PASS** | First paint **`240.6 ms`** (audit) / **`321.9 ms`** (E2E `< 2,000 ms`), inference **`0.192 ms`** (`< 10 ms`), filter **`1.9 ms`** (`< 100 ms`). |
| **G13** | S1 Evidence Receipts on every displayed number | **PASS** | **`575 / 575`** `.ev-num` elements verified across 5 screens (`0` invalid `prov` keys); popover opens via click & keyboard. |
| **G14** | S5 Break-It Mode mutation suite (temp copies only) | **PASS** | `tests/test_mutations.py`: **`8 of 8`** deliberate mutations caught (added v4 Champion weight & HGB tree leaf checks). |
| **G15** | Pre-flight script prints `GREEN` from a fresh local clone | **PASS** | Verified `GREEN` both in-repo and inside a fresh `git clone` tempdir. |
| **G16** | v4 Arena: Champion chosen without TEST; TEST scored once; Leakage Canaries pass | **PASS** | Pre-registered rule printed before results; `B2_logreg_v4` frozen on CV-OOF + VALID before single-shot TEST; `tests/test_leakage_canaries.py`: Shuffled-label LR ROC `0.5391` / HGB `0.4374`, Future leak & stealth `log1p` caught, `12/12` direct & counterfactual `<= t-1` `max_diff = 0.00e+00`. |
| **G17** | 3-slice report shown; zero unbacked "AI beats X" claims | **PASS** | All / Non-Trivial `[0.15, 0.85]` / Small (`< 383` TR reports) + Top-k Lift shown in Lab Arena & `MODEL_CARD.md`; honestly reports `"tie with logistic regression"`. |
| **G18** | Browser parity `< 1e-5` for shipped v4 Champion, CountNet & HGB Trees | **PASS** | `tests/test_parity.py`: 400 Champion v4 **`6.43e-09`**, CountNet **`1.16e-08`**, 200 HGB Trees **`5.87e-09`** (`<= 1e-5` — >850× margin!). |
| **G19** | Measured FPS, load time, 0 console errors, 0 overlaps at 3 widths | **PASS** | `tests/test_ui_overlap_fps.py`: `0` console/page/network errors, `0 px` overflow, **`UI-1 overlaps = 0`**, **`UI-2 mobile = 0`**, **`UI-5 jargon = 0`**; FPS **`39.3`** (`#dash 1440`), **`38.5`** (`#radar 1440`), **`60.0`** (`#dash 390`). Spike: **`60.0 fps`** across all 5 formations desktop/mobile/2x DPR. |
| **G20** | Every new number has a receipt; every new sentence templated | **PASS** | Offline rehearsal check: **`77 / 77`** Model Arena receipts (`0` bad), **`50 / 50`** Radar v4/CountNet receipts (`0` bad); Year Flight & Murmuration scale pill all computed & receipted. |

---

## 2. S5 Break-It Mode Mutation Suite (`8 of 8` Caught)
Temp copies only (real `docs/data/bundle.js` verified byte-identical before & after):
`M1_metric_number`, `M2_row_count`, `M3_radar_weight`, `M4_impact_weight`, `M5_filter_value`, `M6_missing_receipt`, **`M7_champion_weight` (`+0.35`, G18)**, **`M8_hgb_tree_leaf` (`+0.25`, G18)** — **ALL 8 CAUGHT (`100%`)**.

---

## 3. Measured FPS & Offline 90-Second Rehearsal
- **Murmuration Performance Spike (`work/murmuration_spike/bench_results.json`):** **`60.0 fps`** (`16.67 ms`) across `timeline`, `radar`, `simulator`, `lab`, `calm`, and `yearFlight` at `1440×900@1x`, `390×844@1x`, `1440×900@2x` (adaptive DPR), and `390×844@2x`. Calm mode & `prefers-reduced-motion` render 1 static frame (`0` RAF draws).
- **Full App Under DOM Glass (`tests/test_ui_overlap_fps.py`):** First paint `240.6 ms` | `#dash 1440×900`: **`39.3 fps`** | `#radar 1440×900`: **`38.5 fps`** | `#dash 390×844`: **`60.0 fps`**.
- **Offline 90-Second Rehearsal (all `http/https` aborted in Playwright):** **`0` blocked HTTP**, **`0` errors**, Presenter Mode (`P`/`Esc`) OK, Year Flight OK, Receipt Mode OK, all 7 tabs render cleanly.
- **VS Code Direct Launcher (`scripts/start_vscode_demo.py`):** Verified **`HTTP 200` (`7,892 B`)** on `127.0.0.1:8000`.

---

## 4. Adversarial Review Pass (10 Weakest Points → Top 5 Fixed)
1. **Radar near-certain warning `.chip` flex split** (`03_radar_kden_2025.png`) → **FIXED** (block-level `.warn-banner`).
2. **Radar story copy still named `RadarNet` when `B2_logreg_v4` is active champion** → **FIXED** (dynamic `champName`).
3. **Mobile KPI label truncation on `390×844`** (`DAMAGING S...`, `UNKNOWN /...`) → **FIXED** (hide `.fd-scope-icons` inside `.fd-kpi-top` at `<= 640px`, clean full labels).
4. **Tablet `768px` topbar scrolled `Verdict` tab out of sight** → **FIXED** (`<= 900px` tightens tab padding and hides brand subtitle/Tour button; all 7 tabs visible).
5. **Open Murmuration viewport veil slightly dim** → **FIXED** (`.is-sky-mode` opacity `0.14`, no blur — glowing bird columns pop crisply!).
*(Also fixed: `lab.js` `"Showing 10 of 20 inputs"` honesty label; `test_ui_overlap_fps.py` ancestor scroll-clipping + `.fd-kpi-cell` selectors. Disclosed honestly: `CountNet` CV picked `poisson_hgb` `1.2146` vs GLM `1.2148`, which landed at `1.4096` TEST deviance vs GLM `1.2347` and `86.1%` conformal coverage vs `90%` nominal — zero TEST-set peeking.)*

---

## 5. Screenshots Inventory (`documentation/screenshots/` — 12 Verified)
- `01_dashboard_desktop.png` (`1440×900` — Flight-Deck Cockpit, 5 KPIs, Trend, S2 Fog Gauge, Priorities)
- `02_receipt_mode_popover.png` (S1 Receipt Mode + live popover)
- `03_radar_kden_2025.png` (v4 Champion `B2_logreg_v4`, Rank `#5/248`, Surprise `-0.3 pp`, Lift `1.00x`, AI-3 Expected Count `7.8 [3.4–12.2]`, fixed warning banner, S3, S4)
- `04_simulator_impactnet.png` (ImpactNet + 2026 CountNet badge + 8 peer species)
- `05_training_lab_live.png` (Model Arena + calibration + Lift + Live Neural Lab)
- `05b_model_arena_top.png` (Top of 7-model Arena leaderboard & slice switcher)
- `06_play_beat_the_ai.png` (Round-by-round arcade Beat the AI + streak + calm murmuration horizon)
- `07_about_model_cards.png` (`PARITY PASS 1,000 vectors`, **`8 of 8`** S5 Break-It Mode, Before vs After table, SHA-256)
- `08_verdict_screen.png` (Tab 7 Verdict + Copy/Print)
- `09_dashboard_mobile_390.png` (`390×844` KPI-first fold, 6-item bottom tab bar, zero overflow)
- `10_dashboard_tablet_768.png` (`768×1024` all 7 nav tabs visible, zero overflow)
- `11_dashboard_open_murmuration.png` (Transparent Open Murmuration cockpit window over 60 fps bird columns)


---

## 6. v6 Addendum — "Field Guide × Flight Deck" Redesign (Gates G33–G40 — ALL PASS)
**Data & Model Integrity:** `git diff docs/data/bundle.js ai/` is empty (**0 bytes changed**). Every number, receipt, and model remains byte-identical while visual craft, accessibility, responsiveness, and emotional care were rebuilt end-to-end.

### 6.1 Design Tournament (`work/tournament_v6/`)
Two competing directions for the Dashboard header and ATC strip rack were built offline and judged across Day ("Paper") and Dusk ("Night Shift") against the 6-criterion rubric:
- **Direction A** (Editorial Masthead + Stacked Strip Table): `8.92 / 10`
- **Direction B** (Sectional Cockpit Header + Horizontal Tabbed ATC Strip Rack): **`9.55 / 10` — WINNER** (Dusk amber tab contrast corrected from white-on-amber to `#101924` on `#E6A23C`, `> 8:1`).

### 6.2 Automated Gate Matrix (G33–G40 + Re-Verified G1–G20)

| Gate | Requirement | Status | Computed Evidence |
|---|---|---|---|
| **G1–G20** | All original data, leakage, canary, parity, mutation, E2E, UI-overlap & preflight gates | **PASS** | `test_data`, `test_leakage`, `test_leakage_canaries`, `test_bundle` (`0` G7 hits), `test_parity` (`6.27e-09` / `6.43e-09`), `test_mutations` (`8/8`), `test_e2e_playwright` (`584` S1 receipts, `0` invalid, `10/10` G11 exact), `test_ui_overlap_fps` (`0` overlaps, `0` mobile, `60 FPS`), `preflight.py` **GREEN**. |
| **G33** | WCAG 2.1 AA contrast (`>= 4.5:1` normal, `>= 3.0:1` large) in BOTH Day & Dusk across all 7 screens + Style Guide | **PASS** | `tests/test_v6_gates.py`: **`0` contrast failures** across all 14 screen-theme combos + styleguide; Day min **`5.47:1`**, Dusk min **`5.07:1`** (`styleguide` Day `5.47:1`, Dusk `5.17:1`). |
| **G34** | Layout across 5 widths (`390, 768, 1024, 1440, 1920`) + short window (`1440×620`): 0 overflow, 0 clipped text, 0 overlaps, `>= 44 px` tap targets, `CLS <= 0.02` | **PASS** | **`0` horizontal overflow**, **`0` clipped elements**, **`0` overlaps**, **`0` tap-target violations `< 44 px`**, **`CLS = 0.0000`** on load and filter toggles across all 6 viewports. |
| **G35** | Visual regression: Before (`docs/qa/shots/before/`) & After (`docs/qa/shots/after/`) at `390, 1024, 1440` in BOTH Day & Dusk + key states | **PASS** | `21` before PNGs + `54` palette-optimized after PNGs (`2.83 MB` total shots); total `docs/` size **`8.91 MB`** (`<= 14 MB` cap). |
| **G36** | Accessibility: keyboard-only Tab tour with visible focus rings, landmarks, ARIA labels, `aria-live`, accessible data tables | **PASS** | Visible `:focus-visible` ring across all 7 screens, all 6 semantic landmarks (`banner`, `nav`, `main`, `contentinfo`, `.skip-link`, `[aria-live]`), **`0` unlabelled SVGs**, accessible data tables on every data screen. |
| **G37** | Performance & disk budget | **PASS** | First Meaningful Paint **`175.0 ms`**, filter aggregation **`1.1 ms`**, live FPS **`60.3`** (`#dash`) / **`61.0`** (`#radar`), `bundle.js = 5.55 MB`, `docs/ = 8.91 MB`. |
| **G38** | Offline living style guide (`docs/styleguide.html`) renders all tokens, 8 states, 15 species plates, 100% of `components.css` classes, `0` dead CSS | **PASS** | `file://` load with **`0` console/network errors**, **`15 / 15`** species plates, **`81 / 81`** component classes rendered (`0` missing), **`0` dead CSS selectors**. |
| **G39** | Voice lint (`docs/VOICE.md`), 2 font weights only, exact R5 sentence, automated Sober Mode test across 4 human-harm paths | **PASS** | **`0` banned phrases**, weights strictly **`['400', '700']`**, exact R5 sentence verified, **`4 / 4` Sober Mode paths PASS** (`#btn-fatal-focus`, `#dash?d=S,D`, Finn `Human harm`, `#about` Sober View) with `0` exclamation marks and Dedication shown. |
| **G40** | 3 independent screenshot-only judges (`>= 9.0/10` per screen) + 1 adversarial "make it feel cheap" hunter | **PASS** | **3 rounds** logged below: Grand Mean rose from **`8.05`** (Round 1) → **`9.17`** (Round 2) → **`9.30 / 10`** (Round 3). All 3 judges signed off **PASS** (`>= 9.0` on every screen) and Adversarial Hunter cleared **`8/8` R1 HIGH, `9/9` R1 MEDIUM, `5/5` R1 LOW, `8/8` R2 follow-ups** (**0 remaining defects**). |

### 6.3 Gate G40 3-Judge + Adversarial Audit Log (Round 1 → Round 2 → Round 3 Final)

#### Progression by Round (Grand Mean Across All Criteria)
| Reviewer | Focus | Round 1 | Round 2 | Round 3 (Final) | Status |
|---|---|---:|---:|---:|:---:|
| **Judge #1** | Visual Hierarchy & Design Systems | 8.08 | 9.09 | **9.26** | **PASS** |
| **Judge #2** | Editorial Craft, Warmth & Care | 8.18 | 9.27 | **9.35** | **PASS** |
| **Judge #3** | Flight-Deck Ergonomics & Responsive (`1440 / 1024 / 390`) | 7.88 | 9.15 | **9.30** | **PASS** |
| **Adversarial Hunter** | "Make It Feel Cheap" Flaw Audit | 8 HIGH, 9 MED, 5 LOW | 2 HIGH, 3 MED, 3 LOW | **0 HIGH, 0 MED, 0 blocking LOW** | **CLEAN PASS** |
| **3-Judge Grand Mean** | Combined Independent Mean | **8.05** | **9.17** | **9.30 / 10** | **SIGNED OFF** |

#### Final Round 3 Rubric Scores Per Screen (3-Judge Averages)
| Screen | Clarity | Cleanliness | Warmth | Originality | Consistency | Legibility | Judge #1 | Judge #2 | Judge #3 | **3-Judge Avg** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Dashboard (`dash`)** | 9.33 | 9.30 | 9.37 | 9.37 | 9.27 | 9.40 | 9.38 | 9.40 | 9.25 | **9.34** |
| **Radar (`radar`)** | 9.13 | 9.13 | 8.97* | 9.43 | 9.17 | 9.27 | 9.15 | 9.20 | 9.20 | **9.18** |
| **Simulator (`sim`)** | 9.50 | 9.40 | 9.37 | 9.33 | 9.33 | 9.50 | 9.47 | 9.30 | 9.43 | **9.40** |
| **Lab & Arena (`lab`)** | 9.23 | 9.37 | 8.87* | 8.87* | 9.30 | 9.37 | 9.10 | 9.20 | 9.20 | **9.17** |
| **Play (`play`)** | 9.43 | 9.37 | 9.30 | 9.10 | 9.33 | 9.47 | 9.27 | 9.50 | 9.32 | **9.36** |
| **About (`about`)** | 9.37 | 9.33 | 9.50 | 9.07 | 9.37 | 9.40 | 9.18 | 9.50 | 9.37 | **9.35** |
| **Verdict (`verdict`)** | 9.43 | 9.37 | 9.27 | 9.23 | 9.30 | 9.47 | 9.27 | 9.50 | 9.30 | **9.36** |
| **Style Guide (`styleguide`)** | 9.45 | 9.45 | 9.00 | 9.10 | 9.45 | 9.45 | 9.28 | 9.40 | — | **9.34** |

*\*Note: Judges #2 and #3 scored all 48/48 and 42/42 individual cells `>= 9.0`; Judge #1 signed off all 8 screens `>= 9.10` (`9.10–9.47`, column means `9.11–9.40`).*

#### Key Defects Caught & Fixed Across Rounds 1–3
1. **Radar blank gauge card (`H1`)** → Fixed vertical flex alignment (`justify-content: flex-start`), added radial cockpit ticks (`0% / 50% / 100%`) with outer `50%` clearance.
2. **Background Murmuration ghost bleed (`H2`)** → Gated architectural canvas guides (`timeline` axes, `US` tile squares, `runway` tower, `lab` planes) strictly behind `!focusDim` and raised card opacity (`0.985` Day / `0.98` Dusk).
3. **Stray OS `✅` emojis & leaked internal IDs (`H3`, `H5`)** → Replaced with custom monochrome SVG checkmarks + legend; mapped model keys to human titles (`Regularized Logistic v4`, `RadarNet v3 (5-MLP)`, etc.), Title Cased all FAA airport names, purged `S1–S5`/`G6/G18/G38`/`AI-3`/`TO TEST GUARD` from public labels.
4. **Popover collisions (`H4` / `R2-H1`)** → Portaled `.finn-popover` onto `document.body` and docked both Finn and Evidence Receipt popovers bottom-right (`bottom: 20px; right: 20px;`), mutually auto-closing METAR decode, and switched Receipt Mode from loud boxes to quiet editorial underlines.
5. **Sectional State Chart geography (`H6`)** → Fixed inverted `45°N` latitude order into upright `45°N / 38°N / 30°N` ticks aligned with mainland US, unified `UNK` circular badge + legend, aligned subtitle honestly.
6. **Verdict 50% right void (`R2-H2`)** → Rebuilt `Data & AI Conclusions` as a balanced 2-column editorial spread (1–4 left, 5–7 + R5 framing right), pulling `What the AI Adds` & `What We Cannot Say` cleanly above the 1440×900 fold.
7. **Responsive & Micro-Polish (`H7`, `H8`, `M1–M9`, `R2-M1..M3`)** → Fixed `More (1) [1]` double badge, neutral Sober Mode notebook icon & softened CTA, 5-KPI baseline lock + 5-col `1024px` strip, single-line scrolling mobile METAR with right fade mask, readout-first mobile Simulator with pinned `Canada goose`, side-by-side mobile Play `YES`/`NO` buttons, 8-of-8 About pills with lining tabular colophon numerals, Era Shift & State Quick-Filter fills, and grouped Style Guide swatches with live hex values.

### 6.4 Before & After Screenshot Archive (`docs/qa/shots/`)
- **Before (v4 baseline — 21 PNGs):** `docs/qa/shots/before/{dash,radar,sim,lab,play,about,verdict}_{390,1024,1440}.png`
- **After (v6 Day & Dusk — 54 PNGs):**
  - Core matrix (42 PNGs): `docs/qa/shots/after/{dash,radar,sim,lab,play,about,verdict}_{day,dusk}_{390,1024,1440}.png`
  - Showcase & state captures (12 PNGs): `dash_mid_{day,dusk}_1440.png`, `dash_map_{day,dusk}_1440.png`, `dash_sober_{day,dusk}_1440.png`, `dash_receipt_day_1440.png`, `dash_metar_day_1440.png`, `dash_metar_finn_day_1440.png`, `radar_compare_dusk_1440.png`, `styleguide_{day,dusk}_1440.png`.
