# StrikeSense Data Bundle Contract (`docs/data/bundle.js`)
**Schema Version:** `3.0-signature` · **Transport:** Global JS object `window.STRIKESENSE = { ... };` (100% `file://` safe, zero `fetch()`).
**Size Budget:** `docs/data/bundle.js <= 10 MB`; total `docs/ <= 14 MB`.
**Numeric Precision:** Floats rounded to 6 significant digits; dense feature matrices packed as Base64 little-endian `Float32Array` (`x_b64`), decoded in `docs/js/ai.js`.

---

## Top-Level Keys

| Key | Type | Produced By | Purpose |
|---|---|---|---|
| `meta` | Object | `ai/export_web.py` | Build UTC timestamp, seed, `allow_enrichment` (`false`), SHA-256 file audit table, row counts, airport-count reconciliation (Addendum A3), split definitions, forbidden inputs, serious-damage drift summary. |
| `dict` | Object | `ai/cubes.py`, `ai/train_impact.py` | Lookup dictionaries: `states[]`, `state_regions[]`, `groups[]`, `damage["N","M","M?","S","D","U"]`, `eras["1990-2009","2010-2025"]`, `airports[{id,name,state,region,eligible,n_all,n_2026,n_2026_dmg,unkd_share,unks_share,first_y,last_y}]`, `species[{id,name,group_idx,n_train,obs_train,n_recent,obs_recent,n_all,n_dmg,n_ser,n_known,kept,kept_idx}]`. |
| `cubes` | Object | `ai/cubes.py` | Compact integer-indexed flat row arrays for instant (<50 ms) client-side filtering & Wilson CIs. |
| `radar` | Object | `ai/train_radar.py` | RadarNet 20-feature metadata, TRAIN StandardScaler, 5 MLP weights, VALID Platt `{a,b}`, risk band cutoffs, split-conformal `{alpha,q}`, 248 eligible indices, packed `248 × 27` (`2000–2026`) raw-log feature rows, expanding CV grid, and 5 feature-family index map. |
| `impact` | Object | `ai/train_impact.py` | ImpactNet kept species list, `other_index`, TRAIN-only `airport_te` & `ap_logn`, `m0`, `smoothing`, 5 MLP weights, VALID Platt `{a,b}`, plus per-airport top observed species frequency lookup (`airport_species`) for Simulator's 8-nearest-frequency comparison. |
| `metrics` | Object | `ai/evaluate.py` | Complete VALID & TEST metrics (PR-AUC, ROC-AUC, Brier, log-loss, ECE, 95% airport-clustered 1,000-rep bootstrap CIs, reliability curves, band tables, RadarNet slices, permutation importance by family, conformal audit, and all baselines). |
| `training` | Object | `ai/train_radar.py`, `ai/train_impact.py` | Per-seed `loss[]` and `val[]` learning curves for both 5-network ensembles. |
| `game` | Object | `ai/export_web.py` | Beat the AI rounds pool drawn strictly from the 496 held-out TEST (`2024–2025`) airport-years: `[{a, year, prev:[[n,d]x3], y, p}]`. |
| `stats` | Object | `ai/cubes.py` | Precomputed national annual drift series (`1990–2026`), airport concentration (`1%/5%/10%`), descriptive fatalities summary (never used in `X`), species & species-group hazard tables (including descriptive serious-damage Wilson 95% CIs for `n >= 20`). |
| `parity` | Object | `ai/parity_vectors.py` | 200 deterministic sample vectors + Python Platt-calibrated probabilities for RadarNet and 200 for ImpactNet (verified `max_abs_diff <= 1e-4` in JS & Node). |
| `prov` | Object | `ai/export_web.py` | **S1 Evidence Receipts Provenance Map** — maps every `data-prov="<key>"` family in the DOM to `{field, module, function, denominator, formula}` so every displayed number shows its exact source and math. |
| `mutations` | Object | `tests/test_mutations.py` -> `ai/export_web.py` | **S5 Break-It Mode** computed mutation test ledger: `{caught, total, cases:[{id, target, mutation, caught, caught_by}]}`. |

