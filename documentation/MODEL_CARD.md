# StrikeSense PS08 — Model Card (Generated Strictly By Code)
*Generated UTC: 2026-12-19 19:12:55 UTC · Seed: `42` · `ALLOW_ENRICHMENT = False`*

> **Honest Framing (Rule R5):** Estimate from voluntarily reported FAA strike records. Decision support only, not a guarantee.

---

## 1. Data Scope & Airport Count Reconciliation (Addendum A3)
- **Core Files Verified (4/4 SHA-256):** 1,491,248 bytes across 4 files (`354,556` strike rows, `1990–2025` complete + `2026` partial).
- **Airport Counts Explained:** AGG2 has 456 airports (>=50 total reports, excluding ZZZZ and closed KDEN*, including 32 Foreign 'FN' airports). The Dashboard ayd cube has 425 airports (>=50 reports, excluding ZZZZ and Foreign 'FN', keeping closed KDEN* distinct). RadarNet models 248 eligible airports (known, non-Foreign, >=100 reports in TRAIN 2000-2021).
- **No Cost / Repair Price Data (Addendum A2):** Damage refers strictly to recorded FAA damage level (`N`, `M`, `M?`, `S`, `D`, blank = `U`).

---

## 2. AI Model A — RadarNet (Airport-Year Reported Damaging Strike Risk)
- **Task:** Estimate probability that >= 1 damaging strike is **reported** at eligible airport X in year T using only 20 strictly past (<= T-1) features.
- **Selected Architecture (Expanding-Window CV 2016–2021):** 5-seed `MLPClassifier` with `hidden_layer_sizes=(64, 32)`, `alpha=0.001`, ReLU, TRAIN-only `StandardScaler`, VALID Platt calibration (`a=1.1809`, `b=0.3850`).
- **Plain Verdict vs B0 Airport Prior:** **Yes — clear gain:** RadarNet beats the airport-prior baseline B0 on TEST PR-AUC by `+0.0181` (95% airport-clustered CI `[+0.0042, +0.0350]`, entirely above 0).

### RadarNet vs Baselines (1,000 Airport-Clustered Bootstrap 95% CIs)
| Model | Split | PR-AUC [95% CI] | ROC-AUC [95% CI] | Brier | Log-Loss | ECE |
|---|---|---:|---:|---:|---:|---:|
| **RadarNet (5-MLP + Platt)** | VALID (2022–23) | **0.8524** [0.805884, 0.889887] | 0.7885 [0.745414, 0.831016] | 0.1831 | 0.5398 | 0.0376 |
| **RadarNet (5-MLP + Platt)** | **TEST (2024–25)** | **0.8770** [0.835232, 0.908197] | **0.8093** [0.76522, 0.845402] | **0.1726** | **0.5082** | **0.0467** |
| B0 Airport Prior | VALID (2022–23) | 0.8454 [0.799563, 0.8838] | 0.7845 [0.741727, 0.825771] | 0.1901 | 0.5956 | 0.0759 |
| B0 Airport Prior | TEST (2024–25) | 0.8589 [0.814851, 0.891953] | 0.7862 [0.736696, 0.826097] | 0.1908 | 0.5722 | 0.0960 |
| B2 Logistic (C=0.3) | TEST (2024–25) | 0.8777 [0.835536, 0.908423] | 0.8124 [0.767704, 0.848671] | 0.1768 | 0.5224 | 0.0734 |

- **Paired TEST Delta PR-AUC vs B2 Logistic:** `-0.0007` (95% CI `[-0.0057, +0.0049]`).
- **Split-Conformal 90% Audit (VALID `q=0.6392`):** TEST coverage **`90.7%`**, Confident single-answer calls **`58.9%`** (accuracy on confident calls `84.2%`), Toss-up calls **`41.1%`**.
- **5-Network AI Agreement:** Mean min-to-max spread on TEST = `0.0690`, correlation with `|error|` = `+0.518`.

