/* ==========================================================================
   StrikeSense PS08 (v4 CRUSH Edition) — Dashboard Screen
   Designer D-beta: "Asymmetric Flight-Deck Cockpit"
   Instrument-panel hairlines, aviation-cyan + amber signals, KPI-first
   hierarchy, open Murmuration sky viewport, zero filter jargon chips,
   zero hardcoded stats, every number wrapped in StrikeReceipts.num(...).
   ========================================================================== */
(function (root) {
  "use strict";

  /* LAYOUT CONSTANT, NOT DATA — Damaging-share color ramp (>= 4.5:1 contrast with white text) */
  var STATE_COLOR_STEPS = [
    { max: 0.08, bg: "#0D6E59", label: "Lower" },
    { max: 0.13, bg: "#1B6293", label: "Mid-Low" },
    { max: 0.18, bg: "#9A5D00", label: "Elevated" },
    { max: 1.01, bg: "#B33E00", label: "Higher" },
  ];

  /* LAYOUT CONSTANT, NOT DATA — Okabe-Ito severity code colors */
  var DMG_COLORS = {
    N: "#009E73",
    M: "#F0E442",
    "M?": "#E69F00",
    S: "#D55E00",
    D: "#CC79A7",
    U: "#7C92B0",
  };

  /* LAYOUT CONSTANT, NOT DATA — Minimum known-damage sample thresholds for Wilson ranking */
  var DEFAULT_MIN_KNOWN = 100;
  var SPECIES_MIN_KNOWN = 20;

  /* LAYOUT CONSTANT, NOT DATA — Calculation methodology notes (zero typed-in stats) */
  var TAKEAWAY_FORMULAS = {
    T1: "Aggregated live from the year-state-species-damage cube under active filters. Recorded-damage share = known / reports; damaging share = damaging / known (blank U rows excluded from denominator).",
    T2: "Compares earliest vs latest complete calendar year with matching rows in the active trend series. Fold change = end reports / start reports; damaging share = damaging / known per year.",
    T3: "Ranks wildlife species groups by recorded damaging count (excluding Unknown bird unless it is the only matching group) and computes binomial 95% Wilson confidence intervals over known-damage strikes.",
    T4: "Ranks US states and territories by damaging count and by binomial 95% Wilson lower bound among states meeting the minimum known-damage sample floor.",
    T5: "Measures three completeness limits directly in the filtered cube: unknown-airport/blank-state share (ZZZZ), blank/unknown-damage share (U), and Unknown bird species share.",
    T6: "Identifies the tracked airport with the highest 95% Wilson lower bound among airports meeting the minimum known-damage floor (responds to year, state, and damage filters; species group filter not applied).",
  };

  /* LAYOUT CONSTANT, NOT DATA — Crisp inline aviation SVG micro-icons */
  var ICONS = {
    year: '<svg class="fd-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="3" width="12" height="11" rx="2" stroke="currentColor" stroke-width="1.4"/><line x1="2" y1="6.5" x2="14" y2="6.5" stroke="currentColor" stroke-width="1.3"/><line x1="5.5" y1="1.5" x2="5.5" y2="4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><line x1="10.5" y1="1.5" x2="10.5" y2="4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    state: '<svg class="fd-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 14.2C8 14.2 12.5 10.1 12.5 6.4C12.5 3.9 10.5 2 8 2C5.5 2 3.5 3.9 3.5 6.4C3.5 10.1 8 14.2 8 14.2Z" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="6.3" r="1.6" stroke="currentColor" stroke-width="1.3"/></svg>',
    species: '<svg class="fd-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13.5 2.5C9.4 2.7 5.8 5.2 4.1 9.1L2.5 13.5L6.9 11.9C10.8 10.2 13.3 6.6 13.5 2.5Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M2.5 13.5L9.2 6.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    damage: '<svg class="fd-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.8L13 3.8V7.6C13 10.8 10.8 13.1 8 14.2C5.2 13.1 3 10.8 3 7.6V3.8L8 1.8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    play: '<svg class="fd-ico-md" viewBox="0 0 16 16" fill="none" aria-hidden="true"><polygon points="4,2.5 13.5,8 4,13.5" fill="currentColor"/></svg>',
    stop: '<svg class="fd-ico-md" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor"/></svg>',
    sliders: '<svg class="fd-ico-md" viewBox="0 0 16 16" fill="none" aria-hidden="true"><line x1="2" y1="4.5" x2="14" y2="4.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="5.5" cy="4.5" r="1.7" fill="#071122" stroke="currentColor" stroke-width="1.4"/><line x1="2" y1="11.5" x2="14" y2="11.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="10.5" cy="11.5" r="1.7" fill="#071122" stroke="currentColor" stroke-width="1.4"/></svg>',
    chart: '<svg class="fd-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="8" width="2.6" height="6" rx="0.6" fill="currentColor"/><rect x="6.7" y="4.5" width="2.6" height="9.5" rx="0.6" fill="currentColor"/><rect x="11.4" y="2" width="2.6" height="12" rx="0.6" fill="currentColor"/></svg>',
    sky: '<svg class="fd-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M1.8 9.2C4.2 5.4 6.8 6.8 8 8.3C9.2 6.2 11.8 5.2 14.2 7.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M3.5 12.2C5.2 10.2 7 11 8 11.8C9 10.6 10.8 10 12.5 11.2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity="0.72"/></svg>',
    table: '<svg class="fd-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="1.5" stroke="currentColor" stroke-width="1.3"/><line x1="2" y1="6.2" x2="14" y2="6.2" stroke="currentColor" stroke-width="1.2"/><line x1="2" y1="9.8" x2="14" y2="9.8" stroke="currentColor" stroke-width="1.2"/><line x1="6.5" y1="6.2" x2="6.5" y2="13.5" stroke="currentColor" stroke-width="1.2"/></svg>',
    info: '<svg class="fd-ico" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.35"/><line x1="8" y1="7" x2="8" y2="11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="8" cy="4.7" r="0.85" fill="currentColor"/></svg>',
  };

  /* Ephemeral UI state persisted cleanly across re-renders */
  var ui = {
    drawerOpen: false,
    drawerStateTab: "US",
    drawerStateQuery: "",
    apSearchQuery: "",
    apSearchOpen: false,
    tableSearch: "",
    tableShowAll: false,
    openHowId: null,
    seasonInfoOpen: false,
    inspectedStateIdx: null,
    emptyVariant: 0,
    stageMode: "chart", // "chart" | "murmuration" | "table"
    flightPlaying: false,
    flightSnap: null,
    flightCalmNote: false,
    scrubYear: null,
  };

  var cachedFlightBundleRef = null;
  var cachedFlightMeta = null;

  /* Inject D-beta Flight-Deck Cockpit CSS cleanly via <style id="dash-v4-style"> */
  function injectStylesOnce() {
    var css = [
      /* Flight-Deck Root & Open Sky Breathing Rhythm */
      ".fd-deck { display: flex; flex-direction: column; gap: 18px; width: 100%; max-width: 100%; min-width: 0; }",
      ".fd-deck *, .fd-deck *::before, .fd-deck *::after { box-sizing: border-box; }",
      ".fd-deck > *, .fd-stage-grid > *, .fd-split-2 > *, .fd-geo-grid > *, .fd-detail-grid > *, .fd-compare-grid > * { min-width: 0; max-width: 100%; }",

      /* Hairline Cockpit Surface — lets 60fps Murmuration breathe behind the glass */
      ".fd-panel { background: rgba(6, 15, 31, 0.64); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); border: 1px solid rgba(154, 202, 245, 0.18); border-radius: 10px; padding: 14px 16px; min-width: 0; transition: border-color 140ms var(--ease); }",
      ".fd-panel:hover { border-color: rgba(154, 202, 245, 0.30); }",
      ".fd-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding-bottom: 10px; margin-bottom: 12px; border-bottom: 1px solid rgba(154, 202, 245, 0.14); }",
      ".fd-panel-title-wrap { display: flex; flex-direction: column; gap: 3px; min-width: 0; }",
      ".fd-panel-title { margin: 0; font-size: 15px; font-weight: 700; color: #F4F8FF; letter-spacing: -0.01em; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }",
      ".fd-panel-sub { font-size: 12px; color: var(--text-muted); line-height: 1.35; }",
      ".fd-micro-label { font-family: var(--font-mono); font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); white-space: nowrap; }",
      ".fd-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; flex-shrink: 0; }",

      /* Inline SVG Icons & Scope Badges (zero filter jargon chips) */
      ".fd-ico { width: 13px; height: 13px; display: inline-block; flex-shrink: 0; vertical-align: -2px; }",
      ".fd-ico-md { width: 14px; height: 14px; display: inline-block; flex-shrink: 0; }",
      ".fd-scope-icons { display: inline-flex; align-items: center; gap: 5px; padding: 2px 7px; border-radius: 999px; border: 1px solid rgba(154, 202, 245, 0.16); background: rgba(4, 11, 24, 0.45); color: rgba(147, 176, 212, 0.72); flex-shrink: 0; }",
      ".fd-scope-dot { display: inline-flex; align-items: center; transition: color 140ms var(--ease); }",
      ".fd-scope-dot.is-active { color: #56B4E9; }",
      ".fd-scope-dot.is-amber { color: #F59E0B; }",

      /* 1. PRIMARY 5-READOUT INSTRUMENT STRIP (KPI-FIRST ABOVE THE FOLD) */
      ".fd-kpi-strip { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); background: rgba(6, 14, 29, 0.76); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border: 1px solid rgba(154, 202, 245, 0.20); border-top: 2px solid #56B4E9; border-radius: 10px; overflow: hidden; }",
      ".fd-kpi-cell { position: relative; padding: 12px 15px 11px; display: flex; flex-direction: column; justify-content: space-between; gap: 4px; min-width: 0; border-right: 1px solid rgba(154, 202, 245, 0.16); transition: background 140ms var(--ease); }",
      ".fd-kpi-cell:last-child { border-right: none; }",
      ".fd-kpi-cell:hover { background: rgba(86, 180, 233, 0.06); }",
      ".fd-kpi-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }",
      ".fd-kpi-lbl { font-family: var(--font-mono); font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
      ".fd-kpi-num { font-size: clamp(24px, 2.5vw, 40px); font-weight: 800; line-height: 1.06; letter-spacing: -0.03em; color: #FFFFFF; font-variant-numeric: tabular-nums; margin: 2px 0; }",
      ".fd-kpi-num.is-amber { color: #F59E0B; }",
      ".fd-kpi-num.is-cyan { color: #8DD4F8; }",
      ".fd-kpi-sub { font-size: 11.5px; color: var(--text-secondary); line-height: 1.3; }",
      ".fd-kpi-bar { width: 100%; height: 3px; border-radius: 99px; background: rgba(154, 202, 245, 0.14); overflow: hidden; margin-top: 3px; }",
      ".fd-kpi-bar > span { display: block; height: 100%; border-radius: 99px; background: #7C92B0; }",

      /* 2. COMPACT FLIGHT CONTROL BAR + COLLAPSIBLE FILTER DRAWER */
      ".fd-ctrl-shell { background: rgba(6, 15, 31, 0.78); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border: 1px solid rgba(154, 202, 245, 0.18); border-radius: 10px; padding: 9px 12px; position: relative; z-index: 25; }",
      ".fd-ctrl-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }",
      ".fd-ctrl-div { width: 1px; height: 26px; background: rgba(154, 202, 245, 0.18); flex-shrink: 0; }",
      ".fd-flight-btn { min-height: 44px; padding: 0 15px; border-radius: 8px; border: 1px solid #56B4E9; background: linear-gradient(135deg, rgba(86, 180, 233, 0.22), rgba(86, 180, 233, 0.10)); color: #F4F8FF; font-size: 13px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; transition: background 140ms var(--ease), border-color 140ms var(--ease), box-shadow 140ms var(--ease); }",
      ".fd-flight-btn:hover { background: rgba(86, 180, 233, 0.30); box-shadow: 0 0 18px rgba(86, 180, 233, 0.22); }",
      ".fd-flight-btn.is-playing { border-color: #F59E0B; background: rgba(245, 158, 11, 0.22); color: #FFE8B3; box-shadow: 0 0 18px rgba(245, 158, 11, 0.25); }",
      ".fd-live-dot { width: 7px; height: 7px; border-radius: 50%; background: #F59E0B; box-shadow: 0 0 8px #F59E0B; display: inline-block; }",

      /* Inline desktop controls (collapsed inside drawer on <= 640px) */
      ".fd-desktop-inline { display: flex; align-items: center; gap: 8px; flex: 1 1 auto; flex-wrap: wrap; min-width: 0; }",
      ".fd-year-seg { display: inline-flex; align-items: center; gap: 5px; }",
      ".fd-select { width: auto; min-width: 78px; min-height: 44px; padding: 6px 9px; border-radius: 7px; border: 1px solid rgba(154, 202, 245, 0.20); background: rgba(4, 11, 24, 0.84); color: #FFFFFF; font-size: 12.5px; font-weight: 700; font-variant-numeric: tabular-nums; cursor: pointer; }",
      ".fd-select option { background: #071122; color: #FFFFFF; }",
      ".fd-pill-toggle { min-height: 44px; padding: 0 11px; border-radius: 7px; border: 1px solid rgba(154, 202, 245, 0.20); background: rgba(255, 255, 255, 0.04); color: var(--text-secondary); font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; transition: background 140ms var(--ease), border-color 140ms var(--ease); }",
      ".fd-pill-toggle:hover { background: rgba(255, 255, 255, 0.10); color: #FFFFFF; }",
      ".fd-pill-toggle[aria-pressed='true'] { background: rgba(245, 158, 11, 0.18); border-color: #F59E0B; color: #FFE8B3; }",
      ".fd-p26-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--text-muted); }",
      ".fd-pill-toggle[aria-pressed='true'] .fd-p26-dot { background: #F59E0B; box-shadow: 0 0 8px #F59E0B; }",

      /* Airport quick search */
      ".fd-ap-wrap { position: relative; flex: 1 1 190px; min-width: 170px; max-width: 280px; }",
      ".fd-ap-input { width: 100%; min-height: 44px; padding: 7px 11px; border-radius: 7px; border: 1px solid rgba(154, 202, 245, 0.20); background: rgba(4, 11, 24, 0.84); color: #FFFFFF; font-size: 12.5px; }",
      ".fd-ap-input::placeholder { color: var(--text-muted); }",
      ".fd-ap-drop { position: absolute; left: 0; right: 0; top: calc(100% + 6px); z-index: 65; background: rgba(5, 13, 28, 0.98); border: 1px solid #56B4E9; border-radius: 9px; box-shadow: 0 18px 42px rgba(0, 0, 0, 0.72); max-height: 290px; overflow-y: auto; padding: 6px; display: flex; flex-direction: column; gap: 4px; }",
      ".fd-ap-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 9px; border-radius: 6px; background: rgba(255, 255, 255, 0.04); font-size: 12px; }",
      ".fd-ap-item:hover { background: rgba(86, 180, 233, 0.15); }",
      ".fd-ap-item-main { flex: 1; min-width: 0; cursor: pointer; background: none; border: none; text-align: left; padding: 0; color: var(--text-primary); }",
      ".fd-ap-item-main strong { font-family: var(--font-mono); color: #56B4E9; }",
      ".fd-ap-item-sub { display: block; font-size: 11px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",

      /* Filters drawer toggle + Reset */
      ".fd-drawer-btn { min-height: 44px; padding: 0 13px; border-radius: 7px; border: 1px solid rgba(154, 202, 245, 0.28); background: rgba(86, 180, 233, 0.10); color: #F4F8FF; font-size: 12.5px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; transition: background 140ms var(--ease); }",
      ".fd-drawer-btn:hover { background: rgba(86, 180, 233, 0.20); }",
      ".fd-drawer-btn[aria-expanded='true'] { background: #56B4E9; color: #061529; border-color: #56B4E9; }",
      ".fd-badge-cnt { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: rgba(5, 13, 28, 0.65); color: #FFFFFF; font-family: var(--font-mono); font-size: 11px; font-weight: 800; }",
      ".fd-reset-btn { min-height: 44px; padding: 0 12px; border-radius: 7px; border: 1px solid rgba(154, 202, 245, 0.20); background: rgba(255, 255, 255, 0.04); color: var(--text-secondary); font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap; }",
      ".fd-reset-btn:hover { background: rgba(255, 255, 255, 0.12); color: #FFFFFF; }",
      ".fd-reset-btn.has-active { border-color: #F59E0B; color: #FFE8B3; background: rgba(245, 158, 11, 0.16); }",
      ".fd-season-btn { min-height: 44px; padding: 0 10px; border-radius: 7px; border: 1px solid rgba(154, 202, 245, 0.16); background: transparent; color: var(--text-muted); font-size: 12px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }",
      ".fd-season-btn:hover { color: #F4F8FF; border-color: rgba(154, 202, 245, 0.34); }",
      ".fd-season-note { margin-top: 8px; padding: 9px 12px; border-radius: 7px; background: rgba(86, 180, 233, 0.10); border: 1px solid rgba(86, 180, 233, 0.35); font-size: 12px; color: #D7F0FF; display: flex; justify-content: space-between; align-items: center; gap: 10px; }",

      /* Active filter chips strip (only displayed when filters are active) */
      ".fd-active-strip { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 9px; padding-top: 9px; border-top: 1px solid rgba(154, 202, 245, 0.14); font-size: 12px; }",

      /* Collapsible Multi-Select Filter Drawer */
      ".fd-drawer { margin-top: 10px; padding-top: 12px; border-top: 1px solid rgba(154, 202, 245, 0.18); display: flex; flex-direction: column; gap: 12px; }",
      ".fd-drawer-mobile-top { display: none; }",
      ".fd-drawer-grid { display: grid; grid-template-columns: 1.15fr 1.25fr 0.85fr; gap: 16px; }",
      ".fd-drawer-col { display: flex; flex-direction: column; gap: 8px; min-width: 0; }",
      ".fd-drawer-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }",
      ".fd-state-scroll { max-height: 152px; overflow-y: auto; display: flex; flex-wrap: wrap; gap: 5px; padding: 2px; }",
      ".fd-mini-tab { min-height: 30px; padding: 0 9px; border-radius: 999px; border: 1px solid rgba(154, 202, 245, 0.20); background: transparent; color: var(--text-muted); font-size: 11px; font-weight: 700; cursor: pointer; }",
      ".fd-mini-tab.active { background: rgba(86, 180, 233, 0.18); border-color: #56B4E9; color: #FFFFFF; }",
      ".fd-dmg-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; border: 1px solid rgba(255, 255, 255, 0.35); }",

      /* 3. ASYMMETRIC 2:1 FLIGHT-DECK STAGE (65% MURMURATION TIMELINE / 35% PRIORITIES + S2 FOG) */
      ".fd-stage-grid { display: grid; grid-template-columns: minmax(0, 65fr) minmax(300px, 35fr); gap: 18px; align-items: stretch; }",
      ".fd-stage-left { display: flex; flex-direction: column; justify-content: space-between; gap: 12px; }",
      ".fd-stage-left.is-sky-mode { background: rgba(5, 13, 27, 0.14); backdrop-filter: none; -webkit-backdrop-filter: none; border-color: rgba(86, 180, 233, 0.44); }",

      /* Segmented View Switcher (Chart Overlay / Open Murmuration / Data Table) */
      ".fd-seg-group { display: inline-flex; align-items: center; background: rgba(4, 11, 24, 0.72); border: 1px solid rgba(154, 202, 245, 0.20); border-radius: 8px; padding: 2px; gap: 2px; flex-wrap: wrap; }",
      ".fd-seg-btn { min-height: 34px; padding: 0 10px; border-radius: 6px; border: none; background: transparent; color: var(--text-secondary); font-size: 12px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; transition: background 140ms var(--ease), color 140ms var(--ease); }",
      ".fd-seg-btn:hover { color: #FFFFFF; background: rgba(255, 255, 255, 0.08); }",
      ".fd-seg-btn[aria-pressed='true'] { background: #56B4E9; color: #061529; }",

      /* Timeline Chart Viewport & Open Murmuration Sky Window */
      ".fd-chart-well { position: relative; border-radius: 8px; background: rgba(4, 11, 24, 0.36); border: 1px solid rgba(154, 202, 245, 0.14); padding: 8px; }",
      ".fd-sky-viewport { position: relative; min-height: 292px; border-radius: 8px; background: rgba(4, 11, 24, 0.08); border: 1px solid rgba(86, 180, 233, 0.28); display: flex; flex-direction: column; justify-content: space-between; padding: 12px 14px; overflow: hidden; }",
      ".fd-reticle { position: absolute; width: 14px; height: 14px; pointer-events: none; border-color: rgba(86, 180, 233, 0.65); border-style: solid; }",
      ".fd-reticle.tl { top: 8px; left: 8px; border-width: 1.5px 0 0 1.5px; }",
      ".fd-reticle.tr { top: 8px; right: 8px; border-width: 1.5px 1.5px 0 0; }",
      ".fd-reticle.bl { bottom: 8px; left: 8px; border-width: 0 0 1.5px 1.5px; }",
      ".fd-reticle.br { bottom: 8px; right: 8px; border-width: 0 1.5px 1.5px 0; }",
      ".fd-sky-hud-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }",
      ".fd-sky-pill { display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 999px; background: rgba(5, 13, 28, 0.72); border: 1px solid rgba(154, 202, 245, 0.22); font-family: var(--font-mono); font-size: 11px; color: #D7F0FF; }",
      ".fd-sky-center-note { align-self: center; text-align: center; padding: 6px 12px; border-radius: 999px; background: rgba(5, 13, 28, 0.50); border: 1px solid rgba(154, 202, 245, 0.16); font-size: 11.5px; color: var(--text-secondary); pointer-events: none; }",
      ".fd-sky-hud-bot { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; font-size: 11.5px; color: var(--text-secondary); background: rgba(5, 13, 28, 0.66); border: 1px solid rgba(154, 202, 245, 0.16); border-radius: 7px; padding: 7px 11px; }",

      /* Year Flight Live Scrubber & Computed Narration Bar */
      ".fd-flight-console { display: flex; flex-direction: column; gap: 8px; padding-top: 10px; border-top: 1px solid rgba(154, 202, 245, 0.16); }",
      ".fd-flight-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }",
      ".fd-flight-milestones { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }",
      ".fd-ms-btn { min-height: 28px; padding: 0 9px; border-radius: 6px; border: 1px solid rgba(154, 202, 245, 0.18); background: rgba(4, 11, 24, 0.52); color: var(--text-secondary); font-family: var(--font-mono); font-size: 11px; font-weight: 700; cursor: pointer; transition: border-color 140ms var(--ease), color 140ms var(--ease), background 140ms var(--ease); }",
      ".fd-ms-btn:hover { border-color: #56B4E9; color: #FFFFFF; }",
      ".fd-ms-btn.active { border-color: #F59E0B; background: rgba(245, 158, 11, 0.18); color: #FFE8B3; }",
      ".fd-scrub-track-wrap { display: flex; align-items: center; gap: 10px; }",
      ".fd-scrub-range { flex: 1; accent-color: #56B4E9; cursor: pointer; height: 22px; }",
      ".fd-progress-rail { position: relative; width: 100%; height: 4px; border-radius: 99px; background: rgba(154, 202, 245, 0.16); overflow: hidden; }",
      ".fd-progress-fill { height: 100%; width: 0%; background: linear-gradient(90deg, #56B4E9, #F59E0B); transition: width 160ms linear; }",
      ".fd-narration-box { background: rgba(4, 11, 24, 0.62); border: 1px solid rgba(154, 202, 245, 0.16); border-left: 3px solid #56B4E9; border-radius: 7px; padding: 9px 12px; font-size: 12.5px; color: var(--text-primary); line-height: 1.45; display: flex; flex-direction: column; gap: 4px; }",
      ".fd-narration-box.is-amber { border-left-color: #F59E0B; }",
      ".fd-narration-meta { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-family: var(--font-mono); font-size: 11px; color: var(--text-muted); }",

      /* Right 35% Dock: S2 Fog Gauge + Action Priorities */
      ".fd-dock-right { display: flex; flex-direction: column; gap: 14px; }",
      ".fd-fog-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; background: rgba(154, 202, 245, 0.14); border: 1px solid rgba(154, 202, 245, 0.16); border-radius: 7px; overflow: hidden; margin-top: 8px; }",
      ".fd-fog-cell { background: rgba(5, 13, 28, 0.78); padding: 7px 8px; display: flex; flex-direction: column; gap: 2px; min-width: 0; }",
      ".fd-fog-val { font-size: 14px; font-weight: 800; color: #FFFFFF; font-variant-numeric: tabular-nums; }",
      ".fd-fog-lbl { font-size: 10px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",

      /* Priorities inside Right Dock */
      ".fd-ev-badge { padding: 2px 9px; border-radius: 999px; font-family: var(--font-mono); font-size: 10.5px; font-weight: 800; border: 1px solid transparent; white-space: nowrap; }",
      ".fd-ev-High { background: var(--band-low-bg); border-color: var(--band-low); color: #8EFFDA; }",
      ".fd-ev-Medium { background: var(--band-mod-bg); border-color: var(--band-mod); color: #FFE4A3; }",
      ".fd-ev-Low { background: var(--band-high-bg); border-color: var(--band-high); color: #FFC6A5; }",
      ".fd-prio-list { display: flex; flex-direction: column; gap: 0; border-top: 1px solid rgba(154, 202, 245, 0.14); border-bottom: 1px solid rgba(154, 202, 245, 0.14); margin: 8px 0 10px; }",
      ".fd-prio-row { padding: 8px 2px; border-bottom: 1px solid rgba(154, 202, 245, 0.10); }",
      ".fd-prio-row:last-child { border-bottom: none; }",
      ".fd-prio-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 12.5px; }",
      ".fd-prio-bar { width: 100%; height: 4px; border-radius: 99px; background: rgba(154, 202, 245, 0.12); margin: 5px 0 4px; overflow: hidden; }",
      ".fd-prio-bar > span { display: block; height: 100%; border-radius: 99px; }",
      ".fd-prio-meta { font-size: 11px; color: var(--text-muted); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; }",
      ".fd-delta-strip { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: rgba(154, 202, 245, 0.16); border: 1px solid rgba(154, 202, 245, 0.16); border-radius: 7px; overflow: hidden; margin-bottom: 10px; }",
      ".fd-delta-cell { background: rgba(5, 13, 28, 0.72); padding: 8px 10px; }",
      ".fd-delta-lbl { font-size: 10.5px; color: var(--text-muted); }",
      ".fd-delta-num { font-size: 15px; font-weight: 800; color: #FFFFFF; font-variant-numeric: tabular-nums; }",
      ".fd-warn-note { background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.48); border-radius: 7px; padding: 8px 10px; font-size: 11.5px; color: #FFE8B3; line-height: 1.4; }",
      ".fd-ok-note { background: rgba(5, 13, 28, 0.54); border: 1px solid rgba(154, 202, 245, 0.14); border-radius: 7px; padding: 8px 10px; font-size: 11.5px; color: var(--text-secondary); line-height: 1.4; }",

      /* 4. 2-COLUMN INSTRUMENT ROW (SPECIES + SEVERITY BY ERA) */
      ".fd-split-2 { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: 18px; align-items: stretch; }",
      ".fd-card-col { display: flex; flex-direction: column; justify-content: space-between; }",
      ".fd-era-list { display: flex; flex-direction: column; margin-top: 10px; border-top: 1px solid rgba(154, 202, 245, 0.14); }",
      ".fd-era-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding: 8px 2px; border-bottom: 1px solid rgba(154, 202, 245, 0.10); font-size: 12px; }",
      ".fd-era-row:last-child { border-bottom: none; }",
      ".fd-era-pills { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; font-size: 11.5px; color: var(--text-secondary); }",
      ".fd-sw { display: inline-block; width: 10px; height: 10px; border-radius: 2px; border: 1px solid rgba(255, 255, 255, 0.28); vertical-align: -1px; margin-right: 4px; }",

      /* 5. US STATE TILE MAP + 6 COMPACT DIAGNOSTIC TAKEAWAYS (CLEAN HAIRLINE LIST) */
      ".fd-geo-grid { display: grid; grid-template-columns: minmax(0, 1.24fr) minmax(300px, 0.96fr); gap: 18px; align-items: stretch; }",
      ".fd-map-legend { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--text-secondary); margin-bottom: 8px; }",
      ".fd-legend-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }",
      ".fd-tile-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); grid-template-rows: repeat(8, 38px); gap: 4px; }",
      ".fd-tile-slot { position: relative; padding: 0; margin: 0; border: none; background: transparent; display: flex; align-items: center; justify-content: center; cursor: pointer; min-width: 0; min-height: 36px; }",
      ".fd-tile-box { display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 5px; border: 1px solid rgba(255, 255, 255, 0.22); color: #FFFFFF; font-weight: 800; font-size: 11px; line-height: 1.05; transition: transform 140ms var(--ease), border-color 140ms var(--ease); overflow: hidden; }",
      ".fd-tile-pct { font-size: 8.5px; opacity: 0.90; font-weight: 600; font-variant-numeric: tabular-nums; }",
      ".fd-tile-box.tier-0 { width: 72%; height: 72%; opacity: 0.42; }",
      ".fd-tile-box.tier-1 { width: 76%; height: 76%; }",
      ".fd-tile-box.tier-2 { width: 85%; height: 85%; }",
      ".fd-tile-box.tier-3 { width: 93%; height: 93%; }",
      ".fd-tile-box.tier-4 { width: 100%; height: 100%; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.30); }",
      ".fd-tile-slot:hover .fd-tile-box, .fd-tile-slot:focus-visible .fd-tile-box { transform: scale(1.08); border-color: #FFFFFF; z-index: 3; }",
      ".fd-tile-slot.active .fd-tile-box { border: 2px solid #FFFFFF; box-shadow: 0 0 0 2px #56B4E9; }",
      ".fd-terr-chip { min-height: 30px; padding: 0 9px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.22); color: #FFFFFF; font-size: 11px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }",
      ".fd-terr-chip.active { border: 2px solid #FFFFFF; box-shadow: 0 0 0 2px #56B4E9; }",
      ".fd-state-inspector { margin-top: 10px; padding: 8px 11px; border-radius: 7px; background: rgba(4, 11, 24, 0.62); border: 1px solid rgba(154, 202, 245, 0.16); font-size: 12px; color: var(--text-secondary); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }",

      /* 6 Compact Diagnostic Takeaways — Clean Hairline Logbook List (NOT a card grid!) */
      ".fd-diag-list { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }",
      ".fd-diag-item { padding: 10px 2px; border-bottom: 1px solid rgba(154, 202, 245, 0.14); display: flex; flex-direction: column; gap: 5px; }",
      ".fd-diag-item:first-child { padding-top: 2px; }",
      ".fd-diag-item:last-child { border-bottom: none; padding-bottom: 2px; }",
      ".fd-diag-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }",
      ".fd-diag-title { display: inline-flex; align-items: center; gap: 7px; font-family: var(--font-mono); font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #D7F0FF; }",
      ".fd-diag-pip { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }",
      ".fd-diag-body { margin: 0; font-size: 12.5px; color: var(--text-primary); line-height: 1.46; }",
      ".fd-how-btn { min-height: 26px; padding: 0 8px; border-radius: 999px; border: 1px solid rgba(154, 202, 245, 0.18); background: rgba(255, 255, 255, 0.03); color: var(--text-muted); font-size: 11px; font-weight: 700; cursor: pointer; white-space: nowrap; }",
      ".fd-how-btn:hover, .fd-how-btn[aria-expanded='true'] { border-color: #56B4E9; color: #FFFFFF; background: rgba(86, 180, 233, 0.16); }",
      ".fd-how-pop { background: rgba(4, 11, 24, 0.88); border: 1px solid rgba(86, 180, 233, 0.42); border-radius: 6px; padding: 8px 10px; font-size: 11.5px; color: var(--text-secondary); line-height: 1.4; }",

      /* 6. AIRPORT DETAIL, 3-AIRPORT COMPARE & FULL-WIDTH LEADERBOARD */
      ".fd-detail-panel { border-color: rgba(86, 180, 233, 0.55); background: rgba(6, 16, 34, 0.82); }",
      ".fd-detail-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; background: rgba(154, 202, 245, 0.16); border: 1px solid rgba(154, 202, 245, 0.16); border-radius: 7px; overflow: hidden; margin-bottom: 12px; }",
      ".fd-detail-kpi { background: rgba(5, 13, 28, 0.78); padding: 8px 11px; }",
      ".fd-detail-grid { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 16px; align-items: start; }",
      ".fd-compare-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }",
      ".fd-compare-item { background: rgba(5, 13, 28, 0.70); border: 1px solid rgba(154, 202, 245, 0.18); border-radius: 8px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }",
      ".fd-lb-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }",
      ".fd-lb-search { max-width: 360px; min-width: 220px; flex: 1 1 240px; min-height: 44px; }",
      ".fd-minn-group { display: inline-flex; align-items: center; gap: 5px; flex-wrap: wrap; }",
      ".fd-col-hi { background: rgba(86, 180, 233, 0.09); font-weight: 700; }",
      ".fd-elig-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--band-low); margin-left: 5px; vertical-align: middle; }",

      /* Empty Filter State (UI-7) */
      ".fd-empty { background: rgba(6, 15, 31, 0.78); border: 1px dashed rgba(86, 180, 233, 0.45); border-radius: 10px; padding: 28px 18px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; }",

      /* Responsive Breakpoints (1440x900 -> 1080 -> 768x1024 -> 390x844) */
      "@media (max-width: 1140px) {",
      "  .fd-kpi-strip { grid-template-columns: repeat(3, minmax(0, 1fr)); }",
      "  .fd-kpi-cell { border-bottom: 1px solid rgba(154, 202, 245, 0.16); }",
      "  .fd-stage-grid, .fd-split-2, .fd-geo-grid, .fd-detail-grid { grid-template-columns: 1fr; }",
      "  .fd-drawer-grid { grid-template-columns: 1fr 1fr; }",
      "}",
      "@media (max-width: 900px) {",
      "  .fd-ctrl-div { display: none; }",
      "  .fd-drawer-grid { grid-template-columns: 1fr; }",
      "  .fd-tile-grid { grid-template-rows: repeat(8, 33px); }",
      "  .fd-detail-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
      "}",
      "@media (max-width: 640px) {",
      "  .fd-deck { gap: 12px; }",
      "  .fd-panel { padding: 11px 12px; }",
      /* Mobile KPI-First Compact 2-Col Instrument Strip (5th cell spans cleanly across) */
      "  .fd-kpi-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
      "  .fd-kpi-cell { padding: 9px 11px; gap: 2px; border-right: 1px solid rgba(154, 202, 245, 0.14); border-bottom: 1px solid rgba(154, 202, 245, 0.14); }",
      "  .fd-kpi-cell:nth-child(2n) { border-right: none; }",
      "  .fd-kpi-cell:nth-child(5) { grid-column: 1 / -1; border-right: none; border-bottom: none; flex-direction: row; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }",
      "  .fd-kpi-top .fd-scope-icons { display: none; }",
      "  .fd-kpi-lbl { font-size: 10px; white-space: normal; overflow: visible; text-overflow: clip; }",
      "  .fd-kpi-num { font-size: clamp(22px, 6.2vw, 28px); }",
      "  .fd-kpi-sub { font-size: 11px; }",
      /* Mobile Control Bar: single clean row with >=44px tap targets; inline filters live inside collapsible drawer */
      "  .fd-desktop-inline { display: none; }",
      "  .fd-drawer-mobile-top { display: flex; flex-direction: column; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid rgba(154, 202, 245, 0.14); }",
      "  .fd-ctrl-bar { justify-content: space-between; gap: 6px; }",
      "  .fd-flight-btn { flex: 1 1 auto; justify-content: center; padding: 0 10px; font-size: 12px; }",
      "  .fd-drawer-btn { flex: 0 0 auto; padding: 0 10px; font-size: 12px; }",
      "  .fd-reset-btn:not(.has-active) { display: none; }",
      "  .fd-seg-btn { min-height: 44px; padding: 0 10px; flex: 1 1 auto; justify-content: center; }",
      "  .fd-seg-group { width: 100%; }",
      "  .fd-ms-btn { min-height: 36px; }",
      "  .fd-ap-wrap, .fd-lb-search { min-width: 0; max-width: 100%; width: 100%; flex-basis: 100%; }",
      "  .fd-tile-grid { grid-template-rows: repeat(8, 28px); gap: 2px; }",
      "  .fd-tile-slot { min-height: 28px; }",
      "  .fd-tile-box { font-size: 8.5px; border-radius: 3px; width: 100% !important; height: 100% !important; }",
      "  .fd-tile-pct { font-size: 7px; }",
      "  .fd-sky-viewport { min-height: 230px; }",
      "}",
    ].join("\n");

    var styleEl = document.getElementById("dash-v4-style");
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "dash-v4-style";
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = css;
  }

  /* ---- Helper Utilities ---- */
  function toggleArrayVal(arr, val) {
    var idx = arr.indexOf(val);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(val);
  }

  function getYearBounds(bundle) {
    var yMin = (bundle.meta && bundle.meta.years && bundle.meta.years[0]) || 1990;
    var yMax = (bundle.meta && bundle.meta.years && bundle.meta.years[1]) || 2025;
    var yPart = (bundle.meta && bundle.meta.partial_year) || 2026;
    return { min: yMin, max: yMax, partial: yPart };
  }

  function countActiveFilterDims(bundle, f) {
    var yb = getYearBounds(bundle);
    var count = 0;
    if (f.yearMin !== yb.min || f.yearMax !== yb.max) count++;
    if (f.include2026) count++;
    count += f.states.length + f.groups.length + f.damages.length;
    if (f.selectedAirport !== null) count++;
    count += f.compareAirports.length;
    return count;
  }

  function hasActiveFilters(bundle, f) {
    return countActiveFilterDims(bundle, f) > 0;
  }

  function buildScopeNote(bundle, f) {
    var yb = getYearBounds(bundle);
    var parts = [];
    parts.push(f.yearMin + "\u2013" + (f.include2026 ? yb.partial + " (incl. partial)" : f.yearMax));
    if (f.states.length) parts.push("States: " + f.states.map(function (i) { return bundle.dict.states[i]; }).join(", "));
    if (f.groups.length) parts.push("Groups: " + f.groups.map(function (i) { return bundle.dict.groups[i]; }).join(", "));
    if (f.damages.length) parts.push("Damage: " + f.damages.map(function (i) { return bundle.dict.damage[i]; }).join(", "));
    return parts.join(" \u00B7 ");
  }

  function stateColorFor(stRec) {
    if (!stRec || stRec.reports === 0 || stRec.known === 0) return "rgba(255,255,255,0.06)";
    for (var i = 0; i < STATE_COLOR_STEPS.length; i++) {
      if (stRec.dmgShare < STATE_COLOR_STEPS[i].max) return STATE_COLOR_STEPS[i].bg;
    }
    return STATE_COLOR_STEPS[STATE_COLOR_STEPS.length - 1].bg;
  }

  function stateVolumeTier(reports, maxLogRep) {
    if (!reports || reports <= 0 || maxLogRep <= 0) return 0;
    var ratio = Math.log1p(reports) / maxLogRep;
    if (ratio < 0.45) return 1;
    if (ratio < 0.68) return 2;
    if (ratio < 0.86) return 3;
    return 4;
  }

  /* Crisp SVG Filter Scope Indicators (replaces legacy jargon chips completely) */
  function renderScopeIcons(scopes, bundle, f, customTitle) {
    var esc = root.StrikeReceipts.escHtml;
    var yb = getYearBounds(bundle);
    var activeMap = {
      year: f.yearMin !== yb.min || f.yearMax !== yb.max || Boolean(f.include2026),
      state: f.states.length > 0,
      species: f.groups.length > 0,
      damage: f.damages.length > 0,
    };
    var labels = {
      year: "Year Range",
      state: "State / Territory",
      species: "Wildlife Species Group",
      damage: "Damage Level",
    };
    var tip = customTitle || ("Responds to: " + scopes.map(function (k) { return labels[k] || k; }).join(", "));
    var inner = scopes.map(function (k) {
      var cls = activeMap[k] ? (k === "damage" ? " is-amber" : " is-active") : "";
      var subTip = (labels[k] || k) + (activeMap[k] ? " (filtered)" : " (all)");
      return '<span class="fd-scope-dot' + cls + '" title="' + esc(subTip) + '">' + (ICONS[k] || "") + "</span>";
    }).join("");
    return '<span class="fd-scope-icons" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + inner + "</span>";
  }

  /* ---- Compute National 37-Year Timeline Metadata for Year Flight Narration ---- */
  function getFlightMeta(bundle) {
    if (cachedFlightBundleRef === bundle && cachedFlightMeta) return cachedFlightMeta;
    var yb = getYearBounds(bundle);
    var yMin = yb.min;
    var yMax = yb.partial;
    var nYears = yMax - yMin + 1;
    var yrRep = new Int32Array(nYears);
    var yrKn = new Int32Array(nYears);
    var yrDmg = new Int32Array(nYears);
    var yrUnk = new Int32Array(nYears);

    var ysgd = bundle.cubes.ysgd.data;
    for (var i = 0; i < ysgd.length; i += 6) {
      var yi = ysgd[i] - yMin;
      if (yi < 0 || yi >= nYears) continue;
      var d = ysgd[i + 3];
      var n = ysgd[i + 4];
      yrRep[yi] += n;
      if (d === 5) {
        yrUnk[yi] += n;
      } else {
        yrKn[yi] += n;
        if (d >= 1 && d <= 4) yrDmg[yi] += n;
      }
    }

    var series = [];
    var byYear = {};
    var cum = 0;
    var peakComplete = null;
    for (var k = 0; k < nYears; k++) {
      var yr = yMin + k;
      var rep = yrRep[k];
      var kn = yrKn[k];
      var dmg = yrDmg[k];
      var unk = yrUnk[k];
      cum += rep;
      var rec = {
        year: yr,
        reports: rep,
        known: kn,
        damaging: dmg,
        unknown: unk,
        dmgShare: kn > 0 ? dmg / kn : null,
        unkShare: rep > 0 ? unk / rep : null,
        cumReports: cum,
        isPartial: yr === yb.partial,
      };
      series.push(rec);
      byYear[yr] = rec;
      if (!rec.isPartial && (!peakComplete || rec.reports > peakComplete.reports)) {
        peakComplete = rec;
      }
    }

    cachedFlightBundleRef = bundle;
    cachedFlightMeta = {
      yMin: yMin,
      yMax: yMax,
      yCompleteMax: yb.max,
      yPartial: yb.partial,
      series: series,
      byYear: byYear,
      startRec: byYear[yMin] || series[0],
      rec2019: byYear[2019] || null,
      rec2020: byYear[2020] || null,
      peakRec: peakComplete || series[series.length - 1],
      partialRec: byYear[yb.partial] || null,
    };
    return cachedFlightMeta;
  }

  /* Templated Computed Narration Caption (zero hardcoded stats, every number has S1 receipt) */
  function buildFlightNarrationHtml(bundle, yearOrNull, liveSnap) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var fm = getFlightMeta(bundle);

    if (yearOrNull === null || yearOrNull === undefined) {
      var sR = fm.startRec;
      var pR = fm.peakRec;
      var d20 = fm.rec2020;
      var d19 = fm.rec2019;
      var p26 = fm.partialRec;
      var fold = sR && sR.reports > 0 ? pR.reports / sR.reports : null;
      var dipPct = (d20 && d19 && d19.reports > 0) ? (d20.reports - d19.reports) / d19.reports : null;

      var line =
        "<strong>Flight Arc (" + R.num(String(sR.year), "chart.trend") + "\u2013" + R.num(String(fm.yPartial), "chart.trend") + "):</strong> " +
        "Baseline " + R.num(String(sR.year), "chart.trend") + " logged " + R.num(C.fmtInt(sR.reports), "chart.trend") +
        " reports (" + R.num(C.fmtPct(sR.dmgShare), "chart.trend") + " damaging of known)";
      if (d20 && dipPct !== null) {
        line += " \u2192 " + R.num(String(d20.year), "chart.trend") + " traffic dip (" +
          R.num((dipPct * 100).toFixed(1) + "%", "chart.trend", C.fmtInt(d20.reports) + " vs " + C.fmtInt(d19.reports)) + " to " +
          R.num(C.fmtInt(d20.reports), "chart.trend") + ")";
      }
      line += " \u2192 peak complete year " + R.num(String(pR.year), "chart.trend") + " at " +
        R.num(C.fmtInt(pR.reports), "chart.trend") + " reports (" +
        R.num(fold !== null ? fold.toFixed(1) + "x" : "\u2014", "chart.trend", C.fmtInt(pR.reports) + " / " + C.fmtInt(sR.reports)) +
        ", " + R.num(C.fmtPct(pR.dmgShare), "chart.trend") + " damaging)";
      if (p26) {
        line += " \u2192 partial " + R.num(String(p26.year), "chart.trend") + " (" + R.num(C.fmtInt(p26.reports), "chart.trend") + " rows so far).";
      } else {
        line += ".";
      }
      return {
        isAmber: false,
        textHtml: line,
        metaHtml:
          "<span>Click <strong>Play Year Flight</strong> or any milestone pill above to fly year-by-year</span>",
      };
    }

    var yr = Math.max(fm.yMin, Math.min(fm.yMax, parseInt(yearOrNull, 10) || fm.yMin));
    var rec = fm.byYear[yr] || fm.startRec;
    var rep = liveSnap && liveSnap.year === yr ? liveSnap.reports : rec.reports;
    var dmg = liveSnap && liveSnap.year === yr ? liveSnap.damaging : rec.damaging;
    var dmgShare = liveSnap && liveSnap.year === yr ? liveSnap.dmgShare : rec.dmgShare;
    var unkShare = liveSnap && liveSnap.year === yr ? liveSnap.unkShare : rec.unkShare;
    var cumRep = liveSnap && liveSnap.year === yr ? liveSnap.cumulativeReports : rec.cumReports;

    var textHtml = "";
    var isAmber = false;
    if (yr === fm.yMin) {
      textHtml =
        "<strong>Baseline (" + R.num(String(yr), "chart.trend") + "):</strong> " +
        R.num(C.fmtInt(rep), "chart.trend") + " reports logged; " +
        R.num(C.fmtPct(dmgShare), "chart.trend") + " of known strikes caused damage while " +
        R.num(C.fmtPct(unkShare), "chart.trend") + " carried blank damage code (U).";
    } else if (yr === 2020 && fm.rec2019 && fm.rec2019.reports > 0) {
      isAmber = true;
      var chg20 = (rep - fm.rec2019.reports) / fm.rec2019.reports;
      textHtml =
        "<strong>2020 Aviation Dip (" + R.num(String(yr), "chart.trend") + "):</strong> Annual strike reports dropped " +
        R.num((chg20 * 100).toFixed(1) + "%", "chart.trend", C.fmtInt(rep) + " vs " + C.fmtInt(fm.rec2019.reports)) +
        " to " + R.num(C.fmtInt(rep), "chart.trend") + " as commercial departures paused; known damaging share held at " +
        R.num(C.fmtPct(dmgShare), "chart.trend") + ".";
    } else if (yr === fm.peakRec.year) {
      isAmber = true;
      var foldPeak = fm.startRec && fm.startRec.reports > 0 ? rep / fm.startRec.reports : null;
      textHtml =
        "<strong>Peak Complete Year (" + R.num(String(yr), "chart.trend") + "):</strong> " +
        R.num(C.fmtInt(rep), "chart.trend") + " reports — " +
        R.num(foldPeak !== null ? foldPeak.toFixed(1) + "x" : "\u2014", "chart.trend") +
        " the " + R.num(String(fm.startRec.year), "chart.trend") + " baseline — with " +
        R.num(C.fmtInt(dmg), "chart.trend") + " damaging hits (" + R.num(C.fmtPct(dmgShare), "chart.trend") + " of known).";
    } else if (yr === fm.yPartial) {
      isAmber = true;
      textHtml =
        "<strong>Partial Year Snapshot (" + R.num(String(yr), "chart.trend") + "):</strong> " +
        R.num(C.fmtInt(rep), "chart.trend") + " rows recorded so far (" +
        R.num(C.fmtPct(unkShare), "chart.trend") + " blank U) \u2014 incomplete year excluded from default baseline totals.";
    } else if (yr <= 2009) {
      textHtml =
        "<strong>Reporting Expansion (" + R.num(String(yr), "chart.trend") + "):</strong> " +
        R.num(C.fmtInt(rep), "chart.trend") + " annual reports and " + R.num(C.fmtInt(dmg), "chart.trend") +
        " damaging strikes (" + R.num(C.fmtPct(dmgShare), "chart.trend") + " of known; " +
        R.num(C.fmtPct(unkShare), "chart.trend") + " blank U).";
    } else {
      textHtml =
        "<strong>Modern Reporting Regime (" + R.num(String(yr), "chart.trend") + "):</strong> " +
        R.num(C.fmtInt(rep), "chart.trend") + " reports (" + R.num(C.fmtInt(dmg), "chart.trend") +
        " damaging, " + R.num(C.fmtPct(dmgShare), "chart.trend") + " of known) as non-damaging strike capture broadened.";
    }

    var metaHtml =
      "<span>Year: <strong>" + R.num(String(yr), "chart.trend") + "</strong></span>" +
      "<span>Reports: " + R.num(C.fmtInt(rep), "chart.trend") + "</span>" +
      "<span>Dmg %: " + R.num(C.fmtPct(dmgShare), "chart.trend") + "</span>" +
      "<span>Fog (U): " + R.num(C.fmtPct(unkShare), "sky.haze") + "</span>" +
      "<span>Cumulative: " + R.num(C.fmtInt(cumRep), "chart.trend") + "</span>";

    return { isAmber: isAmber, textHtml: textHtml, metaHtml: metaHtml };
  }

  /* ---- Inline Aviation S2 Fog of the Unknown Instrument Gauge SVG ---- */
  function renderS2FogGaugeSVG(k, C) {
    var total = Math.max(1, k.reports || 1);
    var nonDmg = Math.max(0, (k.known || 0) - (k.damaging || 0));
    var dmg = Math.max(0, k.damaging || 0);
    var unk = Math.max(0, k.unkDmgCount || 0);

    var pNon = nonDmg / total;
    var pDmg = dmg / total;
    var pUnk = unk / total;

    var W = 320, H = 56, pad = 6, barY = 20, barH = 14;
    var bw = W - pad * 2;
    var wNon = pNon * bw;
    var wDmg = pDmg * bw;
    var wUnk = pUnk * bw;
    var fogMarkerX = pad + (1 - pUnk) * bw;

    return (
      '<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="S2 Fog of the Unknown breakdown: ' +
      C.fmtPct(pUnk) + ' blank damage, ' + C.fmtPct(pDmg) + ' damaging, ' + C.fmtPct(pNon) + ' no damage">' +
      "<defs>" +
      '<pattern id="fdFogHatch" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">' +
      '<line x1="0" y1="0" x2="0" y2="6" stroke="rgba(244,248,255,0.28)" stroke-width="2"/>' +
      "</pattern>" +
      "</defs>" +
      '<text x="' + pad + '" y="12" fill="#93B0D4" font-size="9.5" font-weight="700">RECORDED DAMAGE (' + C.fmtPct(1 - pUnk) + ")</text>" +
      '<text x="' + (W - pad) + '" y="12" text-anchor="end" fill="#CFE0F7" font-size="9.5" font-weight="700">S2 FOG U (' + C.fmtPct(pUnk) + ")</text>" +
      '<rect x="' + pad + '" y="' + barY + '" width="' + bw + '" height="' + barH + '" rx="4" fill="rgba(255,255,255,0.08)"/>' +
      (wNon > 0.5 ? '<rect x="' + pad + '" y="' + barY + '" width="' + wNon.toFixed(1) + '" height="' + barH + '" rx="3" fill="#009E73" opacity="0.88"><title>No Damage (N): ' + C.fmtPct(pNon) + "</title></rect>" : "") +
      (wDmg > 0.5 ? '<rect x="' + (pad + wNon).toFixed(1) + '" y="' + barY + '" width="' + wDmg.toFixed(1) + '" height="' + barH + '" fill="#F59E0B" opacity="0.94"><title>Damaging (M/M?/S/D): ' + C.fmtPct(pDmg) + "</title></rect>" : "") +
      (wUnk > 0.5 ? '<rect x="' + (pad + wNon + wDmg).toFixed(1) + '" y="' + barY + '" width="' + wUnk.toFixed(1) + '" height="' + barH + '" rx="2" fill="#7C92B0" opacity="0.85"><title>Unknown / Blank Damage (U): ' + C.fmtPct(pUnk) + "</title></rect>" : "") +
      (wUnk > 0.5 ? '<rect x="' + (pad + wNon + wDmg).toFixed(1) + '" y="' + barY + '" width="' + wUnk.toFixed(1) + '" height="' + barH + '" rx="2" fill="url(#fdFogHatch)" pointer-events="none"/>' : "") +
      '<line x1="' + fogMarkerX.toFixed(1) + '" y1="' + (barY - 3) + '" x2="' + fogMarkerX.toFixed(1) + '" y2="' + (barY + barH + 3) + '" stroke="#FFFFFF" stroke-width="1.6"/>' +
      '<text x="' + pad + '" y="49" fill="#009E73" font-size="9.5">\u25A0 None</text>' +
      '<text x="' + (pad + 54) + '" y="49" fill="#F59E0B" font-size="9.5">\u25A0 Damaging</text>' +
      '<text x="' + (W - pad) + '" y="49" text-anchor="end" fill="#A7C0E0" font-size="9.5">\u25A0 Blank U (Sky Haze)</text>' +
      "</svg>"
    );
  }

  /* ---- Shared-Axis Small-Multiple SVG for 3-Airport Compare ---- */
  function renderSharedAxisAirportSVG(yearly, sharedMax, C, apCode) {
    if (!yearly || yearly.length === 0) return "";
    var W = 360, H = 132, ml = 36, mr = 10, mt = 12, mb = 24;
    var pw = W - ml - mr, ph = H - mt - mb;
    var maxR = Math.max(1, sharedMax || 1);
    var n = yearly.length;
    var slot = pw / Math.max(1, n);
    var bw = Math.max(2.5, Math.min(11, slot * 0.72));

    var svg = ['<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Yearly strikes at ' + apCode + ' on shared vertical axis">'];
    svg.push('<line x1="' + ml + '" y1="' + mt + '" x2="' + (W - mr) + '" y2="' + mt + '" stroke="rgba(154,202,245,0.14)" stroke-dasharray="2,3"/>');
    svg.push('<line x1="' + ml + '" y1="' + (mt + ph / 2).toFixed(1) + '" x2="' + (W - mr) + '" y2="' + (mt + ph / 2).toFixed(1) + '" stroke="rgba(154,202,245,0.14)" stroke-dasharray="2,3"/>');
    svg.push('<text x="' + (ml - 5) + '" y="' + (mt + 4) + '" text-anchor="end" fill="#93B0D4" font-size="9">' + C.fmtInt(maxR) + "</text>");
    svg.push('<text x="' + (ml - 5) + '" y="' + (mt + ph / 2 + 3).toFixed(1) + '" text-anchor="end" fill="#93B0D4" font-size="9">' + C.fmtInt(Math.round(maxR / 2)) + "</text>");
    svg.push('<text x="' + (ml - 5) + '" y="' + (mt + ph) + '" text-anchor="end" fill="#93B0D4" font-size="9">0</text>');

    for (var j = 0; j < n; j++) {
      var d = yearly[j];
      var cx = ml + (j + 0.5) * slot;
      var rh = (d.reports / maxR) * ph;
      var dh = (d.damaging / maxR) * ph;
      svg.push(
        '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (mt + ph - rh).toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + Math.max(0.5, rh).toFixed(1) + '" fill="#56B4E9" opacity="0.52">' +
        "<title>" + apCode + " " + d.year + ": " + C.fmtInt(d.reports) + " reports, " + C.fmtInt(d.damaging) + " damaging</title></rect>"
      );
      if (d.damaging > 0) {
        svg.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (mt + ph - dh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1.5, dh).toFixed(1) + '" fill="#F59E0B"/>');
      }
      if (j === 0 || j === n - 1 || (n > 10 && d.year % 10 === 0 && j < n - 2 && j > 1)) {
        svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#CFE0F7" font-size="9">' + d.year + "</text>");
      }
    }
    svg.push("</svg>");
    return svg.join("");
  }

  /* ---- 6 Compact Diagnostic Takeaways (clean hairline list, zero jargon) ---- */
  function buildDiagnosticTakeaways(bundle, agg, f, R, C, CP) {
    var esc = R.escHtml;
    var k = agg.kpis;
    var items = [];

    // 01: Scope Summary
    var knownShare = k.reports > 0 ? k.known / k.reports : null;
    var t1Body = k.reports > 0
      ? "Active slice holds " + R.num(C.fmtInt(k.reports), "insight.cards", "Filtered strike reports") +
        " reports; " + R.num(C.fmtPct(knownShare), "insight.cards", C.fmtInt(k.known) + " / " + C.fmtInt(k.reports)) +
        " carry a recorded damage level, and " + R.num(C.fmtPct(k.dmgShare), "insight.cards", C.fmtInt(k.damaging) + " / " + C.fmtInt(k.known) + " known") +
        " of those recorded strikes were damaging."
      : "No strike records match the current filter combination.";
    items.push({ id: "T1", label: "01 \u00B7 Scope Summary", color: "#56B4E9", body: t1Body });

    // 02: Era Drift
    var completeTrend = agg.trend.filter(function (t) { return !t.isPartial && t.reports > 0; });
    var t2Body = "";
    if (completeTrend.length >= 2) {
      var firstT = completeTrend[0];
      var lastT = completeTrend[completeTrend.length - 1];
      var fold = firstT.reports > 0 ? lastT.reports / firstT.reports : null;
      t2Body =
        "From " + R.num(String(firstT.year), "insight.cards") + " to " + R.num(String(lastT.year), "insight.cards") +
        ", annual reports shifted " + R.num(fold !== null ? fold.toFixed(1) + "x" : "\u2014", "insight.cards", C.fmtInt(lastT.reports) + " vs " + C.fmtInt(firstT.reports)) +
        " while damaging share of known moved from " + R.num(C.fmtPct(firstT.dmgShare), "insight.cards") +
        " to " + R.num(C.fmtPct(lastT.dmgShare), "insight.cards") +
        " due to broader non-damaging reporting.";
    } else if (completeTrend.length === 1) {
      var onlyT = completeTrend[0];
      t2Body =
        "Single complete year selected (" + R.num(String(onlyT.year), "insight.cards") + "): " +
        R.num(C.fmtInt(onlyT.reports), "insight.cards") + " reports and " +
        R.num(C.fmtPct(onlyT.dmgShare), "insight.cards") + " damaging share of known. Widen the year range to compare multi-year drift.";
    } else {
      t2Body = "No complete-year rows available to measure multi-year reporting drift under current filters.";
    }
    items.push({ id: "T2", label: "02 \u00B7 Era Drift", color: "#F59E0B", body: t2Body });

    // 03: Top Species Group
    var unkGrpIdx = bundle.dict.groups.indexOf("Unknown bird");
    var namedGroups = agg.groups.filter(function (g) { return g.g !== unkGrpIdx && g.damaging > 0; });
    var grpPool = namedGroups.length > 0 ? namedGroups : agg.groups.filter(function (g) { return g.damaging > 0; });
    grpPool = grpPool.slice().sort(function (a, b) { return b.damaging - a.damaging; });
    var t3Body = "";
    if (grpPool.length > 0) {
      var tg = grpPool[0];
      var emo = CP.SPECIES_EMOJI[tg.name] || "";
      t3Body =
        "<strong>" + esc(emo + " " + tg.name) + "</strong> leads recorded damaging strikes with " +
        R.num(C.fmtInt(tg.damaging), "insight.cards", C.fmtInt(tg.known) + " known-damage strikes") +
        " hits \u2014 " + R.num(C.fmtPct(tg.dmgShare), "insight.cards") +
        " of known (95% CI " + R.num(C.fmtPct(tg.ciLo), "insight.cards") +
        "\u2013" + R.num(C.fmtPct(tg.ciHi), "insight.cards") + ").";
    } else {
      t3Body = "No damaging wildlife-group strikes recorded in the active slice.";
    }
    items.push({ id: "T3", label: "03 \u00B7 Top Species Group", color: "#D55E00", body: t3Body });

    // 04: State Hotspots
    var validStates = agg.states.filter(function (s) { return s.reports > 0 && s.region !== "Unknown" && s.region !== "Foreign"; });
    if (validStates.length === 0) validStates = agg.states.filter(function (s) { return s.reports > 0; });
    var byDmg = validStates.slice().sort(function (a, b) { return b.damaging - a.damaging; });
    var qualLB = validStates.filter(function (s) { return s.known >= DEFAULT_MIN_KNOWN; }).sort(function (a, b) { return b.ciLo - a.ciLo; });
    var t4Body = "";
    if (byDmg.length > 0 && byDmg[0].damaging > 0) {
      var stTop = byDmg[0];
      t4Body =
        "<strong>" + esc(stTop.code) + "</strong> logs the highest damaging volume (" +
        R.num(C.fmtInt(stTop.damaging), "insight.cards", C.fmtInt(stTop.known) + " known in " + stTop.code) + "). ";
      if (qualLB.length > 0) {
        var stLB = qualLB[0];
        t4Body +=
          "By Wilson 95% lower bound (known n &ge; " + R.num(String(DEFAULT_MIN_KNOWN), "insight.cards") + "), <strong>" +
          esc(stLB.code) + "</strong> leads at " + R.num(C.fmtPct(stLB.ciLo), "insight.cards") +
          " (observed " + R.num(C.fmtPct(stLB.dmgShare), "insight.cards") + ").";
      } else {
        t4Body += "No single state meets the known-sample floor under current filters for Wilson lower-bound ranking.";
      }
    } else {
      t4Body = "No state-level damaging strikes match the active filters.";
    }
    items.push({ id: "T4", label: "04 \u00B7 State Hotspots", color: "#009E73", body: t4Body });

    // 05: Data Completeness
    var t5Body = k.reports > 0
      ? R.num(C.fmtPct(k.unkStateShare), "insight.cards", "Unknown airport/state rows / filtered reports") +
        " lack a known state/airport (<code>ZZZZ</code>), " + R.num(C.fmtPct(k.unkDmgShare), "insight.cards", "Blank U rows / filtered reports") +
        " lack a damage code (<code>U</code>), and " + R.num(C.fmtPct(k.unkSpShare), "insight.cards", "Unknown bird rows / filtered reports") +
        " are logged as Unknown bird."
      : "No rows in scope to measure reporting completeness.";
    items.push({ id: "T5", label: "05 \u00B7 Data Completeness", color: "#7C92B0", body: t5Body });

    // 06: Airport Spotlight
    var apQual = agg.airports.filter(function (a) { return a.known >= DEFAULT_MIN_KNOWN; }).sort(function (a, b) { return b.wilsonLo - a.wilsonLo; });
    var t6Body = "";
    var t6AirportIdx = null;
    if (apQual.length > 0) {
      var topAp = apQual[0];
      t6AirportIdx = topAp.a;
      t6Body =
        "<strong>" + esc(topAp.id) + "</strong> (" + esc(topAp.name) + ", " + esc(topAp.state) +
        ") leads tracked airports (known n &ge; " + R.num(String(DEFAULT_MIN_KNOWN), "insight.cards") +
        ") at Wilson LB " + R.num(C.fmtPct(topAp.wilsonLo), "insight.cards") +
        " (" + R.num(C.fmtPct(topAp.dmgShare), "insight.cards") + " damaging across " +
        R.num(C.fmtInt(topAp.known), "insight.cards") + " known).";
    } else if (agg.airports.length > 0) {
      t6Body = "No tracked airport meets the minimum known-damage floor under current filters; lower the leaderboard threshold below.";
    } else {
      t6Body = "No tracked airports match the current year, state, and damage filters.";
    }
    items.push({ id: "T6", label: "06 \u00B7 Airport Spotlight", color: "#CC79A7", body: t6Body, airportIdx: t6AirportIdx });

    return items;
  }

  /* ========================================================================
     Main Render Entry Point: window.StrikeDashboardScreen.renderDashboard
     ======================================================================== */
  function renderDashboard(container, bundle, st, rerender) {
    injectStylesOnce();

    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var ST = root.StrikeStats;
    var CP = root.StrikeCopy;
    var esc = R.escHtml;
    var yb = getYearBounds(bundle);
    var f = st.filters;
    f.states = f.states || [];
    f.groups = f.groups || [];
    f.damages = f.damages || [];
    f.compareAirports = f.compareAirports || [];
    st.dashSort = st.dashSort || { col: "wilsonLo", dir: "desc", minN: DEFAULT_MIN_KNOWN };
    st.tableViews = st.tableViews || {};

    // Sync flight status with live Murmuration engine
    if (root.StrikeMurmuration && root.StrikeMurmuration.getMetrics) {
      var mNow = root.StrikeMurmuration.getMetrics();
      if (!mNow.yearFlightActive) ui.flightPlaying = false;
    }

    // Sync shareable URL hash
    if (root.StrikeRouter && root.StrikeRouter.syncHash) {
      root.StrikeRouter.syncHash(bundle, st);
    }

    // 1. Live client-side cube aggregation (< 20 ms)
    var agg = ST.aggregateDashboard(bundle, f);
    var k = agg.kpis;
    var scopeNote = buildScopeNote(bundle, f);
    var prioScope = f.selectedAirport !== null
      ? { airportIdx: f.selectedAirport }
      : { states: f.states };
    var prio = ST.computePriorities(bundle, prioScope);

    // 2. Drive 60fps Murmuration Timeline Formation & S2 Sky Haze
    var dmgVal = k.dmgShare !== null ? k.dmgShare : 0;
    var unkVal = k.unkDmgShare !== null ? k.unkDmgShare : 0;
    var skyBand = dmgVal >= 0.22 ? "HIGH" : (dmgVal >= 0.13 ? "MODERATE" : "LOW");
    if (root.StrikeSky && root.StrikeSky.setSkyState) {
      root.StrikeSky.setSkyState({
        formation: "timeline",
        prob: Math.min(1, dmgVal * 2.2),
        band: skyBand,
        haze: unkVal,
        hazeLegendHtml:
          "Fog of the Unknown (S2): Sky haze tracks filtered blank-damage share (" +
          R.num(C.fmtPct(k.unkDmgShare), "sky.haze", C.fmtInt(k.unkDmgCount) + " / " + C.fmtInt(k.reports) + " filtered reports", scopeNote) +
          " unknown damage across " +
          R.num(C.fmtInt(k.reports), "kpi.reports", "Filtered strike rows", scopeNote) + " reports).",
      });
    }
    if (root.StrikeMascot && root.StrikeMascot.updateMascot) {
      var finnTip = k.reports > 0
        ? "Flight Deck scanning " + R.num(C.fmtInt(k.reports), "kpi.reports") + " filtered FAA reports (" +
          R.num(C.fmtPct(k.dmgShare), "kpi.dmg_share") + " damaging of known; " +
          R.num(C.fmtPct(k.unkDmgShare), "kpi.unk_dmg") + " blank U haze). Launch Play Year Flight to watch the flock build across time!"
        : esc(CP.pickEmptyLine("dashboard", ui.emptyVariant));
      root.StrikeMascot.updateMascot(skyBand, finnTip);
    }

    // 3. State Lookup & Volume Tiers for US Tile Map
    var stateByCode = {};
    var maxStateLog = 0;
    var topStateByRep = null;
    for (var si = 0; si < agg.states.length; si++) {
      var sr = agg.states[si];
      stateByCode[sr.code] = sr;
      if (sr.region === "US" && sr.reports > 0) {
        var lg = Math.log1p(sr.reports);
        if (lg > maxStateLog) maxStateLog = lg;
      }
      if (sr.reports > 0 && (!topStateByRep || sr.reports > topStateByRep.reports) && sr.region !== "Unknown" && sr.region !== "Foreign") {
        topStateByRep = sr;
      }
    }
    if (!topStateByRep) {
      for (var sj = 0; sj < agg.states.length; sj++) {
        if (agg.states[sj].reports > 0 && (!topStateByRep || agg.states[sj].reports > topStateByRep.reports)) {
          topStateByRep = agg.states[sj];
        }
      }
    }
    if (ui.inspectedStateIdx === null || !agg.states[ui.inspectedStateIdx] || agg.states[ui.inspectedStateIdx].reports === 0) {
      if (f.states.length > 0 && agg.states[f.states[0]]) ui.inspectedStateIdx = f.states[0];
      else if (topStateByRep) ui.inspectedStateIdx = topStateByRep.s;
      else ui.inspectedStateIdx = null;
    }

    // 4. PRIMARY 5-READOUT INSTRUMENT STRIP (Rendered FIRST at top of #screen-root!)
    var baselineTotal = f.include2026 ? bundle.meta.rows_total : bundle.meta.rows_1990_2025;
    var allFourScopes = ["year", "state", "species", "damage"];
    var apThreeScopes = ["year", "state", "damage"];

    var kpiStripHtml =
      '<section class="fd-kpi-strip" aria-label="Primary flight-deck indicators">' +
      // Readout 1: Reports
      '<article class="fd-kpi-cell" title="Filtered strike reports (' + esc(scopeNote) + ')">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Reports</span>' + renderScopeIcons(allFourScopes, bundle, f) + "</div>" +
      '<div class="fd-kpi-num is-cyan">' + R.num(C.fmtInt(k.reports), "kpi.reports", "Filtered strike rows (" + scopeNote + ")", scopeNote) + "</div>" +
      '<div class="fd-kpi-sub">of ' + R.num(C.fmtInt(baselineTotal), "meta.audit", "Baseline rows in selected year mode") + " (" + esc(f.include2026 ? "incl. partial " + yb.partial : "complete years") + ")</div>" +
      "</article>" +

      // Readout 2: Damaging Share
      '<article class="fd-kpi-cell" title="Damaging share among strikes with recorded non-blank damage (blank U excluded)">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Damaging Share</span>' + renderScopeIcons(allFourScopes, bundle, f) + "</div>" +
      '<div class="fd-kpi-num is-amber">' + R.num(C.fmtPct(k.dmgShare), "kpi.dmg_share", C.fmtInt(k.damaging) + " damaging / " + C.fmtInt(k.known) + " known-damage strikes", scopeNote) + "</div>" +
      '<div class="fd-kpi-sub">' + R.num(C.fmtInt(k.damaging), "kpi.dmg_share") + " / " + R.num(C.fmtInt(k.known), "kpi.dmg_share") + " known damage</div>" +
      "</article>" +

      // Readout 3: Unknown Damage / S2 Fog
      '<article class="fd-kpi-cell" title="Blank/unknown damage code U share across filtered reports; drives S2 atmospheric sky haze">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Unknown / S2 Fog</span>' + renderScopeIcons(allFourScopes, bundle, f) + "</div>" +
      '<div class="fd-kpi-num">' + R.num(C.fmtPct(k.unkDmgShare), "kpi.unk_dmg", C.fmtInt(k.unkDmgCount) + " blank U / " + C.fmtInt(k.reports) + " filtered reports", scopeNote) + "</div>" +
      '<div class="fd-kpi-sub">' + R.num(C.fmtInt(k.unkDmgCount), "kpi.unk_dmg") + " blank U \u00B7 drives haze</div>" +
      '<div class="fd-kpi-bar" aria-hidden="true"><span style="width:' + ((unkVal || 0) * 100).toFixed(1) + '%;"></span></div>' +
      "</article>" +

      // Readout 4: Active Airports
      '<article class="fd-kpi-cell" title="Distinct tracked non-Foreign airports reporting under active Year, State, and Damage filters (Species Group filter does not apply)">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Active Airports</span>' + renderScopeIcons(apThreeScopes, bundle, f, "Responds to Year, State, and Damage filters (Species Group filter not applied)") + "</div>" +
      '<div class="fd-kpi-num">' + R.num(C.fmtInt(k.airportsReporting), "kpi.airports", "Distinct tracked airports with >=1 matching report", scopeNote) + "</div>" +
      '<div class="fd-kpi-sub">of ' + R.num(C.fmtInt(bundle.meta.airport_counts.ayd_cube_ge50_non_fn), "meta.audit") + " tracked airfields</div>" +
      "</article>" +

      // Readout 5: Fatal-Event Reports
      '<article class="fd-kpi-cell" title="Filtered strike reports with recorded fatalities (descriptive outcome only; never used as a model input)">' +
      '<div class="fd-kpi-top"><span class="fd-kpi-lbl">Fatal-Event Reports</span>' + renderScopeIcons(allFourScopes, bundle, f) + "</div>" +
      '<div class="fd-kpi-num">' + R.num(C.fmtInt(k.fatalReports), "kpi.fatal", "Filtered strike rows with recorded fatalities", scopeNote) + "</div>" +
      '<div class="fd-kpi-sub">Descriptive \u00B7 ' + R.num(C.fmtInt(k.serious), "kpi.dmg_share") + " serious (S/D)</div>" +
      "</article>" +
      "</section>";

    // 5. COMPACT CONTROL BAR + COLLAPSIBLE FILTERS DRAWER
    var activeFilterCount = countActiveFilterDims(bundle, f);
    var activeAny = activeFilterCount > 0;
    var y0Opts = "", y1Opts = "";
    for (var yrOpt = yb.min; yrOpt <= yb.max; yrOpt++) {
      y0Opts += '<option value="' + yrOpt + '"' + (yrOpt === f.yearMin ? " selected" : "") + ">" + yrOpt + "</option>";
      y1Opts += '<option value="' + yrOpt + '"' + (yrOpt === f.yearMax ? " selected" : "") + ">" + yrOpt + "</option>";
    }

    // Active removable chips (only shown when >= 1 filter is active to keep default above-the-fold razor-tight)
    var activeChips = [];
    if (f.yearMin !== yb.min || f.yearMax !== yb.max) {
      activeChips.push(
        '<span class="chip chip-info">' + ICONS.year + " " + f.yearMin + "\u2013" + f.yearMax +
        '<button type="button" class="chip-remove" data-rm="years" aria-label="Reset year range">\u2715</button></span>'
      );
    }
    if (f.include2026) {
      activeChips.push(
        '<span class="chip chip-warn">' + yb.partial + " partial" +
        '<button type="button" class="chip-remove" data-rm="p26" aria-label="Exclude partial ' + yb.partial + '">\u2715</button></span>'
      );
    }
    for (var fsi = 0; fsi < f.states.length; fsi++) {
      var sIdxChip = f.states[fsi];
      activeChips.push(
        '<span class="chip">' + ICONS.state + " " + esc(bundle.dict.states[sIdxChip]) +
        '<button type="button" class="chip-remove" data-rm="state" data-val="' + sIdxChip + '" aria-label="Remove state ' + esc(bundle.dict.states[sIdxChip]) + '">\u2715</button></span>'
      );
    }
    for (var fgi = 0; fgi < f.groups.length; fgi++) {
      var gIdxChip = f.groups[fgi];
      var gNameChip = bundle.dict.groups[gIdxChip];
      activeChips.push(
        '<span class="chip">' + esc((CP.SPECIES_EMOJI[gNameChip] || "") + " " + gNameChip) +
        '<button type="button" class="chip-remove" data-rm="group" data-val="' + gIdxChip + '" aria-label="Remove species group ' + esc(gNameChip) + '">\u2715</button></span>'
      );
    }
    for (var fdi = 0; fdi < f.damages.length; fdi++) {
      var dIdxChip = f.damages[fdi];
      var dCodeChip = bundle.dict.damage[dIdxChip];
      activeChips.push(
        '<span class="chip"><span class="fd-dmg-dot" style="background:' + DMG_COLORS[dCodeChip] + '"></span>' + esc(CP.DAMAGE_LABELS[dCodeChip] || dCodeChip) +
        '<button type="button" class="chip-remove" data-rm="damage" data-val="' + dIdxChip + '" aria-label="Remove damage code ' + esc(dCodeChip) + '">\u2715</button></span>'
      );
    }
    if (f.selectedAirport !== null && bundle.dict.airports[f.selectedAirport]) {
      var selApChip = bundle.dict.airports[f.selectedAirport];
      activeChips.push(
        '<span class="chip chip-info">Airport: ' + esc(selApChip.id) +
        '<button type="button" class="chip-remove" data-rm="selap" aria-label="Close airport detail ' + esc(selApChip.id) + '">\u2715</button></span>'
      );
    }
    for (var cai = 0; cai < f.compareAirports.length; cai++) {
      var caIdxChip = f.compareAirports[cai];
      var cApChip = bundle.dict.airports[caIdxChip];
      if (cApChip) {
        activeChips.push(
          '<span class="chip chip-info">Compare: ' + esc(cApChip.id) +
          '<button type="button" class="chip-remove" data-rm="cmpap" data-val="' + caIdxChip + '" aria-label="Remove ' + esc(cApChip.id) + ' from comparison">\u2715</button></span>'
        );
      }
    }

    // Collapsible Multi-Select Drawer HTML (desktop expands multi-select states/species/damage; mobile also includes years + airport search)
    var drawerHtml = "";
    if (ui.drawerOpen) {
      var grpChipsHtml = "";
      for (var gi = 0; gi < bundle.dict.groups.length; gi++) {
        var gn = bundle.dict.groups[gi];
        var gAct = f.groups.indexOf(gi) >= 0;
        grpChipsHtml +=
          '<button type="button" class="chip chip-btn' + (gAct ? " active" : "") + '" data-toggle-group="' + gi + '" aria-pressed="' + gAct + '">' +
          esc((CP.SPECIES_EMOJI[gn] || "") + " " + gn) + "</button>";
      }
      var dmgChipsHtml = "";
      for (var di = 0; di < bundle.dict.damage.length; di++) {
        var dc = bundle.dict.damage[di];
        var dAct = f.damages.indexOf(di) >= 0;
        dmgChipsHtml +=
          '<button type="button" class="chip chip-btn' + (dAct ? " active" : "") + '" data-toggle-dmg="' + di + '" aria-pressed="' + dAct + '">' +
          '<span class="fd-dmg-dot" style="background:' + DMG_COLORS[dc] + '"></span>' + esc(CP.DAMAGE_LABELS[dc] || dc) + "</button>";
      }

      drawerHtml =
        '<div class="fd-drawer" id="fd-filters-drawer" role="region" aria-label="Filter cockpit controls">' +
        // Mobile-only year & airport quick row inside collapsible drawer
        '<div class="fd-drawer-mobile-top">' +
        '<div class="fd-year-seg" style="flex-wrap:wrap;">' +
        '<span class="fd-micro-label">' + ICONS.year + " Years</span>" +
        '<select id="fd-y0-mob" class="fd-select" aria-label="Start year (mobile)">' + y0Opts + "</select>" +
        '<span style="color:var(--text-muted);">\u2013</span>' +
        '<select id="fd-y1-mob" class="fd-select" aria-label="End year (mobile)">' + y1Opts + "</select>" +
        '<button type="button" id="fd-p26-mob" class="fd-pill-toggle" aria-pressed="' + Boolean(f.include2026) + '">' +
        '<span class="fd-p26-dot" aria-hidden="true"></span>+' + yb.partial + " Partial</button>" +
        "</div>" +
        '<div class="fd-ap-wrap" style="max-width:100%;">' +
        '<label class="sr-only" for="fd-ap-search-mob">Search airport for detail or compare up to 3</label>' +
        '<input id="fd-ap-search-mob" class="fd-ap-input" type="search" autocomplete="off" placeholder="Search airport ICAO / city to inspect or compare..." value="' + esc(ui.apSearchQuery) + '"/>' +
        '<div id="fd-ap-results-mob" class="fd-ap-drop" style="display:' + (ui.apSearchOpen && ui.apSearchQuery.trim() ? "flex" : "none") + ';">' +
        (ui.apSearchOpen && ui.apSearchQuery.trim() ? buildAirportSearchHtml(bundle, f, ui.apSearchQuery, C, esc) : "") +
        "</div>" +
        "</div>" +
        "</div>" +

        '<div class="fd-drawer-grid">' +
        // Col 1: States & Territories
        '<div class="fd-drawer-col">' +
        '<div class="fd-drawer-head">' +
        '<span class="fd-micro-label">' + ICONS.state + " States &amp; Territories</span>" +
        '<div class="chip-row">' +
        '<button type="button" class="fd-mini-tab' + (ui.drawerStateTab === "US" ? " active" : "") + '" data-st-tab="US">US</button>' +
        '<button type="button" class="fd-mini-tab' + (ui.drawerStateTab === "TERR" ? " active" : "") + '" data-st-tab="TERR">Terr</button>' +
        '<button type="button" class="fd-mini-tab' + (ui.drawerStateTab === "OTHER" ? " active" : "") + '" data-st-tab="OTHER">Other</button>' +
        '<button type="button" class="fd-mini-tab' + (ui.drawerStateTab === "ALL" ? " active" : "") + '" data-st-tab="ALL">All</button>' +
        "</div></div>" +
        '<input type="search" id="fd-st-search" class="input" style="min-height:38px;padding:4px 10px;font-size:12px;" placeholder="Filter state code (TX, CA, PR, Unknown)..." value="' + esc(ui.drawerStateQuery) + '" aria-label="Filter state chips"/>' +
        '<div class="fd-state-scroll" id="fd-st-chip-grid">' + buildStateDrawerChipsHtml(bundle, f) + "</div>" +
        "</div>" +

        // Col 2: Wildlife Species Groups
        '<div class="fd-drawer-col">' +
        '<div class="fd-drawer-head"><span class="fd-micro-label">' + ICONS.species + " Wildlife Species Groups</span>" +
        (f.groups.length ? '<button type="button" class="btn btn-sm btn-ghost" id="fd-clear-groups" style="min-height:28px;">Clear</button>' : "") + "</div>" +
        '<div class="chip-row">' + grpChipsHtml + "</div>" +
        "</div>" +

        // Col 3: Recorded Damage Levels
        '<div class="fd-drawer-col">' +
        '<div class="fd-drawer-head"><span class="fd-micro-label">' + ICONS.damage + " Damage Level</span>" +
        (f.damages.length ? '<button type="button" class="btn btn-sm btn-ghost" id="fd-clear-dmgs" style="min-height:28px;">Clear</button>' : "") + "</div>" +
        '<div class="chip-row">' + dmgChipsHtml + "</div>" +
        '<div class="fd-panel-sub">Blank damage records are coded <strong>U</strong> and excluded from damaging-share denominators.</div>' +
        "</div>" +
        "</div>" +
        "</div>";
    }

    var flightBtnLabel = ui.flightPlaying
      ? '<span class="fd-live-dot" aria-hidden="true"></span>' + ICONS.stop + ' <span>Stop Flight \u00B7 ' + (ui.flightSnap ? ui.flightSnap.year : yb.min) + "</span>"
      : ICONS.play + " <span>Play Year Flight (20s)</span>";

    // Assign id="btn-reset-filters" uniquely: on empty state button when empty, or on bar reset button when non-empty
    var barResetId = k.reports === 0 ? "fd-bar-reset" : "btn-reset-filters";

    var controlBarHtml =
      '<section class="fd-ctrl-shell" aria-label="Flight controls and dataset filters">' +
      '<div class="fd-ctrl-bar">' +
      '<button type="button" id="fd-play-flight" class="fd-flight-btn' + (ui.flightPlaying ? " is-playing" : "") + '" aria-pressed="' + Boolean(ui.flightPlaying) + '">' +
      flightBtnLabel + "</button>" +

      '<span class="fd-ctrl-div" aria-hidden="true"></span>' +

      // Desktop single-line quick bar (open by default on desktop > 640px)
      '<div class="fd-desktop-inline">' +
      '<div class="fd-year-seg">' +
      '<label class="fd-micro-label" for="fd-y0" title="Filter by Year Range">' + ICONS.year + " Years</label>" +
      '<select id="fd-y0" class="fd-select" aria-label="Start year">' + y0Opts + "</select>" +
      '<span style="color:var(--text-muted);font-weight:700;">\u2013</span>' +
      '<select id="fd-y1" class="fd-select" aria-label="End year">' + y1Opts + "</select>" +
      '<button type="button" id="fd-p26" class="fd-pill-toggle" aria-pressed="' + Boolean(f.include2026) + '" title="Opt-in toggle for partial ' + yb.partial + ' reports">' +
      '<span class="fd-p26-dot" aria-hidden="true"></span>+' + yb.partial + "</button>" +
      "</div>" +
      '<div class="fd-ap-wrap">' +
      '<label class="sr-only" for="fd-ap-search">Search airport for detail or compare up to 3</label>' +
      '<input id="fd-ap-search" class="fd-ap-input" type="search" autocomplete="off" placeholder="Airport ICAO / city (compare up to 3)..." value="' + esc(ui.apSearchQuery) + '"/>' +
      '<div id="fd-ap-results" class="fd-ap-drop" style="display:' + (ui.apSearchOpen && ui.apSearchQuery.trim() ? "flex" : "none") + ';">' +
      (ui.apSearchOpen && ui.apSearchQuery.trim() ? buildAirportSearchHtml(bundle, f, ui.apSearchQuery, C, esc) : "") +
      "</div>" +
      "</div>" +
      '<button type="button" id="fd-season-btn" class="fd-season-btn" aria-expanded="' + Boolean(ui.seasonInfoOpen) + '" title="Why seasonal month filtering is unavailable">' +
      ICONS.info + " Season: N/A</button>" +
      "</div>" +

      '<button type="button" id="fd-filters-toggle" class="fd-drawer-btn" aria-expanded="' + Boolean(ui.drawerOpen) + '" aria-controls="fd-filters-drawer">' +
      ICONS.sliders + " <span>Filters (" + activeFilterCount + " active)</span>" +
      (activeFilterCount > 0 ? '<span class="fd-badge-cnt">' + activeFilterCount + "</span>" : "") +
      "</button>" +

      '<button type="button" id="' + barResetId + '" class="fd-reset-btn' + (activeAny ? " has-active" : "") + '">Reset</button>' +
      "</div>" +

      (ui.seasonInfoOpen
        ? '<div class="fd-season-note" role="status"><span><strong>Seasonal slicing unavailable:</strong> The verified FAA source tables record <code>incident_year</code> only \u2014 no month or day column exists, so migration-season filtering cannot be computed.</span>' +
          '<button type="button" class="chip-remove" id="fd-season-close" aria-label="Dismiss season notice">\u2715</button></div>'
        : "") +

      (activeChips.length > 0
        ? '<div class="fd-active-strip" aria-live="polite"><span class="fd-micro-label">Active:</span>' + activeChips.join("") + "</div>"
        : "") +

      drawerHtml +
      "</section>";

    // 6. CLEAN EMPTY-FILTER STATE (UI-7) with id="btn-reset-filters"
    if (k.reports === 0) {
      container.innerHTML =
        '<div class="fd-deck">' +
        kpiStripHtml +
        controlBarHtml +
        '<section class="fd-empty card-enter" role="status" aria-live="polite">' +
        '<span class="fd-micro-label" style="color:#F59E0B;">Zero Matching Records</span>' +
        '<h2 style="margin:0;color:#FFFFFF;font-size:20px;">No Wildlife Strike Records Match This Slice</h2>' +
        '<p style="margin:0;max-width:520px;color:var(--text-secondary);">' + esc(CP.pickEmptyLine("dashboard", ui.emptyVariant)) + "</p>" +
        '<button type="button" class="btn btn-primary" id="btn-reset-filters">Reset All Filters</button>' +
        "</section>" +
        "</div>";
      wireDashboardEvents(container, bundle, st, agg, stateByCode, rerender);
      return;
    }

    // 7. ASYMMETRIC 2:1 FLIGHT-DECK STAGE (Left 65% Murmuration Timeline Stage / Right 35% S2 Fog + Priorities)
    var fm = getFlightMeta(bundle);
    var activeScrubYear = ui.flightPlaying && ui.flightSnap ? ui.flightSnap.year : ui.scrubYear;
    var narr = buildFlightNarrationHtml(bundle, activeScrubYear, ui.flightSnap);
    var scrubSliderVal = activeScrubYear !== null ? activeScrubYear : fm.yMax;
    var initProgPct = activeScrubYear !== null
      ? Math.max(0, Math.min(100, ((activeScrubYear - fm.yMin) / Math.max(1, fm.yMax - fm.yMin)) * 100))
      : 100;

    var murMetrics = (root.StrikeMurmuration && root.StrikeMurmuration.getMetrics)
      ? root.StrikeMurmuration.getMetrics()
      : { activeBirds: 0, reportsPerBird: 0 };

    var stageBodyHtml = "";
    if (ui.stageMode === "table") {
      stageBodyHtml =
        '<div class="table-wrap" style="max-height:300px;overflow-y:auto;">' +
        '<table class="data-table"><thead><tr><th>Year</th><th class="num">Reports</th><th class="num">Known</th><th class="num">Damaging</th><th class="num">Damaging %</th><th class="num">Unknown %</th></tr></thead><tbody>' +
        agg.trend.map(function (t) {
          return (
            "<tr><td>" + R.num(String(t.year) + (t.isPartial ? " (partial)" : ""), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(t.reports), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(t.known), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(t.damaging), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(t.dmgShare), "chart.trend") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(t.unkShare), "chart.trend") + "</td></tr>"
          );
        }).join("") +
        "</tbody></table></div>";
    } else if (ui.stageMode === "murmuration") {
      stageBodyHtml =
        '<div class="fd-sky-viewport" aria-label="Open Murmuration sky observation viewport">' +
        '<span class="fd-reticle tl" aria-hidden="true"></span>' +
        '<span class="fd-reticle tr" aria-hidden="true"></span>' +
        '<span class="fd-reticle bl" aria-hidden="true"></span>' +
        '<span class="fd-reticle br" aria-hidden="true"></span>' +
        '<div class="fd-sky-hud-top">' +
        '<span class="fd-sky-pill"><span class="scale-dot" aria-hidden="true"></span>Live Timeline Formation \u00B7 ' +
        R.num(String(fm.yMin), "chart.trend") + "\u2013" + R.num(String(fm.yMax), "chart.trend") + "</span>" +
        '<span class="fd-sky-pill" id="fd-flight-year-badge">' +
        (activeScrubYear !== null ? ("Year " + R.num(String(activeScrubYear), "chart.trend") + (activeScrubYear === fm.yPartial ? " (partial)" : "")) : "All Years Active") +
        "</span>" +
        "</div>" +
        '<div class="fd-sky-center-note">' +
        (ui.flightCalmNote
          ? "Calm Mode active \u2014 static timeline formation rendered (toggle Calm off in topbar for 60 fps flight)"
          : "Transparent cockpit window \u2014 blue columns track annual volume; rising amber sparks mark damaging strikes") +
        "</div>" +
        '<div class="fd-sky-hud-bot">' +
        '<span>Scale: 1 bird = ' + R.num(C.fmtInt(murMetrics.reportsPerBird || 0), "murmuration.scale", "Reports represented per active bird") + " reports</span>" +
        '<span>Active flock: ' + R.num(C.fmtInt(murMetrics.activeBirds || 0), "murmuration.scale") + " birds</span>" +
        '<span><span style="color:#F59E0B;">\u25CF</span> Amber sparks = damaging strikes</span>' +
        "</div>" +
        "</div>";
    } else {
      stageBodyHtml =
        '<div class="fd-chart-well">' +
        C.renderTrendSVG(agg.trend) +
        "</div>";
    }

    var milestoneList = [
      { yr: fm.yMin, lbl: fm.yMin + " Baseline" },
      { yr: 2020, lbl: "2020 Dip" },
      { yr: fm.peakRec.year, lbl: fm.peakRec.year + " Peak" },
      { yr: fm.yPartial, lbl: fm.yPartial + " Partial" },
    ];

    var timelineStageHtml =
      '<article class="fd-panel fd-stage-left' + (ui.stageMode === "murmuration" ? " is-sky-mode" : "") + ' card-enter">' +
      '<div>' +
      '<div class="fd-panel-head">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title">Murmuration Timeline Stage ' + renderScopeIcons(allFourScopes, bundle, f) + "</h2>" +
      '<div class="fd-panel-sub">Annual reports &amp; known damaging share \u00B7 toggle Open Murmuration View to watch the 60 fps bird columns</div>' +
      "</div>" +
      '<div class="fd-seg-group" role="group" aria-label="Timeline display mode">' +
      '<button type="button" class="fd-seg-btn" data-stage-mode="chart" aria-pressed="' + (ui.stageMode === "chart") + '">' + ICONS.chart + " Chart Overlay</button>" +
      '<button type="button" class="fd-seg-btn" data-stage-mode="murmuration" aria-pressed="' + (ui.stageMode === "murmuration") + '">' + ICONS.sky + " Open Murmuration</button>" +
      '<button type="button" class="fd-seg-btn" data-stage-mode="table" aria-pressed="' + (ui.stageMode === "table") + '">' + ICONS.table + " Data Table</button>" +
      "</div>" +
      "</div>" +
      stageBodyHtml +
      "</div>" +

      // Live Year Flight Progress Scrubber + Computed Narration Console
      '<div class="fd-flight-console">' +
      '<div class="fd-flight-row">' +
      '<div class="fd-flight-milestones" role="group" aria-label="Timeline narrative milestones">' +
      '<button type="button" class="fd-ms-btn' + (activeScrubYear === null ? " active" : "") + '" data-scrub-year="all">Full Arc</button>' +
      milestoneList.map(function (ms) {
        return '<button type="button" class="fd-ms-btn' + (activeScrubYear === ms.yr ? " active" : "") + '" data-scrub-year="' + ms.yr + '">' + esc(ms.lbl) + "</button>";
      }).join("") +
      "</div>" +
      '<div class="fd-scrub-track-wrap" style="flex:1 1 180px;max-width:280px;">' +
      '<label class="sr-only" for="fd-flight-range">Scrub timeline year</label>' +
      '<input id="fd-flight-range" class="fd-scrub-range" type="range" min="' + fm.yMin + '" max="' + fm.yMax + '" step="1" value="' + scrubSliderVal + '"/>' +
      '<span class="fd-micro-label" id="fd-flight-year-readout" style="color:#FFFFFF;min-width:34px;text-align:right;">' + (activeScrubYear !== null ? activeScrubYear : fm.yMin + "\u2013" + fm.yCompleteMax) + "</span>" +
      "</div>" +
      "</div>" +
      '<div class="fd-progress-rail" aria-hidden="true"><div class="fd-progress-fill" id="fd-flight-fill" style="width:' + initProgPct.toFixed(1) + '%;"></div></div>' +
      '<div class="fd-narration-box' + (narr.isAmber ? " is-amber" : "") + '" id="fd-flight-narration" aria-live="polite">' +
      '<div id="fd-flight-caption">' + narr.textHtml + "</div>" +
      '<div class="fd-narration-meta" id="fd-flight-metrics">' + narr.metaHtml + "</div>" +
      "</div>" +
      "</div>" +
      "</article>";

    // Right 35% Dock: S2 Fog Gauge + Data-Derived Action Priorities
    var fogGaugeCardHtml =
      '<article class="fd-panel card-enter" aria-label="S2 Fog of the Unknown gauge">' +
      '<div class="fd-panel-head" style="padding-bottom:8px;margin-bottom:8px;">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title">S2 Fog Gauge ' + renderScopeIcons(allFourScopes, bundle, f) + "</h2>" +
      '<div class="fd-panel-sub">Missingness telemetry driving sky visibility</div>' +
      "</div>" +
      '<span class="fd-micro-label" style="color:#8DD4F8;">' + R.num(C.fmtPct(k.unkDmgShare), "sky.haze", C.fmtInt(k.unkDmgCount) + " / " + C.fmtInt(k.reports)) + " HAZE</span>" +
      "</div>" +
      '<div class="chart-box">' + renderS2FogGaugeSVG(k, C) + "</div>" +
      '<div class="fd-fog-metrics">' +
      '<div class="fd-fog-cell"><span class="fd-fog-val">' + R.num(C.fmtPct(k.unkDmgShare), "sky.haze", "Blank U rows / filtered reports") + '</span><span class="fd-fog-lbl">Blank U Dmg</span></div>' +
      '<div class="fd-fog-cell"><span class="fd-fog-val">' + R.num(C.fmtPct(k.unkSpShare), "insight.cards", "Unknown bird rows / filtered reports") + '</span><span class="fd-fog-lbl">Unknown Bird</span></div>' +
      '<div class="fd-fog-cell"><span class="fd-fog-val">' + R.num(C.fmtPct(k.unkStateShare), "insight.cards", "Unknown airport rows / filtered reports") + '</span><span class="fd-fog-lbl">ZZZZ Airport</span></div>' +
      "</div>" +
      "</article>";

    var maxPrioDmg = prio.topGroups.length > 0 ? Math.max(1, prio.topGroups[0].damaging) : 1;
    var prioGroupsHtml = prio.topGroups.length > 0
      ? prio.topGroups.map(function (pg, idx) {
          var pctW = Math.max(8, (pg.damaging / maxPrioDmg) * 100);
          var barCol = pg.dmgShare >= 0.35 ? "#D55E00" : (pg.dmgShare >= 0.15 ? "#F59E0B" : "#56B4E9");
          var emo = CP.SPECIES_EMOJI[pg.name] || "";
          return (
            '<div class="fd-prio-row">' +
            '<div class="fd-prio-top">' +
            "<span><strong>#" + (idx + 1) + " " + esc(emo + " " + pg.name) + "</strong></span>" +
            "<span>" + R.num(C.fmtInt(pg.damaging), "panel.priorities", "Damaging strikes in scope") + " dmg (" +
            R.num(C.fmtPct(pg.dmgShare), "panel.priorities", C.fmtInt(pg.damaging) + " / " + C.fmtInt(pg.known) + " known") + ")</span>" +
            "</div>" +
            '<div class="fd-prio-bar" aria-hidden="true"><span style="width:' + pctW.toFixed(1) + "%;background:" + barCol + ';"></span></div>' +
            '<div class="fd-prio-meta">' +
            "<span>Known n=" + R.num(C.fmtInt(pg.known), "panel.priorities") + "</span>" +
            "<span>95% CI: " + R.num(C.fmtPct(pg.ciLo), "panel.priorities") + "\u2013" + R.num(C.fmtPct(pg.ciHi), "panel.priorities") + "</span>" +
            "</div>" +
            "</div>"
          );
        }).join("")
      : '<div class="fd-ok-note">No damaging species-group records in this priority scope.</div>';

    var deltaSign = prio.delta5 > 0 ? "+" : "";
    var deltaPctTxt = prio.pctChange5 !== null ? (deltaSign + (prio.pctChange5 * 100).toFixed(1) + "%") : "\u2014";
    var deltaCol = prio.delta5 > 0 ? "#FFC6A5" : (prio.delta5 < 0 ? "#8EFFDA" : "#CFE0F7");
    var prioScopeIcons = f.selectedAirport !== null ? ["state"] : ["state"];

    var prioCardHtml =
      '<article class="fd-panel fd-card-col card-enter" style="flex:1;">' +
      '<div>' +
      '<div class="fd-panel-head" style="padding-bottom:8px;margin-bottom:8px;">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title">Action Priorities ' + renderScopeIcons(prioScopeIcons, bundle, f, "Computed across complete years for active scope: " + prio.scopeLabel) + "</h2>" +
      '<div class="fd-panel-sub">' + esc(prio.scopeLabel) + " \u00B7 n=" + R.num(C.fmtInt(prio.totalReports), "panel.priorities", "Complete-year reports in scope") + "</div>" +
      "</div>" +
      '<span class="fd-ev-badge fd-ev-' + esc(prio.evidence) + '">' + esc(prio.evidence) + "</span>" +
      "</div>" +
      '<div class="fd-micro-label">Top Damaging Wildlife Groups</div>' +
      '<div class="fd-prio-list">' + prioGroupsHtml + "</div>" +
      '<div class="fd-micro-label" style="margin-bottom:5px;">5-Year Damaging Shift (2021\u20132025 vs 2016\u20132020)</div>' +
      '<div class="fd-delta-strip">' +
      '<div class="fd-delta-cell"><div class="fd-delta-lbl">Recent vs Prior 5y</div><div class="fd-delta-num">' +
      R.num(C.fmtInt(prio.dmgLast5), "panel.priorities") + ' <span style="font-size:11px;color:var(--text-muted);font-weight:600;">vs ' +
      R.num(C.fmtInt(prio.dmgPrev5), "panel.priorities") + "</span></div></div>" +
      '<div class="fd-delta-cell"><div class="fd-delta-lbl">Net Shift</div><div class="fd-delta-num" style="color:' + deltaCol + ';">' +
      R.num(deltaSign + C.fmtInt(prio.delta5), "panel.priorities") + ' <span style="font-size:11px;">(' +
      R.num(deltaPctTxt, "panel.priorities") + ")</span></div></div>" +
      "</div>" +
      "</div>" +
      (prio.unkSpWarning
        ? '<div class="fd-warn-note" role="status"><strong>Species Attribution Limit:</strong> ' +
          R.num(C.fmtPct(prio.unkSpShare), "panel.priorities", "Unknown bird share in scope") +
          " logged as Unknown bird.</div>"
        : '<div class="fd-ok-note">Unknown bird share: ' +
          R.num(C.fmtPct(prio.unkSpShare), "panel.priorities", "Unknown bird share in scope") +
          " in scope.</div>") +
      "</article>";

    var rightDockHtml = '<div class="fd-dock-right">' + fogGaugeCardHtml + prioCardHtml + "</div>";

    // 8. 2-COLUMN INSTRUMENT ROW: Top Species Damaging Share + Severity by Era
    var qualSpecies = agg.groups.filter(function (g) { return g.known >= SPECIES_MIN_KNOWN; }).sort(function (a, b) { return b.reports - a.reports; });
    var hiddenSpeciesCount = agg.groups.length - qualSpecies.length;
    var speciesBodyHtml = "";
    if (qualSpecies.length === 0) {
      speciesBodyHtml = '<div class="empty-state" style="margin:8px 0;">No species groups meet the minimum known-damage sample floor for Wilson 95% confidence intervals.</div>';
    } else if (st.tableViews.species) {
      speciesBodyHtml =
        '<div class="table-wrap" style="max-height:330px;overflow-y:auto;">' +
        '<table class="data-table"><thead><tr><th>Species Group</th><th class="num">Reports</th><th class="num">Known</th><th class="num">Damaging %</th><th class="num">95% Wilson CI</th><th class="num">Unknown %</th></tr></thead><tbody>' +
        qualSpecies.map(function (g) {
          var emo = CP.SPECIES_EMOJI[g.name] || "";
          return (
            "<tr><td>" + esc(emo + " " + g.name) + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(g.reports), "chart.species") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(g.known), "chart.species") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(g.dmgShare), "chart.species") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(g.ciLo), "chart.species") + "\u2013" + R.num(C.fmtPct(g.ciHi), "chart.species") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(g.unkShare), "chart.species") + "</td></tr>"
          );
        }).join("") +
        "</tbody></table></div>";
    } else {
      speciesBodyHtml = '<div class="fd-chart-well">' + C.renderSpeciesBarsSVG(agg.groups) + "</div>";
    }

    var spSummaryHtml = "";
    if (qualSpecies.length > 0) {
      var topRateSp = qualSpecies.slice().sort(function (a, b) { return b.dmgShare - a.dmgShare; })[0];
      spSummaryHtml =
        '<div class="chart-summary">Highest rate: <strong>' + esc(topRateSp.name) + "</strong> at " +
        R.num(C.fmtPct(topRateSp.dmgShare), "chart.species") + " (95% CI " +
        R.num(C.fmtPct(topRateSp.ciLo), "chart.species") + "\u2013" + R.num(C.fmtPct(topRateSp.ciHi), "chart.species") +
        ", n=" + R.num(C.fmtInt(topRateSp.known), "chart.species") + ")." +
        (hiddenSpeciesCount > 0 ? " " + R.num(String(hiddenSpeciesCount), "chart.species") + " low-n groups hidden." : "") +
        "</div>";
    }

    var speciesPanelHtml =
      '<article class="fd-panel fd-card-col card-enter">' +
      '<div>' +
      '<div class="fd-panel-head">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title">Top Species Damaging Share ' + renderScopeIcons(allFourScopes, bundle, f) + "</h2>" +
      '<div class="fd-panel-sub">95% Wilson confidence intervals over known-damage strikes (sorted by volume)</div>' +
      "</div>" +
      '<div class="fd-actions">' +
      '<button type="button" class="btn btn-sm" data-toggle-table="species" aria-pressed="' + Boolean(st.tableViews.species) + '">' +
      (st.tableViews.species ? "View as Chart" : "View as Table") + "</button>" +
      "</div></div>" +
      speciesBodyHtml +
      "</div>" +
      spSummaryHtml +
      "</article>";

    // Severity Mix by Era
    var sevBodyHtml = "";
    if (!agg.severityByEra || agg.severityByEra.length === 0) {
      sevBodyHtml = '<div class="empty-state">No era severity breakdown available for current filters.</div>';
    } else if (st.tableViews.severity) {
      sevBodyHtml =
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Era</th><th class="num">Total</th>' +
        bundle.dict.damage.map(function (dc) { return '<th class="num">' + esc(dc) + "</th>"; }).join("") +
        "</tr></thead><tbody>" +
        agg.severityByEra.map(function (er) {
          return (
            "<tr><td><strong>" + esc(er.era) + "</strong></td>" +
            '<td class="num">' + R.num(C.fmtInt(er.total), "chart.severity") + "</td>" +
            er.breakdown.map(function (b) {
              return '<td class="num">' + R.num(C.fmtPct(b.share), "chart.severity", C.fmtInt(b.count) + " / " + C.fmtInt(er.total)) + "</td>";
            }).join("") +
            "</tr>"
          );
        }).join("") +
        "</tbody></table></div>";
    } else {
      var eraRowsHtml = agg.severityByEra.map(function (er) {
        var bMap = {};
        for (var bi = 0; bi < er.breakdown.length; bi++) bMap[er.breakdown[bi].code] = er.breakdown[bi];
        var dmgSum = (bMap.M ? bMap.M.count : 0) + (bMap["M?"] ? bMap["M?"].count : 0) + (bMap.S ? bMap.S.count : 0) + (bMap.D ? bMap.D.count : 0);
        var dmgAllShare = er.total > 0 ? dmgSum / er.total : 0;
        return (
          '<div class="fd-era-row">' +
          "<span><strong>" + esc(er.era) + "</strong> \u00B7 " + R.num(C.fmtInt(er.total), "chart.severity") + "</span>" +
          '<div class="fd-era-pills">' +
          '<span><span class="fd-sw" style="background:' + DMG_COLORS.N + ';"></span>None ' + R.num(C.fmtPct(bMap.N ? bMap.N.share : 0), "chart.severity") + "</span>" +
          '<span><span class="fd-sw" style="background:' + DMG_COLORS.S + ';"></span>Dmg ' + R.num(C.fmtPct(dmgAllShare), "chart.severity") + "</span>" +
          '<span><span class="fd-sw" style="background:' + DMG_COLORS.U + ';"></span>U ' + R.num(C.fmtPct(bMap.U ? bMap.U.share : 0), "chart.severity") + "</span>" +
          "</div></div>"
        );
      }).join("");
      sevBodyHtml =
        '<div class="fd-chart-well">' + C.renderSeverityMixSVG(agg.severityByEra) + "</div>" +
        '<div class="fd-era-list">' + eraRowsHtml + "</div>";
    }

    var severityPanelHtml =
      '<article class="fd-panel fd-card-col card-enter">' +
      '<div>' +
      '<div class="fd-panel-head">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title">Severity by Era ' + renderScopeIcons(allFourScopes, bundle, f) + "</h2>" +
      '<div class="fd-panel-sub">Stacked share of era total across N, M, M?, S, D, and blank U</div>' +
      "</div>" +
      '<div class="fd-actions">' +
      '<button type="button" class="btn btn-sm" data-toggle-table="severity" aria-pressed="' + Boolean(st.tableViews.severity) + '">' +
      (st.tableViews.severity ? "View as Chart" : "View as Table") + "</button>" +
      "</div></div>" +
      sevBodyHtml +
      "</div>" +
      '<div class="chart-summary">Coding shift across eras shows why raw counts and severity shares must be read alongside blank-U volume.</div>' +
      "</article>";

    // 9. US STATE TILE MAP + 6 COMPACT DIAGNOSTIC TAKEAWAYS (CLEAN HAIRLINE LIST)
    var stateMapBodyHtml = "";
    if (st.tableViews.states) {
      var stRows = agg.states.filter(function (s) { return s.reports > 0; }).sort(function (a, b) { return b.reports - a.reports; });
      stateMapBodyHtml =
        '<div class="table-wrap" style="max-height:360px;overflow-y:auto;">' +
        '<table class="data-table"><thead><tr><th>State</th><th>Region</th><th class="num">Reports</th><th class="num">Known</th><th class="num">Damaging</th><th class="num">Damaging %</th><th class="num">Wilson LB</th></tr></thead><tbody>' +
        stRows.map(function (s) {
          var isAct = f.states.indexOf(s.s) >= 0;
          return (
            '<tr class="clickable' + (isAct ? " selected-row" : "") + '" data-toggle-state="' + s.s + '">' +
            "<td><strong>" + esc(s.code) + "</strong></td>" +
            "<td>" + esc(s.region) + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(s.reports), "chart.states") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(s.known), "chart.states") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(s.damaging), "chart.states") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(s.known > 0 ? s.dmgShare : null), "chart.states") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(s.known > 0 ? s.ciLo : null), "chart.states") + "</td></tr>"
          );
        }).join("") +
        "</tbody></table></div>";
    } else {
      var tilesHtml = CP.US_TILE_MAP.map(function (pos) {
        var rec = stateByCode[pos.code];
        var stIdx = rec ? rec.s : -1;
        var isAct = stIdx >= 0 && f.states.indexOf(stIdx) >= 0;
        var bg = stateColorFor(rec);
        var tier = rec ? stateVolumeTier(rec.reports, maxStateLog) : 0;
        var tip = rec
          ? pos.code + ": " + C.fmtInt(rec.reports) + " reports, " + (rec.known > 0 ? C.fmtPct(rec.dmgShare) + " damaging of " + C.fmtInt(rec.known) + " known" : "no known damage")
          : pos.code + ": no matching reports";
        var pctTxt = rec && rec.known > 0 ? Math.round(rec.dmgShare * 100) + "%" : "";
        return (
          '<button type="button" class="fd-tile-slot' + (isAct ? " active" : "") + '"' +
          ' style="grid-row:' + pos.r + ";grid-column:" + pos.c + ';"' +
          ' data-toggle-state="' + stIdx + '" data-inspect-state="' + stIdx + '"' +
          ' aria-pressed="' + isAct + '" aria-label="' + esc(tip) + '" title="' + esc(tip) + '">' +
          '<span class="fd-tile-box tier-' + tier + '" style="background:' + bg + ';">' +
          "<span>" + esc(pos.code) + "</span>" +
          (pctTxt ? '<span class="fd-tile-pct">' + esc(pctTxt) + "</span>" : "") +
          "</span>" +
          "</button>"
        );
      }).join("");

      var stripCodes = CP.TERRITORY_CODES.concat(["Unknown", "FN"]);
      var terrHtml = stripCodes.map(function (code) {
        var rec = stateByCode[code];
        if (!rec) return "";
        var isAct = f.states.indexOf(rec.s) >= 0;
        var bg = stateColorFor(rec);
        var tip = code + " (" + rec.region + "): " + C.fmtInt(rec.reports) + " reports, damaging " + C.fmtPct(rec.known > 0 ? rec.dmgShare : null);
        return (
          '<button type="button" class="fd-terr-chip' + (isAct ? " active" : "") + '"' +
          ' style="background:' + bg + ';" data-toggle-state="' + rec.s + '" data-inspect-state="' + rec.s + '"' +
          ' aria-pressed="' + isAct + '" title="' + esc(tip) + '">' + esc(code) + "</button>"
        );
      }).join("");

      var inspRec = ui.inspectedStateIdx !== null ? agg.states[ui.inspectedStateIdx] : null;
      stateMapBodyHtml =
        '<div class="fd-map-legend">' +
        '<div class="fd-legend-group"><span>Damaging %:</span>' +
        STATE_COLOR_STEPS.map(function (stStep) {
          return '<span><span class="fd-sw" style="background:' + stStep.bg + ';"></span>' + esc(stStep.label) + "</span>";
        }).join("") +
        "</div>" +
        '<div class="fd-legend-group"><span>Tile scale = volume \u00B7 Click tile to filter state</span></div>' +
        "</div>" +
        '<div class="fd-tile-grid" role="group" aria-label="US 50 states and DC tile map">' + tilesHtml + "</div>" +
        '<div class="territories-strip"><span class="fd-micro-label">Territories &amp; Non-US:</span>' + terrHtml + "</div>" +
        '<div class="fd-state-inspector" id="fd-state-inspector">' + buildStateInspectorHtml(inspRec, R, C, esc) + "</div>";
    }

    var stateMapPanelHtml =
      '<article class="fd-panel fd-card-col card-enter">' +
      '<div>' +
      '<div class="fd-panel-head">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title">US State Tile Map &amp; Territories ' + renderScopeIcons(allFourScopes, bundle, f) + "</h2>" +
      '<div class="fd-panel-sub">Color = damaging share; tile area = log report volume; inline % shown per state</div>' +
      "</div>" +
      '<div class="fd-actions">' +
      (f.states.length ? '<button type="button" class="btn btn-sm btn-ghost" id="fd-clear-states">Clear States</button>' : "") +
      '<button type="button" class="btn btn-sm" data-toggle-table="states" aria-pressed="' + Boolean(st.tableViews.states) + '">' +
      (st.tableViews.states ? "View Map" : "View as Table") + "</button>" +
      "</div></div>" +
      stateMapBodyHtml +
      "</div></article>";

    // 6 Compact Diagnostic Takeaways (clean hairline logbook list)
    var takeaways = buildDiagnosticTakeaways(bundle, agg, f, R, C, CP);
    var diagnosticsPanelHtml =
      '<article class="fd-panel card-enter" aria-label="Diagnostic takeaways">' +
      '<div class="fd-panel-head">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title">Diagnostic Takeaways ' + renderScopeIcons(allFourScopes, bundle, f) + "</h2>" +
      '<div class="fd-panel-sub">Six live-computed observations \u00B7 click any underlined number for its S1 receipt</div>' +
      "</div>" +
      "</div>" +
      '<ol class="fd-diag-list">' +
      takeaways.map(function (tk) {
        var isHowOpen = ui.openHowId === tk.id;
        return (
          '<li class="fd-diag-item">' +
          '<div class="fd-diag-head">' +
          '<span class="fd-diag-title"><span class="fd-diag-pip" style="background:' + tk.color + ';"></span>' + esc(tk.label) + "</span>" +
          '<div class="fd-actions">' +
          (tk.airportIdx !== undefined && tk.airportIdx !== null
            ? '<button type="button" class="fd-how-btn" style="color:#8DD4F8;border-color:rgba(86,180,233,0.40);" data-open-ap="' + tk.airportIdx + '">Inspect ' + esc(bundle.dict.airports[tk.airportIdx].id) + " \u2192</button>"
            : "") +
          '<button type="button" class="fd-how-btn" data-how-id="' + tk.id + '" aria-expanded="' + isHowOpen + '">Formula</button>' +
          "</div></div>" +
          '<p class="fd-diag-body">' + tk.body + "</p>" +
          (isHowOpen ? '<div class="fd-how-pop" role="region" aria-label="Calculation methodology">' + esc(TAKEAWAY_FORMULAS[tk.id]) + "</div>" : "") +
          "</li>"
        );
      }).join("") +
      "</ol>" +
      "</article>";

    // 10. INLINE AIRPORT COMPARE (up to 3) & AIRPORT DETAIL PANELS
    var compareDrawerHtml = "";
    if (f.compareAirports.length > 0) {
      compareDrawerHtml = buildAirportCompareHtml(bundle, st, agg, R, C, ST, CP, esc);
    }

    var detailDrawerHtml = "";
    if (f.selectedAirport !== null && bundle.dict.airports[f.selectedAirport]) {
      detailDrawerHtml = buildAirportDetailHtml(bundle, st, f.selectedAirport, R, C, ST, CP, esc);
    }

    // 11. FULL-WIDTH SEARCHABLE / SORTABLE AIRPORT LEADERBOARD
    var minN = st.dashSort.minN !== undefined ? st.dashSort.minN : DEFAULT_MIN_KNOWN;
    var sortedAirports = getFilteredSortedAirports(agg.airports, st.dashSort, ui.tableSearch);

    var leaderboardPanelHtml =
      '<section class="fd-panel card-enter" aria-label="Sortable airport leaderboard">' +
      '<div class="fd-panel-head">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title">Airport Leaderboard (Wilson 95% Lower-Bound Ranked) ' +
      renderScopeIcons(apThreeScopes, bundle, f, "Responds to Year, State, and Damage filters (tracked airfields >= 50 reports; Species Group filter not applied)") +
      "</h2>" +
      '<div class="fd-panel-sub">Tracked non-Foreign airfields (\u2265 50 total reports) \u00B7 Click any row to expand Airport Detail, Radar, and Simulator links</div>' +
      "</div>" +
      '<div class="fd-actions">' +
      '<span class="chip chip-info" id="fd-lb-count">' + R.num(C.fmtInt(sortedAirports.length), "table.airports") + " matching</span>" +
      (f.compareAirports.length === 0 && sortedAirports.length >= 2
        ? '<button type="button" class="btn btn-sm btn-primary" id="fd-cmp-top3">Compare Top 3</button>'
        : "") +
      "</div></div>" +
      '<div class="fd-lb-toolbar">' +
      '<input type="search" id="fd-lb-search" class="input fd-lb-search" placeholder="Search leaderboard by ICAO, airport name, or state..." value="' + esc(ui.tableSearch) + '" aria-label="Search airport leaderboard"/>' +
      '<div class="fd-minn-group" role="group" aria-label="Minimum known-damage sample filter">' +
      '<span class="fd-micro-label" style="margin-right:4px;">Min Known n:</span>' +
      [100, 50, 1].map(function (mn) {
        var act = minN === mn;
        var lbl = mn === 1 ? "All" : ("n \u2265 " + mn + (mn === 100 ? " (Default)" : ""));
        return '<button type="button" class="chip chip-btn' + (act ? " active" : "") + '" data-min-n="' + mn + '" aria-pressed="' + act + '">' + lbl + "</button>";
      }).join("") +
      "</div>" +
      "</div>" +
      '<div id="fd-lb-table-wrap">' + buildLeaderboardTableHtml(sortedAirports, st, f, R, C, esc) + "</div>" +
      "</section>";

    // Assemble Asymmetric Flight-Deck Cockpit Hierarchy
    container.innerHTML =
      '<div class="fd-deck">' +
      kpiStripHtml +
      controlBarHtml +
      '<section class="fd-stage-grid" aria-label="Murmuration timeline stage and priorities">' + timelineStageHtml + rightDockHtml + "</section>" +
      '<section class="fd-split-2" aria-label="Species damaging share and severity by era">' + speciesPanelHtml + severityPanelHtml + "</section>" +
      '<section class="fd-geo-grid" aria-label="US state tile map and diagnostic takeaways">' + stateMapPanelHtml + diagnosticsPanelHtml + "</section>" +
      compareDrawerHtml +
      detailDrawerHtml +
      leaderboardPanelHtml +
      "</div>";

    wireDashboardEvents(container, bundle, st, agg, stateByCode, rerender);
  }

  /* ---- Sub-builders ---- */
  function buildStateDrawerChipsHtml(bundle, f) {
    var esc = root.StrikeReceipts.escHtml;
    var q = (ui.drawerStateQuery || "").trim().toLowerCase();
    var out = [];
    for (var i = 0; i < bundle.dict.states.length; i++) {
      var code = bundle.dict.states[i];
      var reg = bundle.dict.state_regions[i];
      if (ui.drawerStateTab === "US" && reg !== "US") continue;
      if (ui.drawerStateTab === "TERR" && reg !== "US territory") continue;
      if (ui.drawerStateTab === "OTHER" && (reg === "US" || reg === "US territory")) continue;
      if (q && code.toLowerCase().indexOf(q) < 0 && reg.toLowerCase().indexOf(q) < 0) continue;
      var act = f.states.indexOf(i) >= 0;
      out.push(
        '<button type="button" class="chip chip-btn' + (act ? " active" : "") +
        '" style="min-height:32px;padding:2px 9px;" data-toggle-state="' + i + '" aria-pressed="' + act + '">' +
        esc(code) + "</button>"
      );
    }
    return out.length > 0 ? out.join("") : '<span class="fd-panel-sub">No states match that query.</span>';
  }

  function buildAirportSearchHtml(bundle, f, query, C, esc) {
    var R = root.StrikeReceipts;
    var q = query.trim().toLowerCase();
    var matches = [];
    var aps = bundle.dict.airports;
    for (var i = 0; i < aps.length; i++) {
      var a = aps[i];
      if (!a.in_ayd) continue;
      if (
        a.id.toLowerCase().indexOf(q) >= 0 ||
        a.name.toLowerCase().indexOf(q) >= 0 ||
        a.state.toLowerCase().indexOf(q) >= 0
      ) {
        matches.push({ idx: i, a: a });
        if (matches.length >= 10) break;
      }
    }
    if (matches.length === 0) {
      return '<div class="fd-panel-sub" style="padding:8px;">No matching tracked airports found.</div>';
    }
    return matches.map(function (m) {
      var inCmp = f.compareAirports.indexOf(m.idx) >= 0;
      var cmpDisabled = !inCmp && f.compareAirports.length >= 3;
      return (
        '<div class="fd-ap-item">' +
        '<button type="button" class="fd-ap-item-main" data-pick-ap="' + m.idx + '">' +
        "<strong>" + esc(m.a.id) + "</strong> \u00B7 " + esc(m.a.state) +
        '<span class="fd-ap-item-sub">' + esc(m.a.name) + "</span>" +
        "</button>" +
        '<span class="fd-panel-sub" style="white-space:nowrap;">' + R.num(C.fmtInt(m.a.n_full), "table.airports", "Complete-year reports at " + m.a.id) + "</span>" +
        '<button type="button" class="btn btn-sm' + (inCmp ? " btn-primary" : "") + '" style="min-height:30px;padding:0 8px;" data-toggle-cmp="' + m.idx + '"' + (cmpDisabled ? " disabled" : "") + ">" +
        (inCmp ? "\u2713 Cmp" : "+ Cmp") + "</button>" +
        "</div>"
      );
    }).join("");
  }

  function buildStateInspectorHtml(rec, R, C, esc) {
    if (!rec) return "<span>Hover or focus any state tile to inspect its computed statistics.</span>";
    return (
      "<span><strong>" + esc(rec.code) + "</strong> (" + esc(rec.region) + "): " +
      R.num(C.fmtInt(rec.reports), "chart.states", "Filtered reports in " + rec.code) + " reports \u00B7 Damaging " +
      R.num(C.fmtPct(rec.known > 0 ? rec.dmgShare : null), "chart.states", C.fmtInt(rec.damaging) + " / " + C.fmtInt(rec.known) + " known") +
      " (95% CI " + R.num(C.fmtPct(rec.known > 0 ? rec.ciLo : null), "chart.states") + "\u2013" +
      R.num(C.fmtPct(rec.known > 0 ? rec.ciHi : null), "chart.states") + ")</span>" +
      '<span class="fd-micro-label">Click tile to filter</span>'
    );
  }

  function buildAirportDetailHtml(bundle, st, apIdx, R, C, ST, CP, esc) {
    var det = ST.getAirportDetail(bundle, apIdx, st.filters);
    var ap = det.airport;
    var totR = 0, totK = 0, totD = 0, totU = 0;
    for (var i = 0; i < det.yearly.length; i++) {
      totR += det.yearly[i].reports;
      totK += det.yearly[i].known;
      totD += det.yearly[i].damaging;
      totU += det.yearly[i].unknown;
    }
    var ci = ST.wilsonCI(totD, totK);
    var inCmp = st.filters.compareAirports.indexOf(apIdx) >= 0;
    var cmpFull = !inCmp && st.filters.compareAirports.length >= 3;
    var simTarget = ap.in_sim || (bundle.impact && bundle.impact.airport_te && bundle.impact.airport_te[String(apIdx)]) ? ap.id : "OTHER";

    var era0Lbl = (bundle.dict.eras && bundle.dict.eras[0]) || "Era 1";
    var era1Lbl = (bundle.dict.eras && bundle.dict.eras[1]) || "Era 2";
    var topMix = det.groupMix.slice(0, 8);
    var mixTableHtml = topMix.length > 0
      ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Species Group</th><th class="num">' + esc(era0Lbl) + '</th><th class="num">' + esc(era1Lbl) + '</th><th class="num">Damaging</th><th class="num">Dmg % (CI)</th></tr></thead><tbody>' +
        topMix.map(function (gm) {
          var emo = CP.SPECIES_EMOJI[gm.name] || "";
          return (
            "<tr><td>" + esc(emo + " " + gm.name) + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(gm.era0), "table.airports") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(gm.era1), "table.airports") + "</td>" +
            '<td class="num">' + R.num(C.fmtInt(gm.damaging), "table.airports") + "</td>" +
            '<td class="num">' + R.num(C.fmtPct(gm.known > 0 ? gm.dmgShare : null), "table.airports") +
            ' <span style="color:var(--text-muted);">[' + R.num(C.fmtPct(gm.known > 0 ? gm.ciLo : null), "table.airports") + "\u2013" + R.num(C.fmtPct(gm.known > 0 ? gm.ciHi : null), "table.airports") + "]</span></td></tr>"
          );
        }).join("") +
        "</tbody></table></div>"
      : '<div class="empty-state" style="padding:14px;">No species-group rows match active species and damage filters at this airport.</div>';

    return (
      '<section class="fd-panel fd-detail-panel card-enter" id="fd-airport-detail" aria-label="Airport detail panel">' +
      '<div class="fd-panel-head">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title"><span style="font-family:var(--font-mono);color:#56B4E9;">' + esc(ap.id) + "</span> \u2014 " + esc(ap.name + " (" + ap.state + ")") + " " +
      renderScopeIcons(["year", "species", "damage"], bundle, st.filters, "Yearly history responds to Year & Damage filters; era mix responds to Species & Damage filters") +
      "</h2>" +
      '<div class="fd-panel-sub">' +
      (ap.eligible ? "Eligible for RadarNet live inference" : "Below RadarNet training floor (honestly flagged as Insufficient History in Radar)") +
      "</div></div>" +
      '<div class="fd-actions">' +
      '<button type="button" class="btn btn-sm btn-primary" data-deep-nav="#radar?a=' + encodeURIComponent(ap.id) + '&y=2025">Open in Radar \u2192</button>' +
      '<button type="button" class="btn btn-sm" data-deep-nav="#sim?a=' + encodeURIComponent(simTarget) + '">Open in Simulator \u2192</button>' +
      '<button type="button" class="btn btn-sm" data-toggle-cmp="' + apIdx + '"' + (cmpFull ? " disabled" : "") + ">" + (inCmp ? "\u2713 Comparing" : "+ Compare") + "</button>" +
      '<button type="button" class="btn btn-sm btn-ghost" id="fd-close-detail" aria-label="Close airport detail">\u2715 Close</button>' +
      "</div></div>" +
      '<div class="fd-detail-kpis">' +
      '<div class="fd-detail-kpi"><div class="fd-delta-lbl">Reports</div><div class="fd-delta-num">' + R.num(C.fmtInt(totR), "table.airports", "Filtered reports at " + ap.id) + "</div></div>" +
      '<div class="fd-detail-kpi"><div class="fd-delta-lbl">Damaging Share</div><div class="fd-delta-num" style="color:#F59E0B;">' + R.num(C.fmtPct(totK > 0 ? ci.p : null), "table.airports", C.fmtInt(totD) + " / " + C.fmtInt(totK) + " known") + "</div></div>" +
      '<div class="fd-detail-kpi"><div class="fd-delta-lbl">95% Wilson CI</div><div class="fd-delta-num">' + R.num(C.fmtPct(totK > 0 ? ci.lo : null), "table.airports") + "\u2013" + R.num(C.fmtPct(totK > 0 ? ci.hi : null), "table.airports") + "</div></div>" +
      '<div class="fd-detail-kpi"><div class="fd-delta-lbl">Unknown Damage (U)</div><div class="fd-delta-num">' + R.num(C.fmtPct(totR > 0 ? totU / totR : null), "table.airports") + "</div></div>" +
      "</div>" +
      '<div class="fd-detail-grid">' +
      '<div><div class="fd-micro-label" style="margin-bottom:6px;">Yearly Reports (Cyan) &amp; Damaging Strikes (Orange)</div>' +
      (totR > 0 ? '<div class="fd-chart-well">' + C.renderAirportHistorySVG(det.yearly) + "</div>" : '<div class="empty-state">No yearly reports in selected range.</div>') +
      "</div>" +
      '<div><div class="fd-micro-label" style="margin-bottom:6px;">Species-Group Mix by Era</div>' + mixTableHtml + "</div>" +
      "</div></section>"
    );
  }

  function buildAirportCompareHtml(bundle, st, agg, R, C, ST, CP, esc) {
    var details = st.filters.compareAirports.map(function (idx) {
      return { idx: idx, det: ST.getAirportDetail(bundle, idx, st.filters) };
    });
    var sharedMax = 1;
    for (var i = 0; i < details.length; i++) {
      var ys = details[i].det.yearly;
      for (var j = 0; j < ys.length; j++) {
        if (ys[j].reports > sharedMax) sharedMax = ys[j].reports;
      }
    }

    var cardsHtml = details.map(function (item) {
      var ap = item.det.airport;
      var totR = 0, totK = 0, totD = 0, totU = 0;
      for (var k = 0; k < item.det.yearly.length; k++) {
        totR += item.det.yearly[k].reports;
        totK += item.det.yearly[k].known;
        totD += item.det.yearly[k].damaging;
        totU += item.det.yearly[k].unknown;
      }
      var ci = ST.wilsonCI(totD, totK);
      var unkGrpIdx = bundle.dict.groups.indexOf("Unknown bird");
      var topGrp = item.det.groupMix.filter(function (g) { return g.g !== unkGrpIdx && g.damaging > 0; })[0] ||
        item.det.groupMix.filter(function (g) { return g.damaging > 0; })[0] || null;
      var simTarget = ap.in_sim || (bundle.impact && bundle.impact.airport_te && bundle.impact.airport_te[String(item.idx)]) ? ap.id : "OTHER";

      return (
        '<div class="fd-compare-item">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
        '<div><strong style="font-family:var(--font-mono);color:#56B4E9;font-size:15px;">' + esc(ap.id) + "</strong> " +
        '<span class="fd-panel-sub">' + esc(ap.state) + "</span>" +
        '<div style="font-size:12px;color:#FFFFFF;font-weight:600;">' + esc(ap.name) + "</div></div>" +
        '<button type="button" class="chip-remove" data-rm="cmpap" data-val="' + item.idx + '" aria-label="Remove ' + esc(ap.id) + ' from comparison">\u2715</button>' +
        "</div>" +
        '<div class="fd-chart-well">' + renderSharedAxisAirportSVG(item.det.yearly, sharedMax, C, ap.id) + "</div>" +
        '<div class="chip-row" style="font-size:11px;">' +
        '<span class="chip" style="min-height:26px;">Reports: ' + R.num(C.fmtInt(totR), "table.airports") + "</span>" +
        '<span class="chip" style="min-height:26px;">Dmg: ' + R.num(C.fmtPct(totK > 0 ? ci.p : null), "table.airports") + "</span>" +
        '<span class="chip" style="min-height:26px;">LB: ' + R.num(C.fmtPct(totK > 0 ? ci.lo : null), "table.airports") + "</span>" +
        '<span class="chip" style="min-height:26px;">U: ' + R.num(C.fmtPct(totR > 0 ? totU / totR : null), "table.airports") + "</span>" +
        "</div>" +
        '<div class="fd-panel-sub">Top damaging: ' +
        (topGrp ? "<strong>" + esc((CP.SPECIES_EMOJI[topGrp.name] || "") + " " + topGrp.name) + "</strong> (" + R.num(C.fmtInt(topGrp.damaging), "table.airports") + ")" : "None in slice") +
        "</div>" +
        '<div class="chip-row">' +
        '<button type="button" class="btn btn-sm btn-ghost" style="min-height:32px;" data-open-ap="' + item.idx + '">Detail</button>' +
        '<button type="button" class="btn btn-sm" style="min-height:32px;" data-deep-nav="#radar?a=' + encodeURIComponent(ap.id) + '&y=2025">Radar \u2192</button>' +
        '<button type="button" class="btn btn-sm" style="min-height:32px;" data-deep-nav="#sim?a=' + encodeURIComponent(simTarget) + '">Simulator \u2192</button>' +
        "</div>" +
        "</div>"
      );
    }).join("");

    return (
      '<section class="fd-panel card-enter" style="border-color:rgba(86,180,233,0.45);" aria-label="Airport side-by-side comparison">' +
      '<div class="fd-panel-head">' +
      '<div class="fd-panel-title-wrap">' +
      '<h2 class="fd-panel-title">Airport Comparison \u2014 Shared Vertical Scale ' +
      renderScopeIcons(["year", "species", "damage"], bundle, st.filters) + "</h2>" +
      '<div class="fd-panel-sub">Shared Y-axis: 0 to ' +
      R.num(C.fmtInt(sharedMax), "table.airports", "Maximum yearly report count among compared airports") + " annual reports</div>" +
      "</div>" +
      '<div class="fd-actions">' +
      '<span class="chip chip-info">' + R.num(String(details.length), "table.airports") + " / 3 selected</span>" +
      '<button type="button" class="btn btn-sm btn-ghost" id="fd-clear-cmp">Clear Compare</button>' +
      "</div></div>" +
      '<div class="fd-compare-grid">' + cardsHtml + "</div>" +
      "</section>"
    );
  }

  function getFilteredSortedAirports(rows, sortCfg, searchStr) {
    var minN = sortCfg.minN !== undefined ? sortCfg.minN : DEFAULT_MIN_KNOWN;
    var q = (searchStr || "").trim().toLowerCase();
    var out = rows.filter(function (r) {
      if (r.known < minN) return false;
      if (q && r.id.toLowerCase().indexOf(q) < 0 && r.name.toLowerCase().indexOf(q) < 0 && r.state.toLowerCase().indexOf(q) < 0) {
        return false;
      }
      return true;
    });

    var col = sortCfg.col || "wilsonLo";
    var dir = sortCfg.dir === "asc" ? 1 : -1;
    out.sort(function (a, b) {
      var av = a[col], bv = b[col];
      if (typeof av === "string" || typeof bv === "string") {
        return String(av).localeCompare(String(bv)) * dir;
      }
      var diff = (Number(av) || 0) - (Number(bv) || 0);
      if (diff !== 0) return diff * dir;
      return b.reports - a.reports;
    });
    return out;
  }

  function buildLeaderboardTableHtml(sortedRows, st, f, R, C, esc) {
    if (sortedRows.length === 0) {
      return (
        '<div class="empty-state">No airports match the active filters, search query, and minimum known-damage sample threshold. ' +
        "Try selecting a lower <strong>Min Known n</strong> threshold or clearing search.</div>"
      );
    }

    var sortCol = st.dashSort.col || "wilsonLo";
    var sortDir = st.dashSort.dir || "desc";
    function th(colKey, label, isNum) {
      var isCur = sortCol === colKey;
      var arrow = isCur ? (sortDir === "asc" ? " \u25B2" : " \u25BC") : "";
      var ariaSort = isCur ? (sortDir === "asc" ? "ascending" : "descending") : "none";
      return (
        '<th class="sortable' + (isNum ? " num" : "") + (colKey === "wilsonLo" ? " fd-col-hi" : "") +
        '" data-sort-col="' + colKey + '" aria-sort="' + ariaSort + '" tabindex="0">' + esc(label) + arrow + "</th>"
      );
    }

    var cap = ui.tableShowAll || ui.tableSearch.trim() ? sortedRows.length : Math.min(25, sortedRows.length);
    var bodyRows = [];
    for (var i = 0; i < cap; i++) {
      var r = sortedRows[i];
      var isSel = f.selectedAirport === r.a;
      var inCmp = f.compareAirports.indexOf(r.a) >= 0;
      var cmpDisabled = !inCmp && f.compareAirports.length >= 3;
      bodyRows.push(
        '<tr class="clickable' + (isSel ? " selected-row" : "") + '" data-row-ap="' + r.a + '">' +
        "<td>" + (i + 1) + "</td>" +
        '<td><strong style="font-family:var(--font-mono);color:#8DD4F8;">' + esc(r.id) + "</strong>" +
        (r.eligible ? '<span class="fd-elig-dot" title="RadarNet eligible airport"></span>' : "") +
        ' <span style="color:var(--text-secondary);">' + esc(r.name) + '</span> <span style="color:var(--text-muted);">(' + esc(r.state) + ")</span></td>" +
        '<td class="num">' + R.num(C.fmtInt(r.reports), "table.airports", "Filtered reports at " + r.id) + "</td>" +
        '<td class="num">' + R.num(C.fmtPct(r.known > 0 ? r.dmgShare : null), "table.airports", C.fmtInt(r.damaging) + " / " + C.fmtInt(r.known) + " known") + "</td>" +
        '<td class="num fd-col-hi">' + R.num(C.fmtPct(r.known > 0 ? r.wilsonLo : null), "table.airports", "95% Wilson lower bound at " + r.id + " (n=" + C.fmtInt(r.known) + ")") + "</td>" +
        '<td class="num">' + R.num(C.fmtPct(r.unkShare), "table.airports", C.fmtInt(r.unknown) + " / " + C.fmtInt(r.reports)) + "</td>" +
        '<td class="num">' + R.num(String(r.firstY), "table.airports") + "\u2013" + R.num(String(r.lastY), "table.airports") + "</td>" +
        '<td><div class="chip-row" style="justify-content:flex-end;flex-wrap:nowrap;">' +
        '<button type="button" class="btn btn-sm btn-ghost" style="min-height:30px;padding:0 8px;" data-open-ap="' + r.a + '">Detail</button>' +
        '<button type="button" class="btn btn-sm' + (inCmp ? " btn-primary" : "") + '" style="min-height:30px;padding:0 9px;" data-toggle-cmp="' + r.a + '"' + (cmpDisabled ? " disabled" : "") + ">" +
        (inCmp ? "\u2713 Cmp" : "+ Cmp") + "</button>" +
        "</div></td></tr>"
      );
    }

    var moreBtnHtml = "";
    if (sortedRows.length > 25 && !ui.tableSearch.trim()) {
      moreBtnHtml =
        '<div style="text-align:center;margin-top:12px;">' +
        '<button type="button" class="btn btn-sm" id="fd-lb-toggle-all">' +
        (ui.tableShowAll ? "Show Compact Top List" : "Expand Full Matching List") +
        "</button></div>";
    }

    return (
      '<div class="table-wrap">' +
      '<table class="data-table"><thead><tr>' +
      "<th>#</th>" +
      th("name", "Airport", false) +
      th("reports", "Reports", true) +
      th("dmgShare", "Damaging %", true) +
      th("wilsonLo", "Wilson 95% LB", true) +
      th("unkShare", "Unknown %", true) +
      th("lastY", "Active Span", true) +
      '<th class="num">Actions</th>' +
      "</tr></thead><tbody>" + bodyRows.join("") + "</tbody></table></div>" +
      moreBtnHtml
    );
  }

  /* ---- Live In-Place Flight Telemetry Updater (zero full rerender during 20s animation) ---- */
  function updateFlightHudInPlace(container, bundle, yearOrNull, liveSnap) {
    var fm = getFlightMeta(bundle);
    var narr = buildFlightNarrationHtml(bundle, yearOrNull, liveSnap);

    var capEl = container.querySelector("#fd-flight-caption");
    var metEl = container.querySelector("#fd-flight-metrics");
    var boxEl = container.querySelector("#fd-flight-narration");
    var fillEl = container.querySelector("#fd-flight-fill");
    var rangeEl = container.querySelector("#fd-flight-range");
    var readEl = container.querySelector("#fd-flight-year-readout");
    var badgeEl = container.querySelector("#fd-flight-year-badge");
    var playBtn = container.querySelector("#fd-play-flight");

    if (capEl) capEl.innerHTML = narr.textHtml;
    if (metEl) metEl.innerHTML = narr.metaHtml;
    if (boxEl) boxEl.classList.toggle("is-amber", Boolean(narr.isAmber));

    var pct = yearOrNull !== null
      ? Math.max(0, Math.min(100, ((yearOrNull - fm.yMin) / Math.max(1, fm.yMax - fm.yMin)) * 100))
      : 100;
    if (fillEl) fillEl.style.width = pct.toFixed(1) + "%";
    if (rangeEl && yearOrNull !== null) rangeEl.value = String(yearOrNull);
    if (readEl) {
      readEl.innerHTML = yearOrNull !== null
        ? root.StrikeReceipts.num(String(yearOrNull), "chart.trend")
        : (root.StrikeReceipts.num(String(fm.yMin), "chart.trend") + "\u2013" + root.StrikeReceipts.num(String(fm.yCompleteMax), "chart.trend"));
    }
    if (badgeEl) {
      badgeEl.innerHTML = yearOrNull !== null
        ? ("Year " + root.StrikeReceipts.num(String(yearOrNull), "chart.trend") + (yearOrNull === fm.yPartial ? " (partial)" : ""))
        : "All Years Active";
    }

    if (playBtn) {
      playBtn.classList.toggle("is-playing", Boolean(ui.flightPlaying));
      playBtn.setAttribute("aria-pressed", String(Boolean(ui.flightPlaying)));
      playBtn.innerHTML = ui.flightPlaying
        ? '<span class="fd-live-dot" aria-hidden="true"></span>' + ICONS.stop + " <span>Stop Flight \u00B7 " + (yearOrNull || fm.yMin) + "</span>"
        : ICONS.play + " <span>Play Year Flight (20s)</span>";
    }

    var msBtns = container.querySelectorAll("[data-scrub-year]");
    for (var i = 0; i < msBtns.length; i++) {
      var val = msBtns[i].getAttribute("data-scrub-year");
      var isAct = (yearOrNull === null && val === "all") || (yearOrNull !== null && val === String(yearOrNull));
      msBtns[i].classList.toggle("active", isAct);
    }
  }

  /* ---- Wire All Interactive Events Cleanly ---- */
  function wireDashboardEvents(container, bundle, st, agg, stateByCode, rerender) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var esc = R.escHtml;
    var yb = getYearBounds(bundle);
    var f = st.filters;

    function stopFlightQuietly() {
      if (ui.flightPlaying && root.StrikeMurmuration && root.StrikeMurmuration.stopYearFlight) {
        root.StrikeMurmuration.stopYearFlight();
      }
      ui.flightPlaying = false;
      ui.flightSnap = null;
      ui.flightCalmNote = false;
    }

    function doReset() {
      stopFlightQuietly();
      root.StrikeState.resetFilters();
      ui.apSearchQuery = "";
      ui.apSearchOpen = false;
      ui.tableSearch = "";
      ui.tableShowAll = false;
      ui.openHowId = null;
      ui.inspectedStateIdx = null;
      ui.scrubYear = null;
      ui.emptyVariant = (ui.emptyVariant + 1) % 3;
      st.dashSort.col = "wilsonLo";
      st.dashSort.dir = "desc";
      st.dashSort.minN = DEFAULT_MIN_KNOWN;
      rerender();
    }

    function launchFlight() {
      if (!root.StrikeMurmuration || !root.StrikeMurmuration.startYearFlight) return;
      var m = root.StrikeMurmuration.getMetrics ? root.StrikeMurmuration.getMetrics() : { calm: false };
      ui.stageMode = "murmuration";
      ui.flightCalmNote = Boolean(m.calm || st.calmMode);
      ui.flightPlaying = !ui.flightCalmNote;
      ui.scrubYear = yb.min;
      ui.flightSnap = null;

      rerender();

      root.StrikeMurmuration.startYearFlight(
        function onProgress(info) {
          if (!document.getElementById("fd-flight-caption")) return;
          ui.flightSnap = info;
          ui.scrubYear = info.year;
          updateFlightHudInPlace(container, bundle, info.year, info);
        },
        function onDone() {
          ui.flightPlaying = false;
          if (!document.getElementById("fd-flight-caption")) return;
          updateFlightHudInPlace(container, bundle, ui.scrubYear, ui.flightSnap);
        },
        { durationSec: 20 }
      );
    }

    // Play / Stop Year Flight (20s)
    var playBtn = container.querySelector("#fd-play-flight");
    if (playBtn) {
      playBtn.addEventListener("click", function () {
        if (ui.flightPlaying) {
          stopFlightQuietly();
          updateFlightHudInPlace(container, bundle, ui.scrubYear, ui.flightSnap);
        } else {
          launchFlight();
        }
      });
    }

    // Live Timeline Scrubber Range Input
    var scrubRange = container.querySelector("#fd-flight-range");
    if (scrubRange) {
      scrubRange.addEventListener("input", function () {
        if (ui.flightPlaying) stopFlightQuietly();
        var yrVal = parseInt(scrubRange.value, 10);
        if (!isNaN(yrVal)) {
          ui.scrubYear = yrVal;
          updateFlightHudInPlace(container, bundle, yrVal, null);
        }
      });
    }

    // Year Selects (desktop & mobile drawer)
    function wireYearPair(y0Id, y1Id, p26Id) {
      var y0El = container.querySelector(y0Id);
      var y1El = container.querySelector(y1Id);
      var p26El = container.querySelector(p26Id);
      if (y0El) {
        y0El.addEventListener("change", function () {
          stopFlightQuietly();
          var v = parseInt(y0El.value, 10) || yb.min;
          f.yearMin = Math.max(yb.min, Math.min(yb.max, v));
          if (f.yearMax < f.yearMin) f.yearMax = f.yearMin;
          rerender();
        });
      }
      if (y1El) {
        y1El.addEventListener("change", function () {
          stopFlightQuietly();
          var v = parseInt(y1El.value, 10) || yb.max;
          f.yearMax = Math.max(yb.min, Math.min(yb.max, v));
          if (f.yearMin > f.yearMax) f.yearMin = f.yearMax;
          rerender();
        });
      }
      if (p26El) {
        p26El.addEventListener("click", function () {
          stopFlightQuietly();
          f.include2026 = !f.include2026;
          rerender();
        });
      }
    }
    wireYearPair("#fd-y0", "#fd-y1", "#fd-p26");
    wireYearPair("#fd-y0-mob", "#fd-y1-mob", "#fd-p26-mob");

    // Collapsible Filters Drawer Toggle
    var drawerToggle = container.querySelector("#fd-filters-toggle");
    if (drawerToggle) {
      drawerToggle.addEventListener("click", function () {
        ui.drawerOpen = !ui.drawerOpen;
        rerender();
      });
    }

    // Season Info Toggle
    var seasonBtn = container.querySelector("#fd-season-btn");
    if (seasonBtn) {
      seasonBtn.addEventListener("click", function () {
        ui.seasonInfoOpen = !ui.seasonInfoOpen;
        rerender();
      });
    }
    var seasonClose = container.querySelector("#fd-season-close");
    if (seasonClose) {
      seasonClose.addEventListener("click", function () {
        ui.seasonInfoOpen = false;
        rerender();
      });
    }

    // Reset Buttons (control bar + empty state)
    var resetBtn = container.querySelector("#btn-reset-filters");
    if (resetBtn) resetBtn.addEventListener("click", doReset);
    var barResetBtn = container.querySelector("#fd-bar-reset");
    if (barResetBtn) barResetBtn.addEventListener("click", doReset);

    // Airport Search Inputs (desktop + mobile drawer, in-place without losing focus!)
    function wireAirportSearch(inputId, dropId) {
      var apInput = container.querySelector(inputId);
      var apDrop = container.querySelector(dropId);
      if (apInput && apDrop) {
        apInput.addEventListener("input", function () {
          ui.apSearchQuery = apInput.value;
          ui.apSearchOpen = Boolean(ui.apSearchQuery.trim());
          if (ui.apSearchOpen) {
            apDrop.innerHTML = buildAirportSearchHtml(bundle, f, ui.apSearchQuery, C, esc);
            apDrop.style.display = "flex";
          } else {
            apDrop.style.display = "none";
          }
        });
        apInput.addEventListener("focus", function () {
          if (apInput.value.trim()) {
            ui.apSearchOpen = true;
            apDrop.innerHTML = buildAirportSearchHtml(bundle, f, apInput.value, C, esc);
            apDrop.style.display = "flex";
          }
        });
      }
    }
    wireAirportSearch("#fd-ap-search", "#fd-ap-results");
    wireAirportSearch("#fd-ap-search-mob", "#fd-ap-results-mob");

    // State Drawer Search (in-place update without losing focus)
    var stSearch = container.querySelector("#fd-st-search");
    var stGrid = container.querySelector("#fd-st-chip-grid");
    if (stSearch && stGrid) {
      stSearch.addEventListener("input", function () {
        ui.drawerStateQuery = stSearch.value;
        stGrid.innerHTML = buildStateDrawerChipsHtml(bundle, f);
      });
    }

    // Leaderboard Live Search (in-place table update without losing focus)
    var lbSearch = container.querySelector("#fd-lb-search");
    var lbWrap = container.querySelector("#fd-lb-table-wrap");
    var lbCount = container.querySelector("#fd-lb-count");
    if (lbSearch && lbWrap) {
      lbSearch.addEventListener("input", function () {
        ui.tableSearch = lbSearch.value;
        var nextRows = getFilteredSortedAirports(agg.airports, st.dashSort, ui.tableSearch);
        lbWrap.innerHTML = buildLeaderboardTableHtml(nextRows, st, f, R, C, esc);
        if (lbCount) {
          lbCount.innerHTML = R.num(C.fmtInt(nextRows.length), "table.airports") + " matching";
        }
      });
    }

    // Live Hover / Focus State Tile Inspector (instant in-place update)
    var inspectorEl = container.querySelector("#fd-state-inspector");
    if (inspectorEl) {
      var tiles = container.querySelectorAll("[data-inspect-state]");
      for (var ti = 0; ti < tiles.length; ti++) {
        (function (el) {
          function inspect() {
            var idx = parseInt(el.getAttribute("data-inspect-state"), 10);
            if (!isNaN(idx) && agg.states[idx]) {
              ui.inspectedStateIdx = idx;
              inspectorEl.innerHTML = buildStateInspectorHtml(agg.states[idx], R, C, esc);
            }
          }
          el.addEventListener("mouseenter", inspect);
          el.addEventListener("focus", inspect);
        })(tiles[ti]);
      }
    }

    // Delegated Click Handler (strictly preserves S1 .ev-num Evidence Receipt clicks!)
    container.onclick = function (ev) {
      if (ev.target.closest && ev.target.closest(".ev-num")) return;

      // Close airport search dropdown when clicking outside
      if (ui.apSearchOpen && !ev.target.closest(".fd-ap-wrap")) {
        ui.apSearchOpen = false;
        var drops = container.querySelectorAll(".fd-ap-drop");
        for (var d = 0; d < drops.length; d++) drops[d].style.display = "none";
      }

      var el;

      // Stage view mode switcher (Chart Overlay / Open Murmuration / Data Table)
      el = ev.target.closest("[data-stage-mode]");
      if (el) {
        ui.stageMode = el.getAttribute("data-stage-mode") || "chart";
        rerender();
        return;
      }

      // Timeline milestone pills (in-place update)
      el = ev.target.closest("[data-scrub-year]");
      if (el) {
        if (ui.flightPlaying) stopFlightQuietly();
        var rawYr = el.getAttribute("data-scrub-year");
        ui.scrubYear = rawYr === "all" ? null : parseInt(rawYr, 10);
        updateFlightHudInPlace(container, bundle, ui.scrubYear, null);
        return;
      }

      // Remove active filter chip
      el = ev.target.closest("[data-rm]");
      if (el) {
        stopFlightQuietly();
        var rm = el.getAttribute("data-rm");
        var rv = parseInt(el.getAttribute("data-val"), 10);
        if (rm === "years") { f.yearMin = yb.min; f.yearMax = yb.max; }
        else if (rm === "p26") f.include2026 = false;
        else if (rm === "state") toggleArrayVal(f.states, rv);
        else if (rm === "group") toggleArrayVal(f.groups, rv);
        else if (rm === "damage") toggleArrayVal(f.damages, rv);
        else if (rm === "selap") f.selectedAirport = null;
        else if (rm === "cmpap") toggleArrayVal(f.compareAirports, rv);
        rerender();
        return;
      }

      // State drawer region tabs
      el = ev.target.closest("[data-st-tab]");
      if (el) {
        ui.drawerStateTab = el.getAttribute("data-st-tab");
        rerender();
        return;
      }

      // Toggle state filter (from drawer, tile map, territories strip, or state table)
      el = ev.target.closest("[data-toggle-state]");
      if (el) {
        var sIdx = parseInt(el.getAttribute("data-toggle-state"), 10);
        if (!isNaN(sIdx) && sIdx >= 0) {
          stopFlightQuietly();
          toggleArrayVal(f.states, sIdx);
          ui.inspectedStateIdx = sIdx;
          rerender();
        }
        return;
      }

      // Toggle species group filter
      el = ev.target.closest("[data-toggle-group]");
      if (el) {
        var gIdx = parseInt(el.getAttribute("data-toggle-group"), 10);
        if (!isNaN(gIdx)) {
          stopFlightQuietly();
          toggleArrayVal(f.groups, gIdx);
          rerender();
        }
        return;
      }

      // Toggle damage code filter
      el = ev.target.closest("[data-toggle-dmg]");
      if (el) {
        var dIdx = parseInt(el.getAttribute("data-toggle-dmg"), 10);
        if (!isNaN(dIdx)) {
          stopFlightQuietly();
          toggleArrayVal(f.damages, dIdx);
          rerender();
        }
        return;
      }

      // Clear buttons
      if (ev.target.closest("#fd-clear-states")) { stopFlightQuietly(); f.states = []; rerender(); return; }
      if (ev.target.closest("#fd-clear-groups")) { stopFlightQuietly(); f.groups = []; rerender(); return; }
      if (ev.target.closest("#fd-clear-dmgs")) { stopFlightQuietly(); f.damages = []; rerender(); return; }
      if (ev.target.closest("#fd-clear-cmp")) { f.compareAirports = []; rerender(); return; }
      if (ev.target.closest("#fd-close-detail")) { f.selectedAirport = null; rerender(); return; }

      // View-as-Table toggles (Species, Severity, States)
      el = ev.target.closest("[data-toggle-table]");
      if (el) {
        var tk = el.getAttribute("data-toggle-table");
        st.tableViews[tk] = !st.tableViews[tk];
        rerender();
        return;
      }

      // Diagnostic Formula disclosure toggle
      el = ev.target.closest("[data-how-id]");
      if (el) {
        var hid = el.getAttribute("data-how-id");
        ui.openHowId = ui.openHowId === hid ? null : hid;
        rerender();
        return;
      }

      // Pick airport from search dropdown
      el = ev.target.closest("[data-pick-ap]");
      if (el) {
        var pid = parseInt(el.getAttribute("data-pick-ap"), 10);
        if (!isNaN(pid)) {
          f.selectedAirport = pid;
          ui.apSearchOpen = false;
          ui.apSearchQuery = "";
          rerender();
          var pickedDet = document.getElementById("fd-airport-detail");
          if (pickedDet && pickedDet.scrollIntoView) pickedDet.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        return;
      }

      // Toggle Airport Compare (up to 3)
      el = ev.target.closest("[data-toggle-cmp]");
      if (el) {
        var cid = parseInt(el.getAttribute("data-toggle-cmp"), 10);
        if (!isNaN(cid)) {
          var exIdx = f.compareAirports.indexOf(cid);
          if (exIdx >= 0) f.compareAirports.splice(exIdx, 1);
          else if (f.compareAirports.length < 3) f.compareAirports.push(cid);
          rerender();
        }
        return;
      }

      // Compare Top 3 quick action
      if (ev.target.closest("#fd-cmp-top3")) {
        var topList = getFilteredSortedAirports(agg.airports, st.dashSort, ui.tableSearch).slice(0, 3);
        f.compareAirports = topList.map(function (r) { return r.a; });
        rerender();
        return;
      }

      // Deep links to Radar / Simulator
      el = ev.target.closest("[data-deep-nav]");
      if (el) {
        stopFlightQuietly();
        var targetHash = el.getAttribute("data-deep-nav");
        if (root.StrikeRouter && root.StrikeRouter.navigate) root.StrikeRouter.navigate(targetHash);
        else window.location.hash = targetHash;
        return;
      }

      // Open Airport Detail button
      el = ev.target.closest("[data-open-ap]");
      if (el) {
        var oid = parseInt(el.getAttribute("data-open-ap"), 10);
        if (!isNaN(oid)) {
          f.selectedAirport = oid;
          rerender();
          var detEl = document.getElementById("fd-airport-detail");
          if (detEl && detEl.scrollIntoView) detEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        return;
      }

      // Leaderboard Min Known n pills
      el = ev.target.closest("[data-min-n]");
      if (el) {
        st.dashSort.minN = parseInt(el.getAttribute("data-min-n"), 10) || DEFAULT_MIN_KNOWN;
        ui.tableShowAll = false;
        rerender();
        return;
      }

      // Leaderboard Show All toggle
      if (ev.target.closest("#fd-lb-toggle-all")) {
        ui.tableShowAll = !ui.tableShowAll;
        rerender();
        return;
      }

      // Leaderboard Sortable Header
      el = ev.target.closest("[data-sort-col]");
      if (el) {
        var nextCol = el.getAttribute("data-sort-col");
        if (st.dashSort.col === nextCol) {
          st.dashSort.dir = st.dashSort.dir === "desc" ? "asc" : "desc";
        } else {
          st.dashSort.col = nextCol;
          st.dashSort.dir = nextCol === "name" ? "asc" : "desc";
        }
        rerender();
        return;
      }

      // Clickable Airport Leaderboard Row
      el = ev.target.closest("tr[data-row-ap]");
      if (el && !ev.target.closest("button, a, .ev-num")) {
        var rap = parseInt(el.getAttribute("data-row-ap"), 10);
        if (!isNaN(rap)) {
          f.selectedAirport = rap;
          rerender();
          var rowDet = document.getElementById("fd-airport-detail");
          if (rowDet && rowDet.scrollIntoView) rowDet.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        return;
      }
    };

    // Keyboard activation for sortable headers
    container.onkeydown = function (ev) {
      if ((ev.key === "Enter" || ev.key === " ") && ev.target && ev.target.hasAttribute("data-sort-col")) {
        ev.preventDefault();
        ev.target.click();
      }
    };
  }

  root.StrikeDashboardScreen = {
    renderDashboard: renderDashboard,
  };
})(window);