---

## Detailed Sub-Schemas

### 1. `meta`
```json
{
  "schema_version": "3.0-signature",
  "build_utc": "ISO-8601 UTC",
  "seed": 42,
  "allow_enrichment": false,
  "files": [{"key": "ROWS|AGG1|AGG2|AGG3", "name": "...", "role": "...", "bytes": 0, "sha256": "..."}],
  "rows_total": 354556,
  "rows_1990_2025": 343557,
  "rows_2026": 10999,
  "years": [1990, 2025],
  "partial_year": 2026,
  "airport_counts": {
    "all_known_non_fn": 0,
    "agg2_file": 456,
    "ayd_cube_ge50_non_fn": 0,
    "radar_eligible_2000_2021_ge100": 248,
    "impact_airports_train_ge50": 0,
    "explanation": "Computed explanation of AGG2 vs ayd vs eligible differences (A3)"
  },
  "splits": {
    "radar": {"train": [2000, 2021, 5456], "valid": [2022, 2023, 496], "test": [2024, 2025, 496], "forecast": 2026},
    "impact": {"train": [2010, 2021, 73566], "valid": [2022, 2023, 15991], "test": [2024, 2025, 20667]}
  },
  "forbidden_inputs": ["incident_year", "year", "fatalities", "damage_level_t", "same_year_counts"],
  "serious_drift": {
    "train_2010_2021_serious_of_damaging": 0.0,
    "test_2024_2025_serious_of_damaging": 0.0,
    "train_2010_2021_serious_of_known": 0.0,
    "test_2024_2025_serious_of_known": 0.0
  }
}
```

### 2. `cubes` (Flat Strided Integer Arrays for Speed & Compactness)
Damage code indices are fixed: `0="N"`, `1="M"`, `2="M?"`, `3="S"`, `4="D"`, `5="U"` (blank).
Damaging indices = `{1, 2, 3, 4}`; Known-damage indices = `{0, 1, 2, 3, 4}`; Serious indices = `{3, 4}`.
- `cubes.ysgd`: `{ cols: ["y","s","g","d","n","f"], data: [y0,s0,g0,d0,n0,f0, ...] }` — stride 6 (`y`=calendar year 1990–2026, `s`=state index including `"Unknown"` and `"FN"`, `g`=species group index, `d`=damage index `0..5`, `n`=strike count, `f`=fatal-incident row count for that cell). Covers ALL 354,556 rows so every national & state KPI reconciles 100% with pandas!
- `cubes.ayd`: `{ cols: ["a","y","d","n","f"], data: [...] }` — stride 5 (`a`=airport index into `dict.airports` for non-FN known airports with `>= 50` total reports, `y`=1990–2026, `d`=0..5, `n`=count, `f`=fatal-incident count).
- `cubes.aegd`: `{ cols: ["a","e","g","d","n"], data: [...] }` — stride 5 (`a`=airport index for `>= 50`-report non-FN airports, `e`=era index `0` for `1990-2009`, `1` for `2010-2025`, `2` for `2026 partial`, `g`=species group index, `d`=0..5, `n`=count).
- `cubes.y_ap_distinct`: `{ year_str: count }` + `cubes.ys_ap_distinct`: optional exact distinct non-FN known reporting airport count per `(year)` for national KPI reconciliation (and `ayd` distinct counts for airport-cube views, clearly labelled with denominator!).

### 3. `radar`
- `features`: ordered 20 feature names:
  `["n_l1","n_l2","n_l3","d_l1","d_l2","d_l3","s_l1","s_l2","s_l3","dshare_l1","n_r3","n_r5","d_r3","d_r5","exp_dyr","exp_n","unkd_l1","unks_l1","nat_n_l1","nat_d_l1"]`
