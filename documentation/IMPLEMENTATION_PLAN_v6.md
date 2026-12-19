# StrikeSense PS08 — Implementation Plan v6 ("FIELD GUIDE x FLIGHT DECK")
**Team Infinity · ENVISION 2k26 · Local Branch: `strikesense-app`**

## 1. Objective & Invariants
Deliver one calm, warm, unmistakable visual identity uniting **Field Guide** (warm paper, ink typography, code-drawn SVG species plates with plumage tokens and non-color patterns) and **Flight Deck** (hairline instrument panels, METAR status line, ATC flight strips, sectional chart furniture).

### Unchanged Hard Invariants (R1–R8 & G1–G20)
- **Zero data or model changes:** `docs/data/bundle.js` remains byte-identical; no number, model weight, calibration parameter, or claim is altered.
- **Zero network requests (R3):** System font stacks only; all silhouettes, icons, compass rose, and patterns are hand-coded inline SVG.
- **Every number computed & receipted (R4 / G13 / G20):** All signature elements (D1 METAR, D2 Species Plates, D3 Flight Strips, D5 Dedication) use live bundle values wrapped in `StrikeReceipts.num(...)` with valid `bundle.prov` keys.
- **Size budgets (G10 / G15):** `docs/data/bundle.js <= 10 MB` (unchanged `5.55 MB`) and total `docs/ <= 14 MB` (QA screenshots stored as palette-optimized PNGs in `docs/qa/shots/`).
- **Git gate (R6):** Local commits on `strikesense-app` only; zero push until explicit `VERIFIED - PUSH TO https://github.com/haryana2x4/TeamInfinity_ENVISION2026`.

---

## 2. Design System Architecture
1. **`docs/css/tokens.css`** — Single source of truth for:
   - Two real-time-of-day themes sharing identical CSS custom property names:
     - **DAY `"Paper"`** (`[data-theme="day"]`): warm paper `#F6F2E9`, cream scrim `rgba(252,249,242,0.92)`, ink `#17212B`, two accents (Sectional Sky `#1B5E86`, Field Forest `#245E46`) + WCAG-AA risk scale.
     - **DUSK `"Night Shift"`** (`[data-theme="dusk"]`): deep blue-grey `#101924`, twilight scrim `rgba(20,30,43,0.90)`, crisp light `#F2F5F8`, two accents (Flight-Deck Teal `#4DB6AC`, Instrument Amber `#E6A23C`) + WCAG-AA risk scale.
   - Strict 6-size type scale (`12, 14, 16, 20, 28, 40 px`), 2 font weights (`400`, `700`), tabular numerals, 8 px spacing grid (`4, 8, 16, 24, 32, 40, 48 px`), consistent radii (`4, 8, 12, 999 px`), elevation ramp, z-index scale, 3 motion durations (`140ms`, `240ms`, `480ms`) and 2 easings.
   - Plumage-inspired species tokens (`--plumage-gulls`, `--plumage-waterfowl`, `--plumage-raptors`, etc.) for all 15 groups.
2. **`docs/js/icons.js`** — Unified 24 px stroke (`1.75px`) icon library + 15 code-drawn Field Guide SVG bird/wildlife silhouettes + non-color SVG fill patterns + Sectional Chart Compass Rose.
3. **`docs/styleguide.html`** — Offline `file://` living style guide rendering every component used in the app across all 8 states (`default`, `hover`, `focus`, `active`, `disabled`, `loading`, `empty`, `error`) in both Day & Dusk themes at 4 preview widths (`390`, `768`, `1024`, `1440 px`).
4. **`docs/VOICE.md`** — Microcopy & Sober Mode voice specification enforced by automated lint (`tests/test_v6_gates.py`).

---

## 3. Signature Elements (D1–D6) & Sober Mode
- **D1 METAR Line:** Compact monospace strip directly beneath the topbar logo (`STRK 1990-2025  REPORTS 343,557  DMG 9.8%  UNK 35.3%  AP 425`) with clickable S1 receipts and a tap-to-expand plain-language decode drawer.
- **D2 Species Plates:** Code-drawn SVG silhouette, species group name, plumage token + pattern swatch, damaging count, and inline SVG Wilson 95% CI range bar.
- **D3 Flight Strips & Strip Rack:** ATC-style horizontal strips with colored + lettered risk-band end tab, ICAO code, name, state, computed totals, and tiny yearly SVG sparkline. Compare mode docks up to 3 strips on a unified strip rack on Dashboard and Radar.
- **D4 Chart Furniture:** US tile map framed with sectional-chart grid ticks, code-drawn SVG compass rose, and sectional-style legend.
- **D5 Dedication:** Quiet, sincere panel on **About** and **Verdict** (and referenced in Sober Mode): *"Behind every row is a person who filed a report."* with computed verified totals of reports, airports, and years (no emoji).
- **D6 Care Layer & Sober Mode:** Warm, kind microcopy; helpful empty states (what happened, why, one next step); gentle first-run welcome explaining cleaner receipts and tour; automatic **Sober Mode** whenever filters, panels, or bot queries touch fatal-event reports, serious injuries (`S`/`D`), or human harm (dims sky, halts animations/jokes, strips exclamation marks, shows dedication line).

