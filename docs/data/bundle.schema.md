# StrikeSense PS08 (v4 "CRUSH" Edition) — Data Bundle Schema (`docs/data/bundle.js`)

Format: `window.STRIKESENSE = { ... };` (classic `<script defer>` — works identically from `file://` and `http://127.0.0.1:8000` with zero network requests). Schema version: **`4.0-crush`**.

## Top-Level Keys
- `meta` — `schema_version`, `build_utc`, `seed`, `allow_enrichment` (`false`), `r5_statement`, `files[4]` (SHA-256 digests), `rows_total` (`354556`), `rows_1990_2025`, `rows_2026`, `airport_counts` (Addendum A3), `splits`, `forbidden_inputs`, `serious_drift`.
- `dict` — `states`, `groups[15]`, `damage["N","M","M?","S","D","U"]`, `eras`, `airports[]`, `species[974]`.
- `cubes` — `ysgd` (`[y,s,g,d,n,f]`, `37,646` cells), `ayd` (`[a,y,d,n,f]`, `28,335` cells), `aegd` (`[a,e,g,d,n]`, `19,938` cells).
- `radar` — v3 20-feature 5-MLP (`nets[5]`, `scaler`, `platt`, `bands`, `conformal`, `cv_grid`, `families`, `occlusion_families`), `rows` (includes `x_b64` [20 cols Float32], **`x_v4_b64` [45 cols Float32]**, **`b0`** TRAIN prior per row).
- `impact` — 157 kept species + `OTHER` + TRAIN-only `airport_te`, `nets[5]`, `platt`, `airport_species`.
- `arena` *(NEW in v4)* — `champion_rule`, `champion_key`, `champion_label`, `logreg_verdict`, `logreg_verdict_short`, `slice_meta`, `features_v4[45]`, `occlusion_families_v4[6]`, `scaler_v4`, `leaderboard[7]` (CV-OOF, VALID, frozen TEST across `all` / `nontrivial` / `small` + paired bootstrap CIs), `before_after`, `lift{valid, test}`, `champion_model` (`logreg_v4`, `mlp_v4`, `hgb_v4` with exact float64 `t` thresholds, `blend_v4`), and `count_model` (`champion_key`, `poisson_hgb`, `poisson_glm`, `metrics`).
- `metrics`, `training`, `game` (`rounds[496]` with `n_dmg` & `exp_cnt`), `stats`, `parity` (`200` RadarV3 + `200` Impact + **`400` ChampionV4/CountNet** + **`200` HGB Trees**), `prov` (`37` S1 Evidence Receipt keys), `mutations` (`8 of 8` S5 Break-It summary).
