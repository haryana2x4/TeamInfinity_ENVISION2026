# Data Validation Report: the four uploaded wildlife files

Checked on the files exactly as uploaded. All numbers below were computed
from the files, not typed in.

## Verdict

| Question | Answer |
|---|---|
| Are the files valid and internally consistent? | **Yes** |
| Do they look AI-generated or fabricated? | **No evidence of it** (real FAA species codes, airport codes, and every total reconciles exactly) |
| Do they look like Kaggle data? | **Cannot tell from the files.** They carry no source, date or licence. You must state where you got them |
| Are they the FAA primary file? | **No.** They are an 8-column extract of it (see "What is missing") |
| Can they be the project's data? | **Yes, for a year-level project**, with the fixes listed below |
| Can they support seasonal analysis? | **No.** There is no month or date, only the year |

## Checks that passed

| Check | Result |
|---|---|
| `wildlife_strike_rows_1990_2026_csv.gz` opens cleanly | 354,556 rows, 8 columns, gzip integrity OK |
| `wildlife_strikes_by_year.csv` vs the rows | All 37 years: total matches exactly |
| Damaging counts per year | Match exactly when damaging = damage level `M`, `M?`, `S` or `D` |
| `wildlife_strikes_by_airport.csv` vs the rows | 456 airports: total, damaging, fatalities, first year, last year all match exactly |
| `wildlife_top_species.csv` vs the rows | All 12 species counts match exactly |
| 1990-2025 rows | 343,557 |
| Cross-check with FAA | The FAA says 22,372 strikes were submitted in 2024; the file has 22,370 (2 apart) |
| Cross-check with a third-party paper | A September 2026 FAA export is reported as 343,557 distinct reports for 1990-2025: the same number as this file |
| Species and airport codes | `species_id` and `species` map 1:1 (974 each); airport ids are 4-character ICAO-style for 99.6% of rows |

The three small CSVs are **fully derived from the rows file**. They add no
new information. Use them only as reconciliation checks.

## What is missing (important)

The rows file has only these columns: `incident_year, airport_id, airport,
state, damage_level, fatalities, species_id, species`.

- **No month or date.** Season, month and any "seasonal pattern" are impossible.
  The brief asks for seasonal patterns and a season filter, so this is the
  biggest gap.
- **No phase of flight, height, speed, time of day, weather, aircraft or text.**
  The brief's "contributing factors" can only come from airport history,
  species group and year.
- **No incident id.** Exact-duplicate rows cannot be told apart from real
  repeat strikes (see below).
- **No coordinates.** Maps need a second public source (OurAirports).

## Data problems found, and the decision for each

| # | Problem | Evidence | Decision |
|---|---|---|---|
| 1 | 204,534 "exact duplicate" rows | Rows have no id, so identical (year, airport, damage, species) rows are normal | **Do not drop them.** They are separate strikes |
| 2 | Unknown airport `ZZZZ` | 48,013 rows (13.5%), all with blank state | Keep for national totals; exclude from airport-level work |
| 3 | One row with blank `airport_id` | 1 row, airport name `KAMG` | Treat as unknown airport |
| 4 | Blank `damage_level` | 125,089 rows (35.3%); 19.7% in 1990, 49.3% in 2020, 33.9% in 2025 | Keep as **UNKNOWN**. It is **not** "no damage" |
| 5 | The meaning of "damaging" drifts | Damaging share fell from 17.5% (1990) to 3.7% (2025) while reports grew 11x; serious (S+D) strikes fell from 113 to 44 a year | Treat as reporting drift. Use time-ordered splits and say so in the report |
| 6 | `KDEN*` is a different airport | 92 rows, name "DENVER STAPLETON ARPT" (old Denver airport) vs `KDEN` "DENVER INTL AIRPORT" | **Do not merge.** Do not strip the `*` |
| 7 | Name variants for one id | `KESC`, `KTSO`; one name has ids `KPPO` and `T41` | Key on `airport_id` only |
| 8 | Foreign and territory airports | State codes include `FN`, Canadian provinces, `PR`, `VI`, `GU`, `MP`; 6 `FN` airports pass the 100-strike rule | Exclude `FN` airports from the model and rankings (US carriers' reports abroad are incomplete) |
| 9 | 39.6% of strikes have an unknown species | 140,471 rows named "Unknown bird..." | Keep; add an `unknown species` share as a data-quality feature |
| 10 | 2026 is a partial year | 10,999 rows | Never use as a label or in train/test |

## Modelling base rates (airport-year panel, 248 eligible airports)

Eligible = at least 100 reports in 2000-2021, known airport id, not `FN`.

| Split | Airport-years | At least one damaging strike | At least one serious (S/D) strike | Serious positives |
|---|---|---|---|---|
| Train 2000-2021 | 5,456 | 0.509 | 0.177 | 967 |
| Valid 2022-2023 | 496 | 0.585 | 0.062 | 31 |
| Test 2024-2025 | 496 | 0.605 | 0.036 | 18 |

Consequence: "serious strike" is a genuine rare-event target, but the test set
has only 18 positives, so every result needs confidence intervals and an
honest warning.

## File fingerprints (SHA-256)

```
wildlife_strike_rows_1990_2026_csv.gz   1466579 bytes
  dc01026bf2f1f8931b707c5437eb7dcad64fcd4ec79e069049f6ed122ab4b9e5
wildlife_strikes_by_airport.csv         23851 bytes
  8646ff4272a98148db0d642fdae116d4b661593940a05fabf497909fd868ac44
wildlife_strikes_by_year.csv            554 bytes
  4b489030f59829156bd0b4b4a19503762375b194aca9b481f7e466eb47833842
wildlife_top_species.csv                264 bytes
  92684a45bd87b6d7fbb6b533832d3e14c87540678bd980989b05c7ce45940cff
```

## What you must do before submitting

1. **Write down where the four files came from** (the exact URL or person).
   If the answer is Kaggle, do not use them. The prompt makes the notebook
   show a red "SOURCE NOT DECLARED" banner until you fill this in.
2. **Strongly recommended:** download the official FAA ZIP yourself from
   https://wildlife.faa.gov/ and upload it to your Drive. It has the month and
   the other fields, so you get seasonal analysis and can prove the extract is
   faithful. The prompt supports this as an optional upgrade.
3. Judges can only re-run your Colab if they can reach the data: share the
   Drive folder as "Anyone with the link: Viewer" (the prompt explains how).
