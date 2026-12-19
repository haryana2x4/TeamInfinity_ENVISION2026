# StrikeSense PS08 — v4 "CRUSH" EDITION Implementation Plan

*Branch: `strikesense-app` (local only; `main` untouched; zero push until exact R6 phrase).*
*Priority Order (Section 2): **(1) Real AI Upgrade (Model Arena + CountNet) → (2) Signature UI "Murmuration" → (3) Tickets UI-1, 2, 3, 5, 6, 7 → (4) VS Code Direct-Run & Demo Kit Retest**.*

---

## 1. Pre-Registered Champion Selection Rule (Gate G16 — Written BEFORE Running)

To guarantee complete scientific honesty (Rules R5 & R8, Gate G16 & G17):
1. **Evaluation Splits:**
   - **Expanding-Window Rolling CV (inside TRAIN `2000–2021`):** 6 folds validating on each year `2016, 2017, 2018, 2019, 2020, 2021` (`1,488` out-of-fold airport-years), strictly scaling/fitting inside each fold.
   - **Validation (`VALID`, `2022–2023`, `496` rows):** Used strictly for Platt calibration, split-conformal quantile `q`, risk bands, and verifying CV selection.
   - **Held-Out Test (`TEST`, `2024–2025`, `496` rows):** Frozen and scored **EXACTLY ONCE** after the champion is locked. Zero tuning, feature selection, or blending on TEST.
2. **Contenders Scored Identically:**
   - `B0_prior`: Airport TRAIN damaging-year prior (`G2` anchor: `0.8454 VALID / 0.8589 TEST`)
   - `B2_logreg_20`: Spec v2 Logistic Regression (`C=0.3`) on original 20 features
   - `MLP_v3_20`: Spec v2 5-MLP `(64, 32)` on original 20 features + VALID Platt
   - `B2_logreg_v4`: CV-tuned Logistic Regression on 45 v4 features + VALID Platt
   - `MLP_v4_rich`: CV-tuned 5-MLP ensemble on 45 v4 features + VALID Platt
   - `HGB_v4`: CV-tuned `HistGradientBoostingClassifier` (with sensible monotone constraints on damaging counts) on 45 v4 features + VALID Platt
   - `Blend_v4`: Calibrated simplex blend (`MLP_v4_rich` + `HGB_v4` + `B2_logreg_v4`) with weights fitted **strictly on rolling-CV out-of-fold probabilities** (minimizing OOF log-loss), then Platt calibrated on VALID.
3. **Champion Decision Rule (Pre-Registered):**
   - Compute paired airport-clustered bootstrap 95% CIs (1,000 repeats, seed 42) on CV-OOF (`1,488` rows) and VALID (`496` rows) against `B2_logreg_20` (v3 baseline) AND `B2_logreg_v4` (enriched linear baseline).
   - A candidate is crowned **Champion** if it achieves the best combined CV-OOF + VALID PR-AUC & Brier score **AND** runs natively in the browser with parity `< 1e-5` (`G18`), beating `B2_logreg_20` with a paired 95% CI excluding zero on CV-OOF (and positive on VALID).
   - **Honesty Clause (Gate G17):** If no nonlinear model beats `B2_logreg_v4` (or `B2_logreg_20`) with a paired 95% CI excluding zero, we ship the simpler/strongest browser-runnable champion and explicitly display `"Tie with logistic regression"` (never claiming `"AI beats X"` unless the paired 95% CI strictly excludes `0`).
4. **AI-2 Slices (Pre-Defined Strictly from TRAIN, Zero TEST Peeking):**
   - **All eligible airport-years:** `496` rows per 2-year split (`248` airports).
   - **Non-Trivial airport-years:** Airports whose TRAIN damaging-year prior `b0` lies in `[0.15, 0.85]` (excludes near-certain hubs `> 0.85` like `KDEN` and ultra-rare `< 0.15` fields).
   - **Small airports:** Airports below the TRAIN median total reports (`Q1 + Q2`, bottom 50% of the 248 eligible airports).
   - **Top-k Inspection Lift Curve:** For `k in {10, 25, 50, 75, 100, 150, 200}` airports per year, cumulative damaging airport-years caught vs `B0` prior & random.
5. **AI-3 Expected Damaging Count Model (`CountNet`):**
   - `HistGradientBoostingRegressor(loss="poisson")` tuned on rolling CV (`2016–2021`) predicting `E[n_damaging | x_{<=t-1}]`, exported as exact JSON trees for `< 1e-5` JS parity, with VALID split-conformal 90% prediction interval using Poisson-scaled residuals `r_i = |y_i - yhat_i| / sqrt(yhat_i + 0.5)`.

---

## 2. Ticket Execution Plan (AI-1..3, UI-1..7, G16..G20)

