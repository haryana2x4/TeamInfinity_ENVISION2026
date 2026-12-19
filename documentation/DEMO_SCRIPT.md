# StrikeSense PS08 — Live Presenter Demo Script & Offline Checklist
**Team Infinity · ENVISION 2k26 · Zero-Network Offline Web Platform**

---

## Pre-Presentation Checklist (2 Minutes Before Demo)
1. Open terminal in repo root and run: `python tests/preflight.py` → confirm **`GREEN`**.
2. Launch the app by double-clicking **`run_demo.bat`** (Windows) or **`./run_demo.sh`** (macOS/Linux), OR double-click **`docs/index.html`** directly (works 100% from `file://`, zero internet needed).
3. Press **`P`** on the keyboard to open the **90-Second Presenter Mode Bar** along the bottom (press **`Esc`** to hide anytime).
4. **Emergency Fallbacks (if anything looks slow or strange):**
   - Laptop fan/GPU sluggish? Click **`Calm`** in the top-right bar to freeze the animated sky canvas immediately.
   - Browser state cluttered after practice? Press `F5` (or click **`Reset`** on Dashboard) — takes `< 200 ms`.
   - Need local HTTP URL instead of `file://`? Run VS Code task **`StrikeSense: serve docs`** (`python -m http.server 8000 --bind 127.0.0.1 --directory docs`) and open `http://127.0.0.1:8000`.

---

## Version A — 90-Second Judge Sprint (Use Presenter Bar `P`)

### 0:00–0:20 · Dashboard (`#dash`) — Story, Drift, S1 Receipts & S2 Fog
- **Click:** Point to the 5 KPI cards (`343,557` complete-year reports, `9.8%` damaging share of known, `35.3%` unknown damage), click **`Receipt Mode`**, click any blue-outlined number (e.g., `35.3%`), then close popover and click **`TX`** on the State Tile Map → click **`Reset`**.
- **Say:** *"StrikeSense runs 100% offline in the browser on 4 SHA-256 verified FAA files with zero external enrichment. Notice two honesty-first design ideas: **S2 Fog of the Unknown** sets sky haze density directly from the `35.3%` blank-damage share, and **S1 Evidence Receipts** let you click any number to inspect its exact bundle field, Python function, denominator, and formula. Reports grew `11.5x` from 1990 to 2025 while recorded damaging share fell `21.8% -> 5.6%`, so eras are never compared blindly."*

### 0:20–0:45 · Radar (`#radar?a=KDEN&y=2025`) — Live RadarNet, S3 Time Machine & S4 Devil's Advocate
- **Click:** Click Step `2. Radar (KDEN)` in Presenter Bar; drag the **S3 Time Machine** slider from `2025` (Held-Out) → `2026 Forecast` → `2015` (In-Sample dashed warning), then back to `2025`; point to **S4 Devil's Advocate**.
- **Say:** *"Five real ReLU neural networks run directly in JavaScript (`0.14 ms` inference, matching Python within `1.1e-6`). We show calibrated probability, 90% split-conformal confidence (`Confident` vs `Toss-up`), 5-network agreement spread, live feature-family occlusion, and **S4 Devil's Advocate**, where every estimate argues against itself. Scrubbing **S3 Time Machine** strictly separates held-out backtests (`2022–2025`) from in-sample years (`2000–2021`) and the labelled `2026` forecast. Entering an ineligible airport returns `INSUFFICIENT HISTORY`—no fake number."*

### 0:45–1:05 · Simulator (`#sim?a=KDEN`) & Training Lab (`#lab`)
- **Click:** Click Step `3. Simulator` (show Canada goose or Unknown bird - large vs small, dual-era observed rates, Species vs Airport effect), then click Step `4. Lab` and press **`Train Again (1 Net)`** (~1 second!).
- **Say:** *"Our second neural network, **ImpactNet**, estimates recorded damage probability if a strike occurs (`5.79x` PR-AUC lift over base rate, `0.0077` species calibration gap) and separates species effect from airport effect. And in **Training Lab**, you can literally watch Adam backpropagation train a 20-32-16-1 neural net live on the real TRAIN rows in under 1 second."*

### 1:05–1:30 · About (`#about`) & Verdict (`#verdict`) — Proof & Honest Limits
- **Click:** Click Step `6. About` (point to **`PARITY PASS`**, **`Tests that catch cheating: 6 of 6`**, and SHA-256 table), then click Step `7. Verdict`.
- **Say:** *"On About, the browser proves 400-vector JS/Python parity live and reports **S5 Break-It Mode** (`6 of 6` deliberate mutations caught on temporary copies). Finally, **Verdict** summarizes our computed findings, what the AI clearly adds over baselines (`+0.0181` PR-AUC vs B0 with 95% CI > 0), what we cannot claim (no month/season, no traffic/weather, no cost field, serious-damage drift), and lets judges copy or print the conclusion. Decision support only, never a guarantee."*

---

## Version B — 3-Minute Deep Dive Walkthrough
Follow the same 7-step route with extra depth at each stop:
1. **Dashboard (45 s):** Toggle `+2026 Partial` (`343,557 -> 354,556`), click **`More Filters`** to show multi-state/species/damage chips + `Season: N/A (no month)` info chip, switch Trend to **`View as Table`**, click **`Compare Top 3`** on the Wilson-ranked Airport Leaderboard (`KVRB`, `KAPF`, `KORL` with `n >= 100`), and expand `"How computed"` on Insight `I2` (Era Drift).
2. **Radar (40 s):** Demo `KDEN` (HIGH), `KABQ` (MODERATE), `KLCK` (LOW), nudge the approximate **What-If** sliders (`n_l1`, `d_l1`) to watch the gauge & sky respond live, and test an ineligible airport to trigger `INSUFFICIENT HISTORY`.
3. **Simulator (30 s):** Search `Unknown bird - large` vs `Unknown bird - small` at `KDEN` to highlight body-mass severity, show the 8 nearest-frequency species ranked bars, and note the descriptive serious-damage Wilson 95% CI.
4. **Training Lab + Beat the AI (30 s):** Run **`Train 3 & Average`** in Lab or play 2 rounds of **Beat the AI** (`#play`) against unseen 2024–2025 TEST outcomes.
5. **About + Verdict (35 s):** Walk through the expanding-window CV grid (`2016–2021`), 1,000-rep airport-clustered bootstrap CIs, serious-damage drift proof (`16.76% -> 3.89%`), `PARITY PASS`, `6 of 6` S5 Break-It Mode mutations, and Verdict's `Copy as Text`.
