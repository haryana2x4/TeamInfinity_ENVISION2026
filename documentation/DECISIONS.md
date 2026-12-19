# StrikeSense PS08 — Architecture & Design Decisions Log

Every non-trivial technical, modelling, UI, and QA decision made during the `strikesense-app` build is recorded here with its rationale.

## D01 — Zero-CORS `file://` Architecture
- **Decision:** Serve `docs/data/bundle.js` via `<script src="data/bundle.js">` setting `window.STRIKESENSE`, use ordered classic `<script defer>` files (not ES modules), inline all SVG charts/icons/mascot, and run the Training Lab via `requestAnimationFrame` time-slicing (~12 ms chunks) on the main thread.
- **Rationale:** Browsers block `fetch()`, ES modules (`type="module"`), and `new Worker("js/...")` on `file://` URLs. Classic scripts + `window.STRIKESENSE` + time-sliced RAF guarantee identical behavior when double-clicking `docs/index.html` or serving over `127.0.0.1:8000`, with zero network requests (Rule R3).

## D02 — Exact R5 Phrase vs G7 Forbidden-Phrase Scanner
- **Decision:** Display the exact required R5 sentence verbatim (`"Estimate from voluntarily reported FAA strike records. Decision support only, not a guarantee."`) on Radar, Simulator, About, and Verdict. The G7 scanner flags `"predicts accidents"`, `"safe airport"`, `"dangerous airport"`, `"guarantees"`, and any occurrence of `"guarantee"` **not** immediately preceded by `"not a "`.
- **Rationale:** Satisfies Rule R5 verbatim while still catching any dishonest promise of a guarantee anywhere in `ai/` or `docs/`.

## D03 — Including Fatal-Incident Counts (`f`) Directly Inside `ysgd` and `ayd` Cubes
- **Decision:** Add a 6th column `f` (fatal-incident row count) to `cubes.ysgd` and 5th column `f` to `cubes.ayd`.
- **Rationale:** Ensures KPI #5 ("Fatal-event reports", descriptive only) updates instantaneously and matches pandas raw-row recomputation identically across all combinations of filters F1–F4 (Gate G11).

## D04 — Disjoint Occlusion Families vs Spec Section 7 Permutation Families
- **Decision:** Keep both the exact 5 Section 7 permutation-importance families (`Recent history`, `Long-run track record`, `Report volume`, `Data quality`, `National context`) for `MODEL_CARD.md` / `About` AND a clean disjoint 5-family partition (`Recent damaging`, `Recent report volume`, `Long-run track record`, `Data quality`, `National context`) for Radar's interactive Occlusion "Why" bars and S4 Devil's Advocate.
- **Rationale:** Disjoint occlusion families ensure every single one of the 20 inputs belongs to exactly one family without double-counting volume lags across overlapping groups when arguing for/against an estimate.

## D05 — Airport-Count Reconciliation Transparency (Addendum A3)
- **Decision:** Compute and expose all airport counts inside `bundle.meta.airport_counts` (`all_known_non_fn`, `agg2_file = 456`, `ayd_cube_ge50_non_fn`, `radar_eligible_2000_2021_ge100 = 248`, `impact_airports_train_ge50`) along with a code-generated explanation of why `AGG2` (`456`) differs from `ayd` (`>=50` non-Foreign) and `RadarNet` (`248`).
- **Rationale:** Directly answers Addendum A3 and prevents judge confusion over differing airport counts across views.

## D06 — S5 Break-It Mode Clean Integration
- **Decision:** `tests/test_mutations.py` runs mutation tests strictly on temporary in-memory/temp-directory copies of `bundle.js` (never modifying the real bundle!), writes `work/mutations_summary.json`, and `ai/export_web.py` embeds the computed summary into `bundle.mutations` so the About screen displays `"Tests that catch cheating: x of N"` purely from computed results.
- **Rationale:** Keeps S5 100% honest, deterministic, and non-destructive.

## D07 — Dashboard Design Tournament Verdict (`B-alpha` vs `B-beta`)
- **Rubric Scores (1–10 per criterion, evaluated via Playwright desktop `1440×900` + mobile `390×844` screenshots & measured timings — NEVER TEST-set numbers):**

| Criterion | `B-alpha` (Classic Cockpit Sidebar) | `B-beta` (Full-Width Command Ribbon) | Evidence |
|---|---:|---:|---|
| Clarity | 8.2 | **9.5** | `B-beta` puts Ribbon + 5 KPIs + 2/3 Trend + Priorities above the fold with zero sidebar squeeze. |
| Insight Density | 8.8 | **9.4** | `B-beta`: 239 S1 receipts, 3×2 Insight Bento, `"Compare Top 3"`, full-width Leaderboard pills. |
| Speed | 8.4 | **9.8** | `B-beta`: `157.1 ms` first paint, `2.1 ms` filter vs `B-alpha`: `201.9 ms` / `188.9 ms`. |
| Accessibility | 9.0 | **9.3** | Both `0 px` horizontal overflow (desktop & mobile), `0` console/network errors, table toggles. |
| Delight | 8.6 | **9.6** | `B-beta`: gradient Trend bars, glowing `2020 dip`, S2 progress bar, proportional State Tile Map. |
| **Total (/ 50)** | **43.0** | **47.6 (WINNER)** | **`B-beta` promoted to `docs/js/dashboard.js`.** |

- **Borrowed from Runner-Up `B-alpha`:** Added inline damaging `%` readouts right inside each US State tile (for instant glanceability without hovering) and widened the leaderboard search input (`340px`) + bottom clearance (`76px`) so Finn never overlaps bottom card copy.