| Ticket | Solution Architecture | Verification Gate |
|---|---|---|
| **AI-1** | 45-feature catalog + 7-contender Model Arena (`ai/arena.py`) + pure-JS tree & blend evaluator (`docs/js/ai.js`) + honest Model Arena leaderboard inside Lab tab. | G16, G17, G18 (`< 1e-5`) |
| **AI-2** | 3-slice evaluation (All / Non-Trivial `[0.15, 0.85]` / Small `< median`) + Top-k Inspection Lift curve + Radar saturation context (rank among 248, surprise vs own history, lift vs prior, near-certain note). | G17 |
| **AI-3** | Poisson `HistGradientBoostingRegressor` (`CountNet`) + VALID 90% split-conformal interval, shown live on Radar & Simulator with S1 receipts. | G16, G18 (`< 1e-5`) |
| **UI-1** | Dock Mascot Finn cleanly inside the top navigation bar (desktop) / collapsible drawer (mobile) with non-overlapping popover; automated Playwright bounding-box overlap test across all 7 tabs at `390`, `768`, `1440` px. | G19 |
| **UI-2** | Mobile `<= 640px`: fixed bottom tab bar (5 tabs + `"More"` sheet), collapsible Filter Drawer button, KPIs immediately above the fold, `>= 44px` tap targets. | G8, G19 |
| **UI-3** | Full-screen Training Lab + **Model Arena**: interactive SVG/Canvas neural-network visualizer (layers, weight thickness & sign color, live activations for selected airport-year, live weight updates during training), TRAIN + VALID dual loss curve, live calibration mini-plot, `"Train 3 & Average"`. | G8, G19, G20 |
| **UI-4** | **"Murmuration" Persistent Canvas (`docs/js/murmuration.js`):** Data-driven flock (`1 bird = k reports` computed from bundle with S1 receipt), species color, amber damaging sparks, S2 unknown haze; morphs across Dashboard timeline (`1990–2026`), Radar US tile map (peels off sub-flock around selected airport), Simulator sliders, Lab network flow, Play/Verdict calm formation + **20s "Year Flight"** cinematic replay. Throwaway FPS spike built & measured first (`>= 30 fps` hard floor, `60 fps` target, adaptive particle count, Calm/reduced-motion static fallback). | G19, G20 |
| **UI-5** | Remove all `F1–F4` jargon chips across Dashboard & filters; replace with crisp inline SVG icons + accessible tooltips. | G8, G19 |
| **UI-6** | Beat the AI upgraded to true round-by-round arcade feel: 1 round card at a time, animated flip/reveal of ground truth, live streak counter & difficulty toggle (`Show airport` vs `Blind mode — hide airport name`), final scorecard only after Round 10, `try/catch` localStorage personal best. | G8, G20 |
| **UI-7** | Full Playwright audit of Simulator, Verdict, empty-filter state, 1-airport filter state, no-data year edge case, and `360–390px` mobile width. | G8, G19 |
| **VS Code Direct-Run** | `.vscode/settings.json` pinning `.venv\Scripts\python.exe`, `.vscode/launch.json` (press **F5** to launch StrikeSense directly in browser via `scripts/start_vscode_demo.py`), updated `.vscode/tasks.json` (`Ctrl+Shift+B` default starts demo immediately; plus build, preflight, full test tasks), `run_demo.bat`, `run_demo.sh`, updated `DEMO_SCRIPT.md` + offline 90-second rehearsal test! | G15, G19 |

---

## 3. Parallel Execution & Tournament Milestones
1. **Milestone 1 (Parallel):**
   - Build v4 Feature Engine + Model Arena + Poisson CountNet + Leakage Canaries (`tests/test_leakage_canaries.py`) + G18 `< 1e-5` Parity.
   - Build Murmuration throwaway FPS spike (`work/murmuration_spike/index.html`) and measure real FPS in Chromium Playwright (`>= 30 fps` gate).
2. **Milestone 2 (Dashboard Formation Tournament):**
   - Two parallel subagents (`B-v4-ribbon` vs `B-v4-cockpit`) build competing Murmuration + Instrument-Panel Dashboard formations on the new v4 `bundle.js` (with Year Flight, zero F1–F4 chips, mobile drawer, docked Finn).
   - Score via Playwright screenshots (`1440×900`, `768×1024`, `390×844`) + measured FPS + rubric (NEVER TEST numbers). Promote winner & log in `DECISIONS.md`.
3. **Milestone 3 (Full App Integration & UI Tickets):**
   - Ship upgraded Radar (AI-2 rank/surprise/lift + AI-3 Expected Damaging Count + conformal interval + Murmuration US tile map), Simulator (AI-3 count + Murmuration live sliders), Lab + Model Arena (UI-3 live network visualizer + Arena leaderboard + 3 slices + inspection lift), Play (UI-6), Mobile bottom bar + drawer (UI-2), Docked Finn (UI-1), Verdict & About (Before vs After & G16–G20).
4. **Milestone 4 (Adversarial Review + VS Code Direct-Run + Gates G1–G20 + Fresh Clone Preflight):**
   - Adversarial reviewer lists 10 weakest points -> fix top 5.
   - Run `tests/preflight.py` from a fresh local clone, run offline 90-second network-disabled rehearsal, capture 3-width screenshots, verify G1–G20 ALL PASS, commit locally on `strikesense-app`, and STOP for GitHub Gate.
