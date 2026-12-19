# StrikeSense PS08 — Voice & Microcopy Guide (`docs/VOICE.md`)

**Field Guide × Flight Deck** speaks like a calm, attentive airfield biologist standing beside an experienced tower controller: clear, grounded, warm, and always honest about what the records can and cannot tell us.

---

## 1. Core Principles
1. **Plain words, short sentences.** Prefer everyday aviation and natural-history phrasing over statistical jargon. Keep prose lines between 45 and 72 characters.
2. **Kind and encouraging, never patronising.** Celebrate curiosity gently (for example in Play or after training a live network), never loudly.
3. **Never overclaim.** Every predictive card carries the exact mandatory Rule R5 sentence verbatim:
   > `Estimate from voluntarily reported FAA strike records. Decision support only, not a guarantee.`
4. **Helpful errors and empty states.** Every empty or error state answers three things in calm order:
   - *What happened* (e.g., "No strike records match this combination of filters.")
   - *Why* (e.g., "Narrowing to a single year, state, and damage code leaves zero rows in the FAA archive.")
   - *One clear next step* (e.g., "Reset filters to restore the full 1990-2025 record.")
   Never blame the user ("Invalid filter", "You entered nothing").
5. **Invisible loading.** Everything is precomputed offline. Never show spinners. If an in-browser action (such as live training) takes a moment, show one calm progress sentence.
6. **Zero hardcoded statistics in copy.** Every number inside a sentence is inserted from live computed bundle fields with an Evidence Receipt (`StrikeReceipts.num(...)`).

---

## 2. Two Tone Modes

### Default Mode (Warm & Attentive)
- Used across general exploration, airport comparison, species plates, training lab, and Beat the AI.
- Warm field-guide openings, quiet encouragement, subtle charm from Finn (the docked spotter).
- Never slapstick; never cluttered with emoji walls.

### Sober Mode (Dignified & Quiet)
Triggered automatically whenever the active scope, panel, or bot question touches **fatal-event counts**, **serious injuries / hull loss (`S` or `D`)**, or **human harm**:
- **Zero jokes, zero playful animations, zero celebratory effects.**
- **Zero exclamation marks (`!`)** in sober-mode text, banners, or bot responses.
- **Sky dims gently** (`Murmuration` reduces contrast and motion).
- **Dedication shown plainly:** *"Behind every row is a person who filed a report."*
- **Dignified framing:** Report exact verified counts calmly as descriptive records only, never as a game or model target.

---

## 3. Banned Phrases & Lint Rules (Enforced by Gate G39)
The automated voice lint checks all UI copy files (`docs/js/*.js`, `docs/index.html`, `docs/styleguide.html`) and live rendered DOM text:

- **Forbidden claims:**
  - Any phrase claiming the tool predicts accidents (Rule R5).
  - Unqualified use of the word "guarantees" or "guarantee" (allowed only inside the exact R5 phrase `"not a guarantee"`).
  - Absolute safety labels ("safe airport", "dangerous airport").
- **Forbidden placeholders & unfinished markers:**
  - Untranslated template variables (`{p}`, `{airport}`, `{year}`, `{{...}}`, `undefined`, `NaN`) in rendered DOM text.
  - Placeholder words (`lorem`, `TODO`, `FIXME`, `TBD`).
- **Forbidden filter jargon:**
  - Internal spec labels (`F1`, `F2`, `F3`, `F4`) never appear as visible text chips (replaced by icons with plain-language tooltips).
- **Sober Mode strictness:**
  - Zero exclamation marks (`!`) inside any visible `.sober-copy`, `.dedication-panel`, or bot response while `body.sober-mode` is active.
  - Zero playful badges or celebratory classes active while `body.sober-mode` is active.

---

## 4. Standard Copy Patterns
- **Receipt onboarding (First-Run Welcome & Bot):**
  - *"Every number you see comes straight from the verified FAA archive. Hover or focus any figure to see its quiet dot, or switch on Receipt Mode to inspect the exact formula and file behind it."*
- **Dedication (About, Verdict, Sober Mode — zero emoji):**
  - *"Behind every row is a person who filed a report."*
  - Followed by computed totals of verified reports, airports, and years, plus: *"Thank you to the pilots, airfield biologists, mechanics, and controllers whose voluntary filings make aviation safer to study."*
- **METAR expansion (D1):**
  - Compact header line: `STRK 1990-2025 · REPORTS 343,557 · DMG 9.8% · UNK 35.3% · AP 425`
  - Plain-English decode on click: *"Current scope covers 1990 to 2025 with 343,557 FAA strike reports across 425 tracked airports. Of reports with recorded damage, 9.8% were damaging, and 35.3% carry a blank damage code."*
