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