### RadarNet Expanding-Window CV Grid (TRAIN 2016–2021)
| Hidden Layers | Alpha | Mean CV PR-AUC ± Std | Status |
|---|---:|---:|---|
| `(16,)` | `0.001` | 0.8187 ± 0.0309 |  |
| `(16,)` | `0.01` | 0.8188 ± 0.0310 |  |
| `(16,)` | `0.1` | 0.8181 ± 0.0319 |  |
| `(32, 16)` | `0.001` | 0.8199 ± 0.0285 |  |
| `(32, 16)` | `0.01` | 0.8199 ± 0.0289 |  |
| `(32, 16)` | `0.1` | 0.8198 ± 0.0291 |  |
| `(64, 32)` | `0.001` | 0.8254 ± 0.0308 | **SELECTED** |
| `(64, 32)` | `0.01` | 0.8249 ± 0.0314 |  |
| `(64, 32)` | `0.1` | 0.8242 ± 0.0309 |  |

### RadarNet Risk Bands on Held-Out TEST (2024–2025)
| Band | TEST Count (Share) | Mean Predicted p | Observed Rate [Wilson 95% CI] |
|---|---:|---:|---:|
| LOW (p < 0.33) | 58 (11.7%) | 0.281 | 0.190 [0.109, 0.309] |
| MODERATE (0.33 <= p < 0.67) | 249 (50.2%) | 0.480 | 0.470 [0.409, 0.532] |
| HIGH (p >= 0.67) | 189 (38.1%) | 0.882 | 0.910 [0.861, 0.943] |

### RadarNet TEST Permutation Importance by Feature Family
| Feature Family | Mean TEST PR-AUC Drop ± Std |
|---|---:|
| Recent history | +0.18225 ± 0.01798 |
| Long-run track record | +0.02286 ± 0.00607 |
| Report volume | +0.02062 ± 0.00627 |
| National context | +0.00007 ± 0.00018 |
| Data quality | -0.00051 ± 0.00103 |

### RadarNet TEST Slice Performance
| Slice Group | Slice | n | Base Rate | RadarNet PR-AUC | B0 PR-AUC | Brier |
|---|---|---:|---:|---:|---:|---:|
| volume_quartile | Q1 (Lowest) | 126 | 0.381 | 0.6062 | 0.5692 | 0.2072 |
| volume_quartile | Q2 | 122 | 0.467 | 0.5620 | 0.5712 | 0.2399 |
| volume_quartile | Q3 | 124 | 0.613 | 0.8147 | 0.7680 | 0.2031 |
| volume_quartile | Q4 (Highest) | 124 | 0.960 | 0.9802 | 0.9819 | 0.0407 |
| region_type | US | 486 | 0.611 | 0.8775 | 0.8597 | 0.1733 |
| region_type | US territory | 10 | 0.300 | 0.8095 | 0.7667 | 0.1358 |
| year | 2024 | 248 | 0.585 | 0.8612 | 0.8354 | 0.1764 |
| year | 2025 | 248 | 0.625 | 0.8929 | 0.8831 | 0.1688 |

---

## 3. AI Model B — ImpactNet (Strike-Level Recorded Damage Probability)
- **Task:** Given a strike by species S at airport X with recorded damage level, estimate probability it is recorded as damaging (`M`, `M?`, `S`, `D`).
- **Architecture:** 5-seed `MLPClassifier((16,), alpha=1e-3)` over 157 kept TRAIN species + `OTHER` + TRAIN-only smoothed `airport_te` & `ap_logn` + VALID Platt calibration (`a=0.9147`, `b=-0.2824`).

