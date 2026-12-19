# StrikeSense PS08 (v4 "CRUSH" Edition) — Live Presenter Demo Script & Offline Rehearsal
**Team Infinity · ENVISION 2k26 · Zero-Network Offline Web Platform**

---

## Pre-Presentation Checklist (2 Minutes Before Stage)
1. Open the repo in VS Code (`C:\Users\Rocky\.gemini\antigravity\scratch\svpcet-datathon-2026`).
2. Run **`python tests/preflight.py`** (or VS Code `Terminal → Run Test Task`) → confirm **`GREEN`**.
3. Launch directly in VS Code:
   - Press **`F5`** (`StrikeSense: Run Live Demo`) OR **`Ctrl+Shift+B`** (`StrikeSense: Start Demo`), **OR**
   - Double-click **`run_demo.bat`** (Windows) / **`./run_demo.sh`** (macOS/Linux), **OR**
   - Double-click **`docs/index.html`** directly (`file://`, zero server, zero Wi-Fi).
4. Press **`P`** on any screen to open the **90-Second Presenter Mode Bar** (`Esc` to exit).
5. **Emergency Fallbacks:**
   - Slow projector GPU? Click **`Calm`** in the top-right bar to render a crisp static Murmuration frame immediately.
   - Cluttered filter state? Click **`Reset`** or press `F5` (`< 250 ms` load).
   - Port `8000` already busy? `scripts/start_vscode_demo.py` automatically picks the next free port on `127.0.0.1`.

---

## Version A — 90-Second Judge Sprint (Use Presenter Bar `P`)

### 0:00–0:20 · Dashboard & Year Flight (`#dash`)
- **Click:** Point to the 5 oversized KPI readouts above the fold (`343,557`, `9.8%`, `35.3%`, `425`, `25`), toggle **`Open Murmuration`**, and click **`Play Year Flight (20s)`** (let it fly past the 2020 dip for ~5 s, then click **`Chart Overlay`**). Click **`Receipts`** → click `35.3%` to show its live S1 Evidence Receipt → close popover.
- **Say:** *"StrikeSense runs 100% offline from four SHA-256 locked FAA files. Every bird in the persistent Murmuration canvas represents `k` real reports (`1 bird = 844` desktop / `1,970` mobile, shown live with its receipt). Haze tracks blank damage (**S2 Fog of the Unknown**), and **Year Flight** narrates 1990–2026 directly from computed cubes — `11.5x` report growth, damaging share drifting `21.8% → 5.6%`, and the 2020 dip."*

### 0:20–0:45 · Radar (`#radar?a=KDEN&y=2025`) — Champion + Rank + Expected Count
- **Click:** Click Step `2. Radar (KDEN)`. Point to the **`99.7%`** gauge, **`#5 / 248`** rank, **`-0.3 pp`** surprise vs own history, the **near-certain hub warning**, **`AI-3 Expected Damaging Strikes: 7.8 [3.4–12.2]`**, **S3 Time Machine** (`2025` Held-Out → `2026 Forecast` → `2015` In-Sample dashed warning), and **S4 Devil's Advocate**.
- **Say:** *"The Murmuration peels a sub-flock off around CO. On giant hubs like KDEN, yes/no saturates near `100%`, so we show **rank (`#5 / 248`)**, **surprise vs own history**, and **Poisson CountNet expected damaging strikes (`7.8`, 90% conformal range `3.4–12.2`)**. Notice the active model is **`B2_logreg_v4`** because our pre-registered CV rule refuses to hype a neural net unless it beats logistic regression."*

### 0:45–1:05 · Simulator (`#sim?a=KDEN`) & Model Arena + Lab (`#lab`)
- **Click:** Step `3. Simulator` (point to `ImpactNet`, dual-era observed rates, 2026 CountNet badge), then Step `4. Model Arena & Lab`: toggle **`Non-Trivial`** slice and click **`Train 1 Net`** (`< 1 s`!).
- **Say:** *"In the **Model Arena**, 7 contenders competed on 45 strictly `<= t-1` features with TEST (`2024–2025`) touched once after locking the champion. We report honestly: **tie with 45-feature logistic regression**, with **`HGB_v4`** reaching `0.8840` on single-shot TEST and clear gains on **Non-Trivial** and **Small** slices. Below, our live **Neural Lab** draws real weights and activations updating via Adam backpropagation right in your browser."*

### 1:05–1:30 · Play (`#play`), About (`#about`) & Verdict (`#verdict`)
- **Click:** Step `5. Play` (show **Blind Mode** + 1 round reveal), Step `6. About` (point to **`PARITY PASS` across `1,000` vectors <= `1.2e-8`**, **`Tests that catch cheating: 8 of 8`**), then Step `7. Verdict`.
- **Say:** *"1,000 browser-vs-Python parity checks pass to `10^-8`, **Break-It Mode** catches `8 of 8` tampered copies (including Champion and HGB tree leaf tampering), and **Verdict** gives judges a one-screen, receipt-backed summary with Copy/Print and full voluntary-reporting limitations. Decision support only, not a guarantee."*

---

## Offline Rehearsal Verification Log (Network Disabled)
- Verified via Playwright with ALL `http://` and `https://` requests aborted (`context.route("**/*", ...)` allowing `file://` & `data:` only):
  - All 7 tabs (`#dash` → `#radar` → `#sim` → `#lab` → `#play` → `#about` → `#verdict`) + Year Flight + Live Training + Receipt Popover execute with **0 console errors**, **0 page errors**, and **0 external requests blocked**.