---

## 4. Migration Sequence
1. Capture **before** screenshots of all 7 tabs (`390`, `1024`, `1440 px`) to `docs/qa/shots/before/`.
2. Run **Design Tournament** (`work/tournament_v6/`) comparing two directions for Dashboard Header & Strip Rack (Direction A vs Direction B), score on the 6-criterion rubric, pick winner.
3. Build `docs/css/tokens.css`, `docs/css/base.css`, `docs/css/components.css`, `docs/css/screens.css`, `docs/js/icons.js`, and `docs/styleguide.html`.
4. Migrate **Shell, Topbar, METAR Line, Theme Switcher, Sky/Murmuration** (civil-twilight Day & Dusk palettes, focus dimming behind dense UI, worst-frame WCAG AA scrim).
5. Migrate **Dashboard** (one headline sentence, max 7 visible controls with `"More"` drawer, D2 Species Plates, D3 Flight Strips + Strip Rack, D4 Chart Furniture, cleaner hover-dot receipts, progressive disclosure on right dock).
6. Migrate **Radar** (ATC Flight Strip picker + 3-strip Compare Strip Rack, clean card anatomy, S3/S4 preserved).
7. Migrate **Simulator** (clean card anatomy, species silhouette plate, R5 box, Sober Mode trigger for serious-damage focus).
8. Migrate **Lab & Arena** (clean card anatomy, progressive disclosure for full leaderboard diagnostics).
9. Migrate **Play** (warm encouraging copy, soft celebrations respecting Calm & Sober modes).
10. Migrate **About** (D5 Dedication panel, progressive disclosure for dense verification tables, Sober Mode on serious-damage card).
11. Migrate **Verdict** (D5 Dedication panel, Sober Mode toggle/state for fatal/serious summary, clean copy/print).
12. Migrate **Bot / Finn** (`docs/js/mascot.js` — `aria-live="polite"`, receipt onboarding hint, interactive topic pills including Sober Mode human-harm response with zero jokes/exclamation marks).

---

## 5. Verification Gates (G1–G20 + G33–G40)
- **G1–G20:** Re-run full existing suites (`test_data.py`, `test_leakage.py`, `test_leakage_canaries.py`, `test_bundle.py`, `test_parity.py`, `test_mutations.py`, `test_e2e_playwright.py`, `test_ui_overlap_fps.py`, `preflight.py`).
- **G33 Contrast:** Automated WCAG AA script (`>= 4.5:1` normal, `>= 3.0:1` large/UI) across every visible text/control pair in Day & Dusk, tested against worst-case Murmuration frame luminance.
- **G34 Layout:** Automated Playwright checks at `390`, `768`, `1024`, `1440`, `1920 px` (0 horizontal overflow, 0 clipped text, 0 overlapping bounding boxes including bot dock, tap targets `>= 44 px`, 0 CLS when toggling filters).
- **G35 Visual Regression:** Before & after screenshots for every tab, key state, and both themes at `390`, `1024`, `1440 px` in `docs/qa/shots/`.
- **G36 Accessibility:** Keyboard-only tour across all 7 screens, visible focus ring, landmarks, ARIA labels, `aria-live` on bot, chart data tables available.
- **G37 Performance:** First paint, filter/interaction latency, measured FPS, bundle & `docs/` size reported.
- **G38 Style Guide Completeness:** Script confirms every component class in `docs/` appears in `docs/styleguide.html` and zero unused CSS rules remain.
- **G39 Voice Lint & Sober Mode Test:** Lint script verifies zero banned phrases, zero untranslated placeholders, R5 sentence present, zero `!` in Sober Mode; Playwright test verifies Sober Mode behavior on fatal/injury views & bot queries.
- **G40 Judge Panel + Adversarial Review:** 3 independent screenshot-only reviewer agents score every screen on 6 criteria (`clarity`, `cleanliness`, `warmth`, `originality`, `consistency`, `legibility`); adversarial reviewer hunts pixel/craft defects. Loop until every screen scores `>= 9/10` on every criterion.