| Model | Split | PR-AUC [95% CI] | ROC-AUC [95% CI] | Brier | ECE |
|---|---|---:|---:|---:|---:|
| **ImpactNet (5-MLP + Platt)** | VALID (2022–23) | **0.3736** [0.338847, 0.410529] | 0.8204 [0.80528, 0.834228] | 0.0512 | 0.0038 |
| **ImpactNet (5-MLP + Platt)** | **TEST (2024–25)** | **0.3677** [0.335777, 0.398763] | **0.8259** [0.80834, 0.839652] | **0.0484** | **0.0055** |
| TRAIN Base Rate | TEST (2024–25) | 0.0635 [0.057309, 0.070273] | 0.5000 | 0.0597 | 0.0146 |
| Smoothed Species-Only | TEST (2024–25) | 0.3483 [0.31683, 0.377887] | 0.8049 | 0.0486 | 0.0072 |
| Logistic Regression | TEST (2024–25) | 0.3580 [0.326494, 0.388562] | 0.8234 | 0.0490 | 0.0081 |

- **PR-AUC Lift over TEST Base Rate (`0.0635`):** **`5.79x`**.
- **Species-Level TEST Calibration Gap (`23` species with >= 100 TEST rows):** **`0.0077`** (threshold `<= 0.02`).

---

## 4. Why Serious Damage (`S` / `D`) Is Descriptive Only (Section 1 & 6.7)
Among known-damage damaging strikes at known non-Foreign airports, the serious (`S` or `D`) share fell from **`16.76%`** (`n=5,741`, TRAIN `2010–2021`) to **`3.89%`** (`n=1,312`, TEST `2024–2025`), while serious share of all known-damage strikes fell from **`1.31%`** to **`0.25%`**. Because of this severe temporal coding drift, StrikeSense intentionally refrains from training a predictive serious-damage model and reports serious shares strictly as descriptive statistics with Wilson 95% intervals (`n >= 20`).

---

## 5. v4 Model Arena, Slice Report & Expected Damaging Count (AI-1, AI-2, AI-3)

> **Pre-registered Champion Rule (frozen before TEST): Score all contenders on 6-fold expanding-window rolling CV (2016–2021, 1,488 OOF rows) and VALID (2022–2023, 496 rows) with 1,000 airport-clustered bootstrap repeats. A complex contender (MLP_v4_rich, HGB_v4, or OOF-fitted Blend_v4) wins over logistic regression only if it achieves higher CV-OOF and VALID PR-AUC AND a paired 95% CI excluding zero vs B2_logreg_20 (and is tested separately vs B2_logreg_v4; if tied with logistic regression, ship the strongest browser-runnable model and report 'tie with logistic regression' honestly). TEST (2024–2025) is scored exactly once after the champion is locked.**

- **Frozen Champion (selected strictly from CV-OOF + VALID, zero TEST peeking):** **`B2_logreg_v4`** (Logistic Reg v4 (45 feats, C=0.03))
- **Honest Verdict vs Logistic Regression (Gate G17):** Tie with logistic regression — the 45-feature regularized logistic model matches or edges out nonlinear models on this 5,456-row panel, so we ship it honestly.

### Before (v3 20-Feature MLP) vs After (v4 45-Feature Champion `B2_logreg_v4`)
| Evaluation Split & Slice | Old v3 (`MLP_v3_20`) PR-AUC | New v4 (`B2_logreg_v4`) PR-AUC | Old ROC-AUC | New ROC-AUC | Old Brier | New Brier |
|---|---:|---:|---:|---:|---:|---:|
| VALID (2022–23) — All | 0.8524 | **0.8622** | 0.7885 | **0.7964** | 0.1831 | **0.1797** |
| TEST (2024–25) — All (`n=496`) | 0.8770 | **0.8808** | 0.8093 | **0.8165** | 0.1726 | **0.1698** |
| TEST (2024–25) — Non-Trivial (`b0 in [0.15, 0.85]`) | 0.7634 | **0.7698** | 0.7115 | **0.7216** | 0.2126 | **0.2100** |
| TEST (2024–25) — Small Airports (`< TRAIN median`) | 0.5731 | **0.5946** | 0.6843 | **0.7092** | 0.2233 | **0.2171** |