- `log1p_indices`: `[0,1,2,3,4,5,6,7,8,10,11,12,13,15,18]` (every count-valued feature)
- `scaler`: `{ mean: [20], std: [20] }` (TRAIN-only)
- `nets`: 5 objects `{ W: [2D arrays], b: [1D arrays] }` (ReLU hidden layers, sigmoid output)
- `platt`: `{ a, b }` (VALID-only)
- `bands`: `[t_low, t_high]` (default `[0.33, 0.67]`, verified monotone & >=3% share on VALID)
- `conformal`: `{ alpha: 0.10, q }` (VALID-only)
- `eligible`: array of airport indices `a` (length 248)
- `rows`: `{ n_rows, n_feats: 20, a: [...], year: [...], split: [...], label: [...], n_rep: [...], n_dmg: [...], x_b64: "..." }`
  - `split`: `0=TRAIN (2000–2021)`, `1=VALID (2022–2023)`, `2=TEST (2024–2025)`, `3=FORECAST (2026)`
  - `label`: `0` or `1` for `2000–2025`, `-1` for `2026`
  - `x_b64`: Base64 Float32Array of length `n_rows * 20` storing **post-log1p, pre-scaler** features (so JS applies `(x - mean)/std` cleanly, and What-If sliders can transform `Math.log1p(v)` directly!).
- `cv_grid`: `[{ hidden, alpha, mean_pr_auc, std_pr_auc, fold_scores, selected }]`
- `families`:
  ```json
  {
    "Recent history": [0,1,2,3,4,5,6,7,8,9,10,11,12,13],
    "Long-run track record": [14,15],
    "Report volume": [0,1,2,10,11,15],
    "Data quality": [16,17],
    "National context": [18,19]
  }
  ```
  Plus disjoint occlusion family partition (`occlusion_families`) for S4 & Why bars:
  `{"Recent damaging (lags & rolling)": [3,4,5,6,7,8,9,12,13], "Recent report volume": [0,1,2,10,11], "Long-run track record": [14,15], "Data quality (unknowns)": [16,17], "National context": [18,19]}`.

### 4. `impact`
- `species_kept`: array of kept `species_id` strings (`>= 30` TRAIN rows; expect 157)
- `other_index`: `len(species_kept)` (index of `OTHER` one-hot column)
- `input_dim`: `len(species_kept) + 1 + 2` (`one-hot + [airport_te, ap_logn]`)
- `m0`, `smoothing` (`20.0`), `mean_airport_te`, `mean_ap_logn` (TRAIN means for Species-vs-Airport effect decomposition!)
- `airport_te`: `{ "<a_idx>": [te, ap_logn, n_train_known] }` for airports with `>= 50` TRAIN rows (plus fallback `[m0, 0.0, 0]` for `"Other airport"`).
- `nets`: 5 MLPs `{ W: [W0, W1], b: [b0, b1] }`
- `platt`: `{ a, b }` (VALID-only)
- `airport_species`: `{ "<a_idx>": [[sp_idx, n_all, n_dmg, n_known], ...] }` (top species frequencies at each eligible ImpactNet airport so Simulator can find the 8 species with the nearest observed frequency at that airport cleanly in JS!).

### 5. `prov` (S1 Evidence Receipts Map)
Every rendered numeric element carries `data-prov="<prov_key>"` and optional `data-denom="<computed_denom>"` / `data-scope="<scope>"`.
Each entry in `bundle.prov[prov_key]` has:
```json
{
  "field": "cubes.ysgd -> sum(n)",
  "module": "ai/cubes.py -> docs/js/stats.js",
  "function": "build_cubes() / aggregateDashboard()",
  "denominator": "Filtered rows (dynamic) or fixed integer",
  "formula": "Plain-language exact formula"
}
```
Gate **G13** walks every visible element containing digits in the rendered DOM (excluding layout labels like axis ticks/years when inside receipt-tagged containers or tagging those too) and asserts that every displayed data number resolves to a valid `bundle.prov` receipt!