### Full Model Arena Leaderboard (CV-OOF `2016–2021`, VALID `2022–2023`, Frozen Single-Shot TEST `2024–2025`)
| Contender | CV PR-AUC | VALID PR-AUC | TEST All PR-AUC [95% CI] | TEST ROC | TEST Brier | Non-Trivial PR | Small PR |
|---|---:|---:|---:|---:|---:|---:|---:|
| B0 Airport Prior (TRAIN freq) | 0.8195 | 0.8454 | 0.8589 [0.818839, 0.895139] | 0.7862 | 0.1908 | 0.7258 | 0.5583 |
| B2 Logistic Reg (20 v3 feats) | 0.8239 | 0.8585 | 0.8777 [0.841024, 0.913815] | 0.8124 | 0.1768 | 0.7592 | 0.5870 |
| RadarNet v3 (5-MLP, 20 feats) | 0.8216 | 0.8524 | 0.8770 [0.839055, 0.9128] | 0.8093 | 0.1726 | 0.7634 | 0.5731 |
| **Logistic Reg v4 (45 feats, C=0.03) ★** | 0.8265 | 0.8622 | 0.8808 [0.842953, 0.915307] | 0.8165 | 0.1698 | 0.7698 | 0.5946 |
| RadarNet MLP v4 (5-MLP (64, 32), 45 feats) | 0.8212 | 0.8581 | 0.8795 [0.841342, 0.914358] | 0.8154 | 0.1703 | 0.7691 | 0.5719 |
| HistGB Trees v4 (monotone d=3, 45 feats) | 0.8239 | 0.8552 | 0.8840 [0.848659, 0.917035] | 0.8185 | 0.1707 | 0.7707 | 0.5863 |
| Calibrated Blend v4 (OOF-stacked MLP+HGB+LR) | 0.8268 | 0.8613 | 0.8811 [0.843189, 0.915754] | 0.8174 | 0.1695 | 0.7702 | 0.5940 |

### Top-k Airport Inspection Lift on Held-Out TEST (2024–2025)
| Inspection Budget | Champion Caught (Recall) | B0 Prior Caught | Extra vs B0 | Lift vs Random |
|---|---:|---:|---:|---:|
| Top 10 / yr (20 total) | 19 / 300 (6.3%) | 20 (6.7%) | -1 | 1.57x |
| Top 25 / yr (50 total) | 49 / 300 (16.3%) | 49 (16.3%) | +0 | 1.62x |
| Top 50 / yr (100 total) | 97 / 300 (32.3%) | 98 (32.7%) | -1 | 1.60x |
| Top 75 / yr (150 total) | 139 / 300 (46.3%) | 141 (47.0%) | -2 | 1.53x |
| Top 100 / yr (200 total) | 178 / 300 (59.3%) | 176 (58.7%) | +2 | 1.47x |
| Top 150 / yr (300 total) | 234 / 300 (78.0%) | 224 (74.7%) | +10 | 1.29x |
| Top 200 / yr (400 total) | 277 / 300 (92.3%) | 269 (89.7%) | +8 | 1.14x |

### AI-3 Expected Damaging Strike Count Model (`CountNet`, Champion: `poisson_hgb`)
- **CV-OOF Poisson Deviance:** `Poisson HGB = 1.2146` vs `Poisson GLM = 1.2148` (selected `poisson_hgb` strictly without TEST).
- **TEST (2024–2025) Count Scores:** Champion Deviance **`1.4096`**, MAE **`1.0932`**, RMSE **`1.7760`** (vs Prior Mean Deviance `1.2972`, Last-Year `7.9878`, Poisson HGB `1.4096`, Poisson GLM `1.2347`).
- **VALID 90% Split-Conformal Count Interval (`q=1.5240`):** TEST empirical coverage **`86.1%`** with mean interval width **`2.89`** damaging strikes.
