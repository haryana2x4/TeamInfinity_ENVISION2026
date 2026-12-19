/* ==========================================================================
   StrikeSense PS08 — Dashboard Screen (B-beta: Full-Width Executive Command
   Ribbon + Narrative-First Flow)
   Zero hardcoded stats, zero external URLs, every displayed data number
   wrapped in StrikeReceipts.num(...). Pure JS over bundle cubes.
   ========================================================================== */
(function (root) {
  "use strict";

  /* LAYOUT CONSTANT, NOT DATA — Damaging-share color ramp for state tile map (>= 4.5:1 contrast with white text) */
  var STATE_COLOR_STEPS = [
    { max: 0.08, bg: "#0D6E59", label: "Lower damaging share" },
    { max: 0.13, bg: "#1B6293", label: "Mid-low damaging share" },
    { max: 0.18, bg: "#9A5D00", label: "Elevated damaging share" },
    { max: 1.01, bg: "#B33E00", label: "Higher damaging share" },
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

  /* LAYOUT CONSTANT, NOT DATA — Insight card calculation notes (no typed-in stats) */
  var INSIGHT_FORMULAS = {
    I1: "Computed live from cubes.ysgd under active F1-F4 filters: total reports = sum(n); recorded-damage share = known / reports; damaging share = damaging / known (blank U excluded from denominator).",
    I2: "Compares earliest vs latest complete calendar year with matching rows in the active trend series (cubes.ysgd). Fold change = end reports / start reports; damaging share = damaging / known per year.",
    I3: "Ranks species groups in cubes.ysgd by recorded damaging count (excluding Unknown bird unless it is the only matching group) and computes binomial 95% Wilson confidence intervals over known-damage strikes.",
    I4: "Ranks US states and territories in cubes.ysgd by damaging count and by binomial 95% Wilson lower bound among states meeting the minimum known-damage sample threshold.",
    I5: "Measures three completeness limits directly in cubes.ysgd for the current slice: unknown-airport/blank-state share, blank/unknown-damage (U) share, and Unknown bird species share.",
    I6: "Identifies the airport in cubes.ayd with the highest 95% Wilson lower bound among airports meeting the minimum known-damage sample threshold (F1, F2, F4 applied; F3 species filter not applied).",
  };

  /* LAYOUT CONSTANT, NOT DATA — Minimum sample floor for Wilson rate ranking */
  var DEFAULT_MIN_KNOWN = 100;
  var SPECIES_MIN_KNOWN = 20;

  // Lightweight ephemeral UI state persisted across re-renders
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
  };

  /* Inject scoped stylesheet once so B-beta renders identically in any host page */
  function injectStylesOnce() {
    if (document.getElementById("bbeta-dash-styles")) return;
    var css = [
      ".bb-dash { display: flex; flex-direction: column; gap: var(--sp-4); width: 100%; max-width: 100%; min-width: 0; }",
      ".bb-dash > *, .bb-dash .card, .bb-row-hero > *, .bb-row-mid > *, .bb-sev-split > *, .bb-detail-grid > *, .bb-compare-grid > * { min-width: 0; max-width: 100%; }",
      ".bb-dash .card { background: rgba(10, 22, 46, 0.84); }",
      ".bb-dash .card-head { flex-wrap: wrap; }",
      /* Command Filter Ribbon */
      ".bb-ribbon { position: relative; z-index: 25; background: rgba(9, 21, 44, 0.90); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid var(--border-strong); border-top: 2px solid var(--accent); border-radius: var(--r-card); padding: 12px 16px; box-shadow: 0 12px 32px rgba(3, 10, 24, 0.45); }",
      ".bb-ribbon-bar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }",
      ".bb-ribbon-seg { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; max-width: 100%; }",
      ".bb-ribbon-div { width: 1px; height: 28px; background: var(--border); flex-shrink: 0; }",
      ".bb-rib-label { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: var(--text-muted); white-space: nowrap; }",
      ".bb-year-select { width: auto; min-width: 82px; min-height: 44px; padding: 6px 10px; border-radius: var(--r-sm); border: 1px solid var(--border); background: var(--bg-input); color: #FFFFFF; font-size: var(--t-xs); font-weight: 700; cursor: pointer; }",
      ".bb-year-select option { background: #0B1B33; color: #FFFFFF; }",
      ".bb-p26-btn { min-height: 44px; padding: 0 12px; border-radius: var(--r-pill); border: 1px solid var(--border); background: rgba(255,255,255,0.06); color: var(--text-secondary); font-size: var(--t-xs); font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: background var(--dur-hover) var(--ease), border-color var(--dur-hover) var(--ease); white-space: nowrap; }",
      ".bb-p26-btn:hover { background: rgba(255,255,255,0.12); color: #FFFFFF; }",
      ".bb-p26-btn[aria-pressed='true'] { background: var(--band-mod-bg); border-color: var(--band-mod); color: #FFE4A3; }",
      ".bb-p26-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--text-muted); }",
      ".bb-p26-btn[aria-pressed='true'] .bb-p26-dot { background: var(--band-mod); box-shadow: 0 0 8px var(--band-mod); }",
      /* F5 Airport Quick Search inside Ribbon */
      ".bb-ap-wrap { position: relative; flex: 1 1 210px; min-width: 190px; max-width: 310px; }",
      ".bb-ap-input { width: 100%; min-height: 44px; padding: 8px 12px; border-radius: var(--r-pill); border: 1px solid var(--border); background: var(--bg-input); color: #FFFFFF; font-size: var(--t-xs); }",
      ".bb-ap-input::placeholder { color: var(--text-muted); }",
      ".bb-ap-drop { position: absolute; left: 0; right: 0; top: calc(100% + 6px); z-index: 60; background: rgba(8, 19, 39, 0.98); border: 1.5px solid var(--accent); border-radius: var(--r-md); box-shadow: 0 18px 42px rgba(0,0,0,0.65); max-height: 290px; overflow-y: auto; padding: 6px; display: flex; flex-direction: column; gap: 4px; }",
      ".bb-ap-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 9px; border-radius: var(--r-sm); background: rgba(255,255,255,0.04); font-size: var(--t-xs); }",
      ".bb-ap-item:hover { background: rgba(86, 180, 233, 0.16); }",
      ".bb-ap-item-main { flex: 1; min-width: 0; cursor: pointer; background: none; border: none; text-align: left; padding: 0; color: var(--text-primary); }",
      ".bb-ap-item-main strong { color: var(--accent); }",
      ".bb-ap-item-sub { display: block; font-size: 11px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }",
      /* Drawer toggle & badges */
      ".bb-more-btn { min-height: 44px; padding: 0 14px; border-radius: var(--r-pill); border: 1px solid var(--border-strong); background: rgba(86,180,233,0.14); color: #FFFFFF; font-size: var(--t-xs); font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; transition: background var(--dur-hover) var(--ease); }",
      ".bb-more-btn:hover { background: rgba(86,180,233,0.24); }",
      ".bb-more-btn[aria-expanded='true'] { background: var(--accent); color: #061529; border-color: var(--accent); }",
      ".bb-count-pill { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: var(--r-pill); background: rgba(6, 21, 41, 0.55); color: #FFFFFF; font-size: 11px; font-weight: 800; }",
      ".bb-season-btn { min-height: 44px; padding: 0 12px; border-radius: var(--r-pill); border: 1px solid rgba(86,180,233,0.45); background: rgba(86,180,233,0.10); color: #D7F0FF; font-size: var(--t-xs); font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }",
      ".bb-season-btn:hover { background: rgba(86,180,233,0.20); }",
      ".bb-season-note { margin-top: 8px; padding: 9px 12px; border-radius: var(--r-sm); background: rgba(86,180,233,0.12); border: 1px solid rgba(86,180,233,0.40); font-size: var(--t-xs); color: #D7F0FF; display: flex; justify-content: space-between; align-items: center; gap: 10px; }",
      ".bb-reset-btn { min-height: 44px; padding: 0 14px; border-radius: var(--r-pill); border: 1px solid var(--border); background: rgba(255,255,255,0.06); color: var(--text-secondary); font-size: var(--t-xs); font-weight: 700; cursor: pointer; white-space: nowrap; margin-left: auto; }",
      ".bb-reset-btn.has-active { border-color: var(--band-mod); color: #FFE4A3; background: var(--band-mod-bg); }",
      ".bb-reset-btn:hover { background: rgba(255,255,255,0.15); color: #FFFFFF; }",
      /* Active Filter Chips Strip */
      ".bb-active-strip { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 10px; padding-top: 9px; border-top: 1px solid rgba(255,255,255,0.10); font-size: var(--t-xs); }",
      ".bb-scope-pill { color: var(--text-muted); font-size: var(--t-xs); display: inline-flex; align-items: center; gap: 6px; }",
      /* Collapsible More Filters Drawer */
      ".bb-drawer { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); display: grid; grid-template-columns: 1.15fr 1.25fr 0.85fr; gap: var(--sp-4); }",
      ".bb-drawer-col { display: flex; flex-direction: column; gap: 8px; min-width: 0; }",
      ".bb-drawer-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }",
      ".bb-state-scroll { max-height: 158px; overflow-y: auto; display: flex; flex-wrap: wrap; gap: 5px; padding: 4px 2px; }",
      ".bb-mini-tab { min-height: 30px; padding: 0 9px; border-radius: var(--r-pill); border: 1px solid var(--border); background: transparent; color: var(--text-muted); font-size: 11px; font-weight: 700; cursor: pointer; }",
      ".bb-mini-tab.active { background: var(--accent-soft); border-color: var(--accent); color: #FFFFFF; }",
      ".bb-dmg-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; border: 1px solid rgba(255,255,255,0.35); }",
      /* KPI Hero Strip */
      ".bb-kpi-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--sp-3); }",
      ".bb-kpi { position: relative; background: rgba(10, 22, 46, 0.86); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid var(--border); border-top: 3px solid var(--accent); border-radius: var(--r-card); padding: 14px 16px 12px; box-shadow: var(--shadow-card); display: flex; flex-direction: column; justify-content: space-between; gap: 4px; transition: transform var(--dur-hover) var(--ease), border-color var(--dur-hover) var(--ease); }",
      ".bb-kpi:hover { transform: translateY(-2px); border-color: var(--border-strong); }",
      ".bb-kpi-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }",
      ".bb-kpi-val { font-size: var(--t-xl); font-weight: 800; color: #FFFFFF; line-height: 1.15; letter-spacing: -0.02em; margin: 2px 0; }",
      ".bb-kpi-sub { font-size: var(--t-xs); color: var(--text-secondary); line-height: 1.35; }",
      ".bb-kpi-bar { width: 100%; height: 4px; border-radius: 99px; background: rgba(255,255,255,0.12); overflow: hidden; margin-top: 4px; }",
      ".bb-kpi-bar > span { display: block; height: 100%; border-radius: 99px; background: var(--dmg-U); }",
      ".bb-applies-tag { font-size: 10px; font-weight: 700; color: var(--text-muted); background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); padding: 2px 7px; border-radius: var(--r-pill); white-space: nowrap; }",
      /* Narrative Grid Rows */
      ".bb-row-hero { display: grid; grid-template-columns: minmax(0, 2fr) minmax(300px, 1fr); gap: var(--sp-4); align-items: stretch; }",
      ".bb-row-mid { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); gap: var(--sp-4); align-items: stretch; }",
      ".bb-card-flex { display: flex; flex-direction: column; justify-content: space-between; }",
      ".bb-card-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; flex-shrink: 0; }",
      ".bb-drift-strip { margin-top: 10px; padding: 9px 12px; border-radius: var(--r-sm); background: rgba(7, 17, 36, 0.58); border-left: 3px solid var(--band-mod); font-size: var(--t-xs); color: var(--text-secondary); }",
      /* Priorities Panel */
      ".bb-prio-scope { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }",
      ".bb-ev-badge { padding: 3px 10px; border-radius: var(--r-pill); font-size: 11px; font-weight: 800; border: 1px solid transparent; }",
      ".bb-ev-High { background: var(--band-low-bg); border-color: var(--band-low); color: #8EFFDA; }",
      ".bb-ev-Medium { background: var(--band-mod-bg); border-color: var(--band-mod); color: #FFE4A3; }",
      ".bb-ev-Low { background: var(--band-high-bg); border-color: var(--band-high); color: #FFC6A5; }",
      ".bb-prio-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }",
      ".bb-prio-row { background: rgba(7, 17, 36, 0.56); border: 1px solid rgba(255,255,255,0.12); border-radius: var(--r-sm); padding: 9px 11px; }",
      ".bb-prio-row-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: var(--t-xs); }",
      ".bb-prio-bar { width: 100%; height: 5px; border-radius: 99px; background: rgba(255,255,255,0.10); margin: 6px 0 4px; overflow: hidden; }",
      ".bb-prio-bar > span { display: block; height: 100%; border-radius: 99px; }",
      ".bb-prio-meta { font-size: 11px; color: var(--text-muted); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; }",
      ".bb-delta-box { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }",
      ".bb-delta-cell { background: rgba(7, 17, 36, 0.56); border: 1px solid rgba(255,255,255,0.11); border-radius: var(--r-sm); padding: 8px 10px; }",
      ".bb-delta-lbl { font-size: 11px; color: var(--text-muted); }",
      ".bb-delta-num { font-size: var(--t-md); font-weight: 800; color: #FFFFFF; }",
      ".bb-warn-box { background: var(--band-mod-bg); border: 1px solid var(--band-mod); border-radius: var(--r-sm); padding: 8px 11px; font-size: var(--t-xs); color: #FFE4A3; }",
      ".bb-ok-box { background: rgba(7, 17, 36, 0.50); border: 1px solid rgba(255,255,255,0.12); border-radius: var(--r-sm); padding: 8px 11px; font-size: var(--t-xs); color: var(--text-secondary); }",
      /* State Tile Map (colour = damaging share, inner scale = reports volume class) */
      ".bb-map-legend { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--text-secondary); margin-bottom: 8px; }",
      ".bb-legend-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }",
      ".bb-sw { display: inline-block; width: 12px; height: 12px; border-radius: 3px; border: 1px solid rgba(255,255,255,0.3); vertical-align: middle; }",
      ".bb-tile-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); grid-template-rows: repeat(8, 38px); gap: 4px; }",
      ".bb-tile-slot { position: relative; padding: 0; margin: 0; border: none; background: transparent; display: flex; align-items: center; justify-content: center; cursor: pointer; min-width: 0; min-height: 36px; }",
      ".bb-tile-box { display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 6px; border: 1px solid rgba(255,255,255,0.22); color: #FFFFFF; font-weight: 800; font-size: 11px; line-height: 1; transition: transform var(--dur-hover) var(--ease), border-color var(--dur-hover) var(--ease), box-shadow var(--dur-hover) var(--ease); }",
      ".bb-tile-box.tier-0 { width: 72%; height: 72%; opacity: 0.45; }",
      ".bb-tile-box.tier-1 { width: 76%; height: 76%; }",
      ".bb-tile-box.tier-2 { width: 85%; height: 85%; }",
      ".bb-tile-box.tier-3 { width: 93%; height: 93%; }",
      ".bb-tile-box.tier-4 { width: 100%; height: 100%; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.32); }",
      ".bb-tile-slot:hover .bb-tile-box, .bb-tile-slot:focus-visible .bb-tile-box { transform: scale(1.08); border-color: #FFFFFF; z-index: 3; }",
      ".bb-tile-slot.active .bb-tile-box { border: 2px solid #FFFFFF; box-shadow: 0 0 0 2px var(--accent); }",
      ".bb-state-inspector { margin-top: 10px; padding: 8px 12px; border-radius: var(--r-sm); background: rgba(7, 17, 36, 0.62); border: 1px solid rgba(255,255,255,0.14); font-size: var(--t-xs); color: var(--text-secondary); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }",
      ".bb-terr-chip { min-height: 32px; padding: 0 10px; border-radius: var(--r-pill); border: 1px solid rgba(255,255,255,0.22); color: #FFFFFF; font-size: 11px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; }",
      ".bb-terr-chip.active { border: 2px solid #FFFFFF; box-shadow: 0 0 0 2px var(--accent); }",
      /* Severity Split Card */
      ".bb-sev-split { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(260px, 1fr); gap: var(--sp-4); align-items: center; }",
      ".bb-sev-era-cards { display: flex; flex-direction: column; gap: 8px; }",
      ".bb-sev-era-row { background: rgba(7, 17, 36, 0.56); border: 1px solid rgba(255,255,255,0.12); border-radius: var(--r-sm); padding: 9px 12px; font-size: var(--t-xs); }",
      ".bb-sev-era-top { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px; }",
      ".bb-sev-pills { display: flex; flex-wrap: wrap; gap: 6px; font-size: 11px; color: var(--text-secondary); }",
      /* 6 Compact Insight Cards Bento */
      ".bb-insights-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-3); }",
      ".bb-insight { background: rgba(10, 22, 46, 0.85); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid var(--border); border-left: 3px solid var(--accent); border-radius: var(--r-md); padding: 13px 14px; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; box-shadow: var(--shadow-card); }",
      ".bb-insight-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }",
      ".bb-insight-body { font-size: var(--t-xs); color: var(--text-primary); line-height: 1.48; margin: 0; }",
      ".bb-how-btn { min-height: 28px; padding: 0 9px; border-radius: var(--r-pill); border: 1px solid rgba(255,255,255,0.18); background: rgba(255,255,255,0.05); color: var(--text-muted); font-size: 11px; font-weight: 700; cursor: pointer; }",
      ".bb-how-btn:hover, .bb-how-btn[aria-expanded='true'] { border-color: var(--accent); color: #FFFFFF; background: var(--accent-soft); }",
      ".bb-how-pop { background: rgba(6, 15, 32, 0.90); border: 1px solid rgba(86,180,233,0.45); border-radius: var(--r-sm); padding: 8px 10px; font-size: 11px; color: var(--text-secondary); line-height: 1.4; }",
      /* Airport Detail & 3-Airport Compare Drawers */
      ".bb-detail-card { border-color: var(--accent); background: rgba(10, 23, 47, 0.88); }",
      ".bb-detail-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: var(--sp-4); align-items: start; margin-top: 12px; }",
      ".bb-compare-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: var(--sp-3); margin-top: 12px; }",
      ".bb-compare-item { background: rgba(7, 17, 36, 0.65); border: 1px solid var(--border); border-radius: var(--r-md); padding: 12px; display: flex; flex-direction: column; gap: 8px; }",
      /* Leaderboard Toolbar */
      ".bb-lb-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }",
      ".bb-lb-search { max-width: 360px; min-width: 240px; flex: 1 1 260px; }",
      ".bb-minn-group { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }",
      ".bb-col-hi { background: rgba(86, 180, 233, 0.08); font-weight: 700; }",
      ".bb-elig-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--band-low); margin-left: 5px; vertical-align: middle; }",
      /* Responsive Breakpoints */
      "@media (max-width: 1120px) {",
      "  .bb-kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }",
      "  .bb-row-hero, .bb-row-mid, .bb-sev-split, .bb-detail-grid { grid-template-columns: 1fr; }",
      "  .bb-insights-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
      "  .bb-drawer { grid-template-columns: 1fr 1fr; }",
      "}",
      "@media (max-width: 900px) {",
      "  .bb-ribbon { position: static; }",
      "  .bb-ribbon-div { display: none; }",
      "  .bb-drawer { grid-template-columns: 1fr; }",
      "  .bb-tile-grid { grid-template-rows: repeat(8, 32px); }",
      "}",
      "@media (max-width: 560px) {",
      "  .bb-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }",
      "  .bb-insights-grid { grid-template-columns: 1fr; }",
      "  .bb-tile-grid { grid-template-rows: repeat(8, 28px); gap: 2px; }",
      "  .bb-tile-box { font-size: 9px; }",
      "  .bb-reset-btn { margin-left: 0; }",
      "  .bb-ap-wrap, .bb-lb-search { min-width: 0; max-width: 100%; width: 100%; flex-basis: 100%; }",
      "  .bb-kpi-top { flex-wrap: wrap; }",
      "}",
    ].join("\n");

    var styleEl = document.createElement("style");
    styleEl.id = "bbeta-dash-styles";
    styleEl.textContent = css;
    document.head.appendChild(styleEl);
  }

  /* Helpers */
  function toggleArrayVal(arr, val) {
    var idx = arr.indexOf(val);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(val);
  }

  function hasActiveFilters(f) {
    return (
      f.yearMin !== 1990 ||
      f.yearMax !== 2025 ||
      f.include2026 ||
      f.states.length > 0 ||
      f.groups.length > 0 ||
      f.damages.length > 0 ||
      f.selectedAirport !== null ||
      f.compareAirports.length > 0
    );
  }

  function buildScopeNote(bundle, f) {
    var parts = [];
    parts.push(f.yearMin + "-" + (f.include2026 ? "2026 (incl. partial)" : f.yearMax));
    if (f.states.length) parts.push("States: " + f.states.map(function (i) { return bundle.dict.states[i]; }).join(", "));
    if (f.groups.length) parts.push("Groups: " + f.groups.map(function (i) { return bundle.dict.groups[i]; }).join(", "));
    if (f.damages.length) parts.push("Damage: " + f.damages.map(function (i) { return bundle.dict.damage[i]; }).join(", "));
    return parts.join(" · ");
  }

  function stateColorFor(stRec) {
    if (!stRec || stRec.reports === 0 || stRec.known === 0) return "rgba(255,255,255,0.07)";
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

  /* Wide-Format Executive Trend SVG (780x284) — tailored for 2fr full-width hero slot */
  function renderWideTrendSVG(trend, C) {
    if (!trend || trend.length === 0) return "";
    var W = 780, H = 284, ml = 54, mr = 50, mt = 24, mb = 34;
    var pw = W - ml - mr, ph = H - mt - mb;
    var maxRep = 1, maxShare = 0.05;
    for (var i = 0; i < trend.length; i++) {
      if (trend[i].reports > maxRep) maxRep = trend[i].reports;
      if (trend[i].dmgShare !== null && trend[i].dmgShare > maxShare) maxShare = trend[i].dmgShare;
    }
    maxShare = Math.min(1.0, Math.max(0.25, maxShare * 1.15));

    var n = trend.length;
    var slot = pw / Math.max(1, n);
    var barW = Math.max(4, Math.min(24, slot * 0.70));

    var svg = [
      '<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Annual strike reports and damaging share trend">',
      "<defs>",
      '<linearGradient id="bbBarGrad" x1="0" y1="0" x2="0" y2="1">',
      '<stop offset="0%" stop-color="#56B4E9" stop-opacity="0.90"/>',
      '<stop offset="100%" stop-color="#226B9E" stop-opacity="0.55"/>',
      "</linearGradient>",
      '<linearGradient id="bbPartGrad" x1="0" y1="0" x2="0" y2="1">',
      '<stop offset="0%" stop-color="#E69F00" stop-opacity="0.92"/>',
      '<stop offset="100%" stop-color="#A66A00" stop-opacity="0.62"/>',
      "</linearGradient>",
      "</defs>",
    ];

    // Gridlines + dual axes
    for (var g = 0; g <= 4; g++) {
      var gy = mt + ph * (1 - g / 4);
      svg.push('<line x1="' + ml + '" y1="' + gy.toFixed(1) + '" x2="' + (W - mr) + '" y2="' + gy.toFixed(1) + '" stroke="rgba(255,255,255,0.11)" stroke-dasharray="3,3"/>');
      svg.push('<text x="' + (ml - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" fill="#A7C0E0" font-size="10.5">' + C.fmtInt((maxRep * g) / 4) + "</text>");
      svg.push('<text x="' + (W - mr + 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="start" fill="#FFB86B" font-size="10.5">' + ((maxShare * g * 100) / 4).toFixed(0) + "%</text>");
    }

    var linePts = [];
    var dots = [];
    var x2020 = null, x2026 = null;
    for (var j = 0; j < n; j++) {
      var d = trend[j];
      var cx = ml + (j + 0.5) * slot;
      var bh = (d.reports / maxRep) * ph;
      var by = mt + ph - bh;
      var fill = d.isPartial ? "url(#bbPartGrad)" : "url(#bbBarGrad)";
      var stroke = d.isPartial ? ' stroke="#FFE4A3" stroke-width="1" stroke-dasharray="3,2"' : "";
      svg.push(
        '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) +
        '" height="' + Math.max(0.5, bh).toFixed(1) + '" rx="2.5" fill="' + fill + '"' + stroke + ">" +
        "<title>" + d.year + (d.isPartial ? " (partial)" : "") + ": " + C.fmtInt(d.reports) + " reports, damaging share " + C.fmtPct(d.dmgShare) + ", unknown damage " + C.fmtPct(d.unkShare) + "</title></rect>"
      );
      if (d.dmgShare !== null && !d.isPartial) {
        var ly = mt + ph - (d.dmgShare / maxShare) * ph;
        linePts.push(cx.toFixed(1) + "," + ly.toFixed(1));
        dots.push({ x: cx, y: ly, d: d });
      }
      if (d.year === 2020) x2020 = cx;
      if (d.year === 2026) x2026 = cx;

      if (n <= 12 || j === 0 || j === n - 1 || (d.year % 5 === 0 && j < n - 2 && j > 1)) {
        svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 11) + '" text-anchor="middle" fill="#CFE0F7" font-size="10.5">' + d.year + "</text>");
      }
    }

    if (linePts.length > 1) {
      svg.push('<polyline fill="none" stroke="rgba(7,17,36,0.75)" stroke-width="4.5" stroke-linejoin="round" points="' + linePts.join(" ") + '"/>');
      svg.push('<polyline fill="none" stroke="#E69F00" stroke-width="2.5" stroke-linejoin="round" points="' + linePts.join(" ") + '"/>');
    }
    for (var di = 0; di < dots.length; di++) {
      var pt = dots[di];
      var isEnd = di === 0 || di === dots.length - 1 || pt.d.year === 2020;
      svg.push(
        '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + (isEnd ? "3.6" : "2.1") +
        '" fill="#E69F00" stroke="#0B1B33" stroke-width="1.2">' +
        "<title>" + pt.d.year + ": damaging share " + C.fmtPct(pt.d.dmgShare) + " (" + C.fmtInt(pt.d.damaging) + " / " + C.fmtInt(pt.d.known) + " known)</title></circle>"
      );
    }

    if (x2020 !== null) {
      svg.push('<line x1="' + x2020.toFixed(1) + '" y1="' + mt + '" x2="' + x2020.toFixed(1) + '" y2="' + (mt + ph) + '" stroke="#D55E00" stroke-width="1.3" stroke-dasharray="4,3"/>');
      svg.push('<rect x="' + (x2020 - 54).toFixed(1) + '" y="' + (mt + 3) + '" width="50" height="16" rx="4" fill="rgba(213,94,0,0.88)"/>');
      svg.push('<text x="' + (x2020 - 29).toFixed(1) + '" y="' + (mt + 14) + '" text-anchor="middle" fill="#FFFFFF" font-size="9.5" font-weight="700">2020 dip</text>');
    }
    if (x2026 !== null) {
      svg.push('<rect x="' + (x2026 - 68).toFixed(1) + '" y="' + (mt + 3) + '" width="64" height="16" rx="4" fill="rgba(230,159,0,0.92)"/>');
      svg.push('<text x="' + (x2026 - 36).toFixed(1) + '" y="' + (mt + 14) + '" text-anchor="middle" fill="#061529" font-size="9.5" font-weight="800">2026 partial</text>');
    }

    svg.push('<text x="' + ml + '" y="14" fill="#56B4E9" font-size="10.5" font-weight="700">\u25A0 Annual Reports (left axis)</text>');
    svg.push('<text x="' + (W - mr) + '" y="14" text-anchor="end" fill="#E69F00" font-size="10.5" font-weight="700">\u25CF\u2014 Damaging % of Known Damage (right axis)</text>');
    svg.push("</svg>");
    return svg.join("");
  }

  /* Shared-Axis Small-Multiple SVG for 3-Airport Compare (Section 9.5) */
  function renderSharedAxisAirportSVG(yearly, sharedMax, C, apCode) {
    if (!yearly || yearly.length === 0) return "";
    var W = 360, H = 136, ml = 36, mr = 10, mt = 14, mb = 24;
    var pw = W - ml - mr, ph = H - mt - mb;
    var maxR = Math.max(1, sharedMax || 1);
    var n = yearly.length;
    var slot = pw / Math.max(1, n);
    var bw = Math.max(2.5, Math.min(11, slot * 0.72));

    var svg = ['<svg class="chart-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Yearly strikes at ' + apCode + ' on shared axis">'];
    svg.push('<line x1="' + ml + '" y1="' + mt + '" x2="' + (W - mr) + '" y2="' + mt + '" stroke="rgba(255,255,255,0.10)" stroke-dasharray="2,3"/>');
    svg.push('<line x1="' + ml + '" y1="' + (mt + ph / 2).toFixed(1) + '" x2="' + (W - mr) + '" y2="' + (mt + ph / 2).toFixed(1) + '" stroke="rgba(255,255,255,0.10)" stroke-dasharray="2,3"/>');
    svg.push('<text x="' + (ml - 5) + '" y="' + (mt + 4) + '" text-anchor="end" fill="#A7C0E0" font-size="9">' + C.fmtInt(maxR) + "</text>");
    svg.push('<text x="' + (ml - 5) + '" y="' + (mt + ph / 2 + 3).toFixed(1) + '" text-anchor="end" fill="#A7C0E0" font-size="9">' + C.fmtInt(Math.round(maxR / 2)) + "</text>");
    svg.push('<text x="' + (ml - 5) + '" y="' + (mt + ph) + '" text-anchor="end" fill="#A7C0E0" font-size="9">0</text>');

    for (var j = 0; j < n; j++) {
      var d = yearly[j];
      var cx = ml + (j + 0.5) * slot;
      var rh = (d.reports / maxR) * ph;
      var dh = (d.damaging / maxR) * ph;
      svg.push(
        '<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (mt + ph - rh).toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + Math.max(0.5, rh).toFixed(1) + '" fill="#56B4E9" opacity="0.50">' +
        "<title>" + apCode + " " + d.year + ": " + C.fmtInt(d.reports) + " reports, " + C.fmtInt(d.damaging) + " damaging</title></rect>"
      );
      if (d.damaging > 0) {
        svg.push('<rect x="' + (cx - bw / 2).toFixed(1) + '" y="' + (mt + ph - dh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1.5, dh).toFixed(1) + '" fill="#D55E00"/>');
      }
      if (j === 0 || j === n - 1 || (n > 10 && d.year % 10 === 0 && j < n - 2 && j > 1)) {
        svg.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" fill="#CFE0F7" font-size="9">' + d.year + "</text>");
      }
    }
    svg.push("</svg>");
    return svg.join("");
  }

  /* Build 6 auto-written Insight Cards (I1..I6) from active filtered cube aggregation */
  function buildInsightCards(bundle, agg, f, R, C, CP) {
    var esc = R.escHtml;
    var k = agg.kpis;
    var cards = [];

    // I1: Scope Summary
    var knownShare = k.reports > 0 ? k.known / k.reports : null;
    var i1Body = k.reports > 0
      ? "The active slice contains " + R.num(C.fmtInt(k.reports), "insight.cards", "Filtered strike reports") +
        " reports; " + R.num(C.fmtPct(knownShare), "insight.cards", C.fmtInt(k.known) + " / " + C.fmtInt(k.reports)) +
        " carry a recorded damage level, and " + R.num(C.fmtPct(k.dmgShare), "insight.cards", C.fmtInt(k.damaging) + " / " + C.fmtInt(k.known) + " known") +
        " of those recorded strikes were damaging."
      : "No strike records match the current filter combination.";
    cards.push({ id: "I1", tag: "I1 · Scope Summary", color: "#56B4E9", body: i1Body });

    // I2: Reporting & Damage-Coding Drift
    var completeTrend = agg.trend.filter(function (t) { return !t.isPartial && t.reports > 0; });
    var i2Body = "";
    if (completeTrend.length >= 2) {
      var firstT = completeTrend[0];
      var lastT = completeTrend[completeTrend.length - 1];
      var fold = firstT.reports > 0 ? lastT.reports / firstT.reports : null;
      i2Body =
        "From " + R.num(String(firstT.year), "insight.cards") + " to " + R.num(String(lastT.year), "insight.cards") +
        ", annual reports shifted " + R.num(fold !== null ? fold.toFixed(1) + "x" : "\u2014", "insight.cards", C.fmtInt(lastT.reports) + " vs " + C.fmtInt(firstT.reports)) +
        " while damaging share of known moved from " + R.num(C.fmtPct(firstT.dmgShare), "insight.cards") +
        " to " + R.num(C.fmtPct(lastT.dmgShare), "insight.cards") +
        ". Damage coding drifted across eras, so earlier and recent years are not directly comparable.";
    } else if (completeTrend.length === 1) {
      var onlyT = completeTrend[0];
      i2Body =
        "Single complete year selected (" + R.num(String(onlyT.year), "insight.cards") + "): " +
        R.num(C.fmtInt(onlyT.reports), "insight.cards") + " reports and " +
        R.num(C.fmtPct(onlyT.dmgShare), "insight.cards") + " damaging share of known. Widen F1 year range to compare multi-year drift.";
    } else {
      i2Body = "No complete-year rows available to measure multi-year reporting drift under current filters.";
    }
    cards.push({ id: "I2", tag: "I2 · Era Drift", color: "#E69F00", body: i2Body });

    // I3: Top Wildlife Group by Damaging Count
    var unkGrpIdx = bundle.dict.groups.indexOf("Unknown bird");
    var namedGroups = agg.groups.filter(function (g) { return g.g !== unkGrpIdx && g.damaging > 0; });
    var grpPool = namedGroups.length > 0 ? namedGroups : agg.groups.filter(function (g) { return g.damaging > 0; });
    grpPool = grpPool.slice().sort(function (a, b) { return b.damaging - a.damaging; });
    var i3Body = "";
    if (grpPool.length > 0) {
      var tg = grpPool[0];
      var emo = CP.SPECIES_EMOJI[tg.name] || "";
      i3Body =
        "<strong>" + esc(emo + " " + tg.name) + "</strong> leads recorded damaging strikes with " +
        R.num(C.fmtInt(tg.damaging), "insight.cards", C.fmtInt(tg.known) + " known-damage strikes") +
        " damaging hits — " + R.num(C.fmtPct(tg.dmgShare), "insight.cards") +
        " of known strikes (95% Wilson CI " + R.num(C.fmtPct(tg.ciLo), "insight.cards") +
        "\u2013" + R.num(C.fmtPct(tg.ciHi), "insight.cards") + ").";
    } else {
      i3Body = "No damaging wildlife-group strikes recorded in the current filter slice.";
    }
    cards.push({ id: "I3", tag: "I3 · Top Species Group", color: "#D55E00", body: i3Body });

    // I4: Top State by Damaging Count & by Wilson Lower Bound (n >= 100)
    var validStates = agg.states.filter(function (s) { return s.reports > 0 && s.region !== "Unknown" && s.region !== "Foreign"; });
    if (validStates.length === 0) validStates = agg.states.filter(function (s) { return s.reports > 0; });
    var byDmg = validStates.slice().sort(function (a, b) { return b.damaging - a.damaging; });
    var qualLB = validStates.filter(function (s) { return s.known >= DEFAULT_MIN_KNOWN; }).sort(function (a, b) { return b.ciLo - a.ciLo; });
    var i4Body = "";
    if (byDmg.length > 0 && byDmg[0].damaging > 0) {
      var stTop = byDmg[0];
      i4Body =
        "<strong>" + esc(stTop.code) + "</strong> has the most damaging strikes (" +
        R.num(C.fmtInt(stTop.damaging), "insight.cards", C.fmtInt(stTop.known) + " known in " + stTop.code) + "). ";
      if (qualLB.length > 0) {
        var stLB = qualLB[0];
        i4Body +=
          "By Wilson 95% lower bound (known n &ge; " + R.num(String(DEFAULT_MIN_KNOWN), "insight.cards") + "), <strong>" +
          esc(stLB.code) + "</strong> leads at " + R.num(C.fmtPct(stLB.ciLo), "insight.cards") +
          " (observed " + R.num(C.fmtPct(stLB.dmgShare), "insight.cards") + ", n=" + R.num(C.fmtInt(stLB.known), "insight.cards") + ").";
      } else {
        i4Body += "No single state meets the known-sample floor under current filters for Wilson lower-bound ranking.";
      }
    } else {
      i4Body = "No state-level damaging strikes match the active filters.";
    }
    cards.push({ id: "I4", tag: "I4 · State Hotspots", color: "#009E73", body: i4Body });

    // I5: Data-Quality Shares
    var i5Body = k.reports > 0
      ? "In this view, " + R.num(C.fmtPct(k.unkStateShare), "insight.cards", "Unknown airport/state rows / filtered reports") +
        " lack a known state/airport (<code>ZZZZ</code>), " + R.num(C.fmtPct(k.unkDmgShare), "insight.cards", "Blank U rows / filtered reports") +
        " lack a recorded damage code (<code>U</code>), and " + R.num(C.fmtPct(k.unkSpShare), "insight.cards", "Unknown bird rows / filtered reports") +
        " are logged as Unknown bird."
      : "No rows in scope to measure reporting completeness.";
    cards.push({ id: "I5", tag: "I5 · Data Quality", color: "#7C92B0", body: i5Body });

    // I6: Airport Spotlight (highest Wilson LB with known >= 100)
    var apQual = agg.airports.filter(function (a) { return a.known >= DEFAULT_MIN_KNOWN; }).sort(function (a, b) { return b.wilsonLo - a.wilsonLo; });
    var i6Body = "";
    var i6AirportIdx = null;
    if (apQual.length > 0) {
      var topAp = apQual[0];
      i6AirportIdx = topAp.a;
      i6Body =
        "<strong>" + esc(topAp.id) + "</strong> (" + esc(topAp.name) + ", " + esc(topAp.state) +
        ") leads airports with known n &ge; " + R.num(String(DEFAULT_MIN_KNOWN), "insight.cards") +
        ": Wilson 95% lower bound " + R.num(C.fmtPct(topAp.wilsonLo), "insight.cards") +
        " (" + R.num(C.fmtPct(topAp.dmgShare), "insight.cards") + " damaging across " +
        R.num(C.fmtInt(topAp.known), "insight.cards") + " known strikes).";
    } else if (agg.airports.length > 0) {
      i6Body = "No airport meets the known-damage sample floor under these filters; switch the leaderboard threshold to inspect smaller samples.";
    } else {
      i6Body = "No airports in the ayd cube match the current year, state, and damage filters.";
    }
    cards.push({ id: "I6", tag: "I6 · Airport Spotlight", color: "#CC79A7", body: i6Body, airportIdx: i6AirportIdx });

    return cards;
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
    var f = st.filters;
    f.states = f.states || [];
    f.groups = f.groups || [];
    f.damages = f.damages || [];
    f.compareAirports = f.compareAirports || [];
    st.dashSort = st.dashSort || { col: "wilsonLo", dir: "desc", minN: DEFAULT_MIN_KNOWN };
    st.tableViews = st.tableViews || {};

    // Sync shareable URL hash cleanly
    if (root.StrikeRouter && root.StrikeRouter.syncHash) {
      root.StrikeRouter.syncHash(bundle, st);
    }

    // 1. Live client-side aggregation (< 20 ms)
    var agg = ST.aggregateDashboard(bundle, f);
    var k = agg.kpis;
    var scopeNote = buildScopeNote(bundle, f);
    var prioScope = f.selectedAirport !== null
      ? { airportIdx: f.selectedAirport }
      : { states: f.states };
    var prio = ST.computePriorities(bundle, prioScope);

    // 2. Update Sky Canvas (S2 Fog of the Unknown) & Mascot Finn
    var dmgVal = k.dmgShare !== null ? k.dmgShare : 0;
    var unkVal = k.unkDmgShare !== null ? k.unkDmgShare : 0;
    var skyBand = dmgVal >= 0.22 ? "HIGH" : (dmgVal >= 0.13 ? "MODERATE" : "LOW");
    if (root.StrikeSky && root.StrikeSky.setSkyState) {
      root.StrikeSky.setSkyState({
        prob: Math.min(1, dmgVal * 2.2),
        band: skyBand,
        haze: unkVal,
        hazeLegendHtml:
          "Fog of the Unknown (S2): Sky haze tracks current filtered blank-damage share (" +
          R.num(C.fmtPct(k.unkDmgShare), "sky.haze", C.fmtInt(k.unkDmgCount) + " / " + C.fmtInt(k.reports) + " filtered reports", scopeNote) +
          " unknown damage across " +
          R.num(C.fmtInt(k.reports), "kpi.reports", "Filtered strike rows", scopeNote) + " reports).",
      });
    }
    if (root.StrikeMascot && root.StrikeMascot.updateMascot) {
      var finnTip = k.reports > 0
        ? "Scanning " + R.num(C.fmtInt(k.reports), "kpi.reports") + " filtered FAA reports (" +
          R.num(C.fmtPct(k.dmgShare), "kpi.dmg_share") + " damaging of known; " +
          R.num(C.fmtPct(k.unkDmgShare), "kpi.unk_dmg") + " blank damage). Click any state tile or underlined number to dig deeper!"
        : esc(CP.pickEmptyLine("dashboard", ui.emptyVariant));
      root.StrikeMascot.updateMascot(skyBand, finnTip);
    }

    // 3. Prepare State Lookup & Volume Tiers for Tile Map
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

    // 4. Build Command Filter Ribbon HTML
    var moreFilterCount = f.states.length + f.groups.length + f.damages.length;
    var activeAny = hasActiveFilters(f);

    var y0Opts = "", y1Opts = "";
    for (var yr = 1990; yr <= 2025; yr++) {
      y0Opts += '<option value="' + yr + '"' + (yr === f.yearMin ? " selected" : "") + ">" + yr + "</option>";
      y1Opts += '<option value="' + yr + '"' + (yr === f.yearMax ? " selected" : "") + ">" + yr + "</option>";
    }

    // Active chips list
    var activeChips = [];
    if (f.yearMin !== 1990 || f.yearMax !== 2025) {
      activeChips.push(
        '<span class="chip chip-info">Years: ' + f.yearMin + "\u2013" + f.yearMax +
        '<button type="button" class="chip-remove" data-rm="years" aria-label="Reset year range">\u2715</button></span>'
      );
    }
    if (f.include2026) {
      activeChips.push(
        '<span class="chip chip-warn">2026 (partial)' +
        '<button type="button" class="chip-remove" data-rm="p26" aria-label="Exclude partial 2026">\u2715</button></span>'
      );
    }
    for (var fsi = 0; fsi < f.states.length; fsi++) {
      var sIdx = f.states[fsi];
      activeChips.push(
        '<span class="chip">State: ' + esc(bundle.dict.states[sIdx]) +
        '<button type="button" class="chip-remove" data-rm="state" data-val="' + sIdx + '" aria-label="Remove state ' + esc(bundle.dict.states[sIdx]) + '">\u2715</button></span>'
      );
    }
    for (var fgi = 0; fgi < f.groups.length; fgi++) {
      var gIdx = f.groups[fgi];
      var gName = bundle.dict.groups[gIdx];
      activeChips.push(
        '<span class="chip">' + esc((CP.SPECIES_EMOJI[gName] || "") + " " + gName) +
        '<button type="button" class="chip-remove" data-rm="group" data-val="' + gIdx + '" aria-label="Remove species group ' + esc(gName) + '">\u2715</button></span>'
      );
    }
    for (var fdi = 0; fdi < f.damages.length; fdi++) {
      var dIdx = f.damages[fdi];
      var dCode = bundle.dict.damage[dIdx];
      activeChips.push(
        '<span class="chip"><span class="bb-dmg-dot" style="background:' + DMG_COLORS[dCode] + '"></span>' + esc(CP.DAMAGE_LABELS[dCode] || dCode) +
        '<button type="button" class="chip-remove" data-rm="damage" data-val="' + dIdx + '" aria-label="Remove damage code ' + esc(dCode) + '">\u2715</button></span>'
      );
    }
    if (f.selectedAirport !== null && bundle.dict.airports[f.selectedAirport]) {
      var selAp = bundle.dict.airports[f.selectedAirport];
      activeChips.push(
        '<span class="chip chip-info">Detail: ' + esc(selAp.id) +
        '<button type="button" class="chip-remove" data-rm="selap" aria-label="Close airport detail ' + esc(selAp.id) + '">\u2715</button></span>'
      );
    }
    for (var ci = 0; ci < f.compareAirports.length; ci++) {
      var caIdx = f.compareAirports[ci];
      var cAp = bundle.dict.airports[caIdx];
      if (cAp) {
        activeChips.push(
          '<span class="chip chip-info">Compare: ' + esc(cAp.id) +
          '<button type="button" class="chip-remove" data-rm="cmpap" data-val="' + caIdx + '" aria-label="Remove ' + esc(cAp.id) + ' from comparison">\u2715</button></span>'
        );
      }
    }

    // Collapsible More Filters Drawer HTML
    var drawerHtml = "";
    if (ui.drawerOpen) {
      // Species chips
      var grpChipsHtml = "";
      for (var gi = 0; gi < bundle.dict.groups.length; gi++) {
        var gn = bundle.dict.groups[gi];
        var gAct = f.groups.indexOf(gi) >= 0;
        grpChipsHtml +=
          '<button type="button" class="chip chip-btn' + (gAct ? " active" : "") + '" data-toggle-group="' + gi + '" aria-pressed="' + gAct + '">' +
          esc((CP.SPECIES_EMOJI[gn] || "") + " " + gn) + "</button>";
      }
      // Damage chips
      var dmgChipsHtml = "";
      for (var di = 0; di < bundle.dict.damage.length; di++) {
        var dc = bundle.dict.damage[di];
        var dAct = f.damages.indexOf(di) >= 0;
        dmgChipsHtml +=
          '<button type="button" class="chip chip-btn' + (dAct ? " active" : "") + '" data-toggle-dmg="' + di + '" aria-pressed="' + dAct + '">' +
          '<span class="bb-dmg-dot" style="background:' + DMG_COLORS[dc] + '"></span>' + esc(CP.DAMAGE_LABELS[dc] || dc) + "</button>";
      }

      drawerHtml =
        '<div class="bb-drawer" id="bb-more-drawer" role="region" aria-label="Multi-select filters for states, species groups, and damage levels">' +
        '<div class="bb-drawer-col">' +
        '<div class="bb-drawer-head">' +
        '<span class="bb-rib-label">F2 · States &amp; Territories (multi)</span>' +
        '<div class="chip-row">' +
        '<button type="button" class="bb-mini-tab' + (ui.drawerStateTab === "US" ? " active" : "") + '" data-st-tab="US">US</button>' +
        '<button type="button" class="bb-mini-tab' + (ui.drawerStateTab === "TERR" ? " active" : "") + '" data-st-tab="TERR">Terr</button>' +
        '<button type="button" class="bb-mini-tab' + (ui.drawerStateTab === "OTHER" ? " active" : "") + '" data-st-tab="OTHER">Other/Unk</button>' +
        '<button type="button" class="bb-mini-tab' + (ui.drawerStateTab === "ALL" ? " active" : "") + '" data-st-tab="ALL">All</button>' +
        "</div></div>" +
        '<input type="search" id="bb-st-search" class="input" style="min-height:36px;padding:4px 10px;font-size:12px;" placeholder="Filter state code (e.g. TX, CA, PR, Unknown)..." value="' + esc(ui.drawerStateQuery) + '" aria-label="Filter state chips"/>' +
        '<div class="bb-state-scroll" id="bb-st-chip-grid">' + buildStateDrawerChipsHtml(bundle, f) + "</div>" +
        "</div>" +
        '<div class="bb-drawer-col">' +
        '<div class="bb-drawer-head"><span class="bb-rib-label">F3 · Wildlife Species Groups (multi)</span>' +
        (f.groups.length ? '<button type="button" class="btn btn-sm btn-ghost" id="bb-clear-groups" style="min-height:28px;">Clear</button>' : "") + "</div>" +
        '<div class="chip-row">' + grpChipsHtml + "</div>" +
        "</div>" +
        '<div class="bb-drawer-col">' +
        '<div class="bb-drawer-head"><span class="bb-rib-label">F4 · Damage Level (multi)</span>' +
        (f.damages.length ? '<button type="button" class="btn btn-sm btn-ghost" id="bb-clear-dmgs" style="min-height:28px;">Clear</button>' : "") + "</div>" +
        '<div class="chip-row">' + dmgChipsHtml + "</div>" +
        '<div class="card-hint">Blank damage records are explicitly coded <strong>U</strong> and excluded from damaging-share denominators.</div>' +
        "</div>" +
        "</div>";
    }

    var ribbonHtml =
      '<section class="bb-ribbon" aria-label="Dashboard command filter ribbon">' +
      '<div class="bb-ribbon-bar">' +
      '<div class="bb-ribbon-seg">' +
      '<label class="bb-rib-label" for="bb-y0">F1 Years</label>' +
      '<select id="bb-y0" class="bb-year-select" aria-label="Start year">' + y0Opts + "</select>" +
      '<span style="color:var(--text-muted);font-weight:700;">\u2013</span>' +
      '<select id="bb-y1" class="bb-year-select" aria-label="End year">' + y1Opts + "</select>" +
      '<button type="button" id="bb-p26" class="bb-p26-btn" aria-pressed="' + Boolean(f.include2026) + '" title="Opt-in toggle for partial 2026 reports">' +
      '<span class="bb-p26-dot" aria-hidden="true"></span>+2026 Partial</button>' +
      "</div>" +
      '<span class="bb-ribbon-div" aria-hidden="true"></span>' +
      '<div class="bb-ap-wrap">' +
      '<label class="sr-only" for="bb-ap-search">F5 Search airport for detail or compare up to 3</label>' +
      '<input id="bb-ap-search" class="bb-ap-input" type="search" autocomplete="off" placeholder="F5 Airport search / compare (up to 3)..." value="' + esc(ui.apSearchQuery) + '"/>' +
      '<div id="bb-ap-results" class="bb-ap-drop" style="display:' + (ui.apSearchOpen && ui.apSearchQuery.trim() ? "flex" : "none") + ';">' +
      (ui.apSearchOpen && ui.apSearchQuery.trim() ? buildAirportSearchHtml(bundle, f, ui.apSearchQuery, C, esc) : "") +
      "</div>" +
      "</div>" +
      '<button type="button" id="bb-more-toggle" class="bb-more-btn" aria-expanded="' + Boolean(ui.drawerOpen) + '" aria-controls="bb-more-drawer">' +
      "More Filters" +
      (moreFilterCount > 0 ? '<span class="bb-count-pill">' + moreFilterCount + "</span>" : "") +
      " <span>" + (ui.drawerOpen ? "\u25B4" : "\u25BE") + "</span>" +
      "</button>" +
      '<button type="button" id="bb-season-btn" class="bb-season-btn" aria-expanded="' + Boolean(ui.seasonInfoOpen) + '" title="Why seasonal filtering is unavailable">' +
      "\u2139 Season: N/A (no month)" +
      "</button>" +
      '<button type="button" id="bb-reset-btn" class="bb-reset-btn' + (activeAny ? " has-active" : "") + '">Reset</button>' +
      "</div>" +
      (ui.seasonInfoOpen
        ? '<div class="bb-season-note" role="status"><span><strong>Season filter impossible:</strong> The verified FAA source tables contain <code>incident_year</code> only — no month or calendar day column exists, so seasonal migration slicing cannot be performed.</span>' +
          '<button type="button" class="chip-remove" id="bb-season-close" aria-label="Dismiss season notice">\u2715</button></div>'
        : "") +
      '<div class="bb-active-strip" aria-live="polite">' +
      '<span class="bb-scope-pill">Active Scope: ' + R.num(C.fmtInt(k.reports), "kpi.reports", "Filtered rows", scopeNote) + " reports</span>" +
      (activeChips.length > 0 ? activeChips.join("") : '<span style="color:var(--text-muted);">All states · All species groups · All damage levels (complete years)</span>') +
      "</div>" +
      drawerHtml +
      "</section>";

    // 5. Build 5 KPI Hero Cards
    var baselineTotal = f.include2026 ? bundle.meta.rows_total : bundle.meta.rows_1990_2025;
    var kpiHtml =
      '<section class="bb-kpi-grid" aria-label="Key wildlife strike indicators">' +
      // KPI 1: Total Reports
      '<article class="bb-kpi" style="border-top-color:var(--accent);" title="Denominator: All filtered strike rows in ysgd cube (' + esc(scopeNote) + ').">' +
      '<div class="bb-kpi-top"><span class="kpi-label">Total Reports</span><span class="bb-applies-tag">F1\u00B7F2\u00B7F3\u00B7F4</span></div>' +
      '<div class="bb-kpi-val">' + R.num(C.fmtInt(k.reports), "kpi.reports", "Filtered strike rows (" + scopeNote + ")", scopeNote) + "</div>" +
      '<div class="bb-kpi-sub">Of ' + R.num(C.fmtInt(baselineTotal), "meta.audit", "Total rows in selected year mode") + " total rows (" + esc(f.include2026 ? "incl. partial 2026" : "complete years") + ")</div>" +
      "</article>" +

      // KPI 2: Damaging Share of Known
      '<article class="bb-kpi" style="border-top-color:var(--band-high);" title="Denominator: Filtered strikes with recorded non-blank damage (' + esc(C.fmtInt(k.known)) + ' known rows; blank U excluded).">' +
      '<div class="bb-kpi-top"><span class="kpi-label">Damaging Share</span><span class="bb-applies-tag">F1\u00B7F2\u00B7F3\u00B7F4</span></div>' +
      '<div class="bb-kpi-val">' + R.num(C.fmtPct(k.dmgShare), "kpi.dmg_share", C.fmtInt(k.damaging) + " damaging / " + C.fmtInt(k.known) + " known-damage strikes", scopeNote) + "</div>" +
      '<div class="bb-kpi-sub">' + R.num(C.fmtInt(k.damaging), "kpi.dmg_share") + " of " + R.num(C.fmtInt(k.known), "kpi.dmg_share") + " known-damage rows</div>" +
      "</article>" +

      // KPI 3: Unknown-Damage Share
      '<article class="bb-kpi" style="border-top-color:var(--dmg-U);" title="Denominator: All filtered strike reports (' + esc(C.fmtInt(k.reports)) + '). Blank damage_level mapped to U, never treated as no damage.">' +
      '<div class="bb-kpi-top"><span class="kpi-label">Unknown Damage (U)</span><span class="bb-applies-tag">F1\u00B7F2\u00B7F3\u00B7F4</span></div>' +
      '<div class="bb-kpi-val">' + R.num(C.fmtPct(k.unkDmgShare), "kpi.unk_dmg", C.fmtInt(k.unkDmgCount) + " blank U / " + C.fmtInt(k.reports) + " filtered reports", scopeNote) + "</div>" +
      '<div class="bb-kpi-sub">' + R.num(C.fmtInt(k.unkDmgCount), "kpi.unk_dmg") + " blank rows \u00B7 drives S2 haze</div>" +
      '<div class="bb-kpi-bar" aria-hidden="true"><span style="width:' + ((unkVal || 0) * 100).toFixed(1) + '%;"></span></div>' +
      "</article>" +

      // KPI 4: Airports Reporting
      '<article class="bb-kpi" style="border-top-color:var(--band-low);" title="Denominator: Non-Foreign known airports in ayd cube. Reacts to F1 Year, F2 State, F4 Damage (F3 species filter not applied).">' +
      '<div class="bb-kpi-top"><span class="kpi-label">Airports Reporting</span><span class="bb-applies-tag">F1\u00B7F2\u00B7F4</span></div>' +
      '<div class="bb-kpi-val">' + R.num(C.fmtInt(k.airportsReporting), "kpi.airports", "Distinct ayd airports with >=1 matching report", scopeNote) + "</div>" +
      '<div class="bb-kpi-sub">Of ' + R.num(C.fmtInt(bundle.meta.airport_counts.ayd_cube_ge50_non_fn), "meta.audit") + " non-FN airports (F3 excluded)</div>" +
      "</article>" +

      // KPI 5: Fatal-Event Reports
      '<article class="bb-kpi" style="border-top-color:var(--dmg-D);" title="Denominator: All filtered strike reports (' + esc(C.fmtInt(k.reports)) + '). Descriptive outcome only; never used as model input.">' +
      '<div class="bb-kpi-top"><span class="kpi-label">Fatal-Event Reports</span><span class="bb-applies-tag">F1\u00B7F2\u00B7F3\u00B7F4</span></div>' +
      '<div class="bb-kpi-val">' + R.num(C.fmtInt(k.fatalReports), "kpi.fatal", "Filtered strike rows with recorded fatalities", scopeNote) + "</div>" +
      '<div class="bb-kpi-sub">Descriptive only \u00B7 ' + R.num(C.fmtInt(k.serious), "kpi.dmg_share") + " serious (S/D)</div>" +
      "</article>" +
      "</section>";

    // Global empty state if 0 reports match
    if (k.reports === 0) {
      container.innerHTML =
        '<div class="bb-dash">' +
        ribbonHtml +
        kpiHtml +
        '<div class="empty-state card-enter" role="status">' +
        '<h3 style="margin:0 0 8px;color:#FFFFFF;">No Matching Wildlife Strike Records</h3>' +
        "<p style=\"margin:0 0 14px;\">" + esc(CP.pickEmptyLine("dashboard", ui.emptyVariant)) + "</p>" +
        '<button type="button" class="btn btn-primary" id="bb-empty-reset">Reset All Filters</button>' +
        "</div>" +
        "</div>";
      wireDashboardEvents(container, bundle, st, agg, stateByCode, rerender);
      return;
    }

    // 6. Narrative Row 1: Asymmetric Hero (2fr Trend Chart + 1fr Data-Derived Priorities Panel)
    var trendComplete = agg.trend.filter(function (t) { return !t.isPartial && t.reports > 0; });
    var trendDriftHtml = "";
    if (trendComplete.length >= 2) {
      var tf0 = trendComplete[0];
      var tf1 = trendComplete[trendComplete.length - 1];
      var tfFold = tf0.reports > 0 ? tf1.reports / tf0.reports : null;
      trendDriftHtml =
        '<div class="bb-drift-strip"><strong>Reporting &amp; Coding Drift:</strong> From ' +
        R.num(String(tf0.year), "chart.trend") + " to " + R.num(String(tf1.year), "chart.trend") +
        ", annual volume moved " + R.num(tfFold !== null ? tfFold.toFixed(1) + "x" : "\u2014", "chart.trend") +
        " (" + R.num(C.fmtInt(tf0.reports), "chart.trend") + " \u2192 " + R.num(C.fmtInt(tf1.reports), "chart.trend") +
        ") while known damaging share shifted from " + R.num(C.fmtPct(tf0.dmgShare), "chart.trend") +
        " to " + R.num(C.fmtPct(tf1.dmgShare), "chart.trend") +
        " as non-damaging reporting expanded.</div>";
    }

    var trendBodyHtml = "";
    if (st.tableViews.trend) {
      trendBodyHtml =
        '<div class="table-wrap" style="max-height:310px;overflow-y:auto;">' +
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
    } else {
      trendBodyHtml =
        '<div class="chart-box">' + renderWideTrendSVG(agg.trend, C) + "</div>" +
        trendDriftHtml;
    }

    var trendCardHtml =
      '<article class="card bb-card-flex card-enter">' +
      '<div><div class="card-head">' +
      '<div><h2 class="card-title">Annual Strike Volume &amp; Damaging Share</h2>' +
      '<div class="card-hint">Applies to: F1 Year \u00B7 F2 State \u00B7 F3 Species \u00B7 F4 Damage (ysgd cube)</div></div>' +
      '<div class="bb-card-actions">' +
      '<button type="button" class="btn btn-sm" data-toggle-table="trend" aria-pressed="' + Boolean(st.tableViews.trend) + '">' +
      (st.tableViews.trend ? "View as Chart" : "View as Table") + "</button>" +
      "</div></div>" +
      trendBodyHtml +
      "</div>" +
      '<div class="chart-summary">Summary: ' + R.num(C.fmtInt(k.reports), "chart.trend") +
      " total reports across " + R.num(String(agg.trend.length), "chart.trend") +
      " displayed years; peak annual volume in " + (function () {
        var pk = agg.trend[0];
        for (var i = 1; i < agg.trend.length; i++) if (agg.trend[i].reports > pk.reports) pk = agg.trend[i];
        return R.num(String(pk.year), "chart.trend") + " (" + R.num(C.fmtInt(pk.reports), "chart.trend") + " reports)";
      })() + ".</div>" +
      "</article>";

    // Priorities Panel (1fr) — Section 9.6
    var maxPrioDmg = prio.topGroups.length > 0 ? Math.max(1, prio.topGroups[0].damaging) : 1;
    var prioGroupsHtml = prio.topGroups.length > 0
      ? prio.topGroups.map(function (pg, idx) {
          var pctW = Math.max(8, (pg.damaging / maxPrioDmg) * 100);
          var barCol = pg.dmgShare >= 0.35 ? "#D55E00" : (pg.dmgShare >= 0.15 ? "#E69F00" : "#56B4E9");
          var emo = CP.SPECIES_EMOJI[pg.name] || "";
          return (
            '<div class="bb-prio-row">' +
            '<div class="bb-prio-row-top">' +
            "<span><strong>#" + (idx + 1) + " " + esc(emo + " " + pg.name) + "</strong></span>" +
            "<span>" + R.num(C.fmtInt(pg.damaging), "panel.priorities", "Damaging strikes in scope") + " dmg (" +
            R.num(C.fmtPct(pg.dmgShare), "panel.priorities", C.fmtInt(pg.damaging) + " / " + C.fmtInt(pg.known) + " known") + ")</span>" +
            "</div>" +
            '<div class="bb-prio-bar" aria-hidden="true"><span style="width:' + pctW.toFixed(1) + "%;background:" + barCol + ';"></span></div>' +
            '<div class="bb-prio-meta">' +
            "<span>Known n=" + R.num(C.fmtInt(pg.known), "panel.priorities") + "</span>" +
            "<span>95% Wilson CI: " + R.num(C.fmtPct(pg.ciLo), "panel.priorities") + "\u2013" + R.num(C.fmtPct(pg.ciHi), "panel.priorities") + "</span>" +
            "</div>" +
            "</div>"
          );
        }).join("")
      : '<div class="empty-state" style="padding:14px;">No damaging species-group records in this priority scope.</div>';

    var deltaSign = prio.delta5 > 0 ? "+" : "";
    var deltaPctTxt = prio.pctChange5 !== null ? (deltaSign + (prio.pctChange5 * 100).toFixed(1) + "%") : "\u2014";
    var deltaCol = prio.delta5 > 0 ? "#FFC6A5" : (prio.delta5 < 0 ? "#8EFFDA" : "#CFE0F7");

    var prioCardHtml =
      '<article class="card bb-card-flex card-enter">' +
      '<div><div class="card-head">' +
      '<div><h2 class="card-title">Data-Derived Priorities</h2>' +
      '<div class="card-hint">Applies to: ' + (f.selectedAirport !== null ? "F5 Selected Airport" : (f.states.length > 0 ? "F2 Selected States" : "National scope")) + " (complete years)</div></div>" +
      '<span class="bb-ev-badge bb-ev-' + esc(prio.evidence) + '">Evidence: ' + esc(prio.evidence) + "</span>" +
      "</div>" +
      '<div class="bb-prio-scope">' +
      '<span class="chip chip-info" style="min-height:28px;">Scope: ' + esc(prio.scopeLabel) + "</span>" +
      '<span class="card-hint">n=' + R.num(C.fmtInt(prio.totalReports), "panel.priorities", "Complete-year reports in scope") + "</span>" +
      "</div>" +
      '<div class="bb-rib-label" style="margin-bottom:6px;">Top Species Groups by Damaging Count</div>' +
      '<div class="bb-prio-list">' + prioGroupsHtml + "</div>" +
      '<div class="bb-rib-label" style="margin-bottom:6px;">5-Year Damaging Change (2021\u20132025 vs 2016\u20132020)</div>' +
      '<div class="bb-delta-box">' +
      '<div class="bb-delta-cell"><div class="bb-delta-lbl">2021\u20132025 vs 2016\u20132020</div><div class="bb-delta-num">' +
      R.num(C.fmtInt(prio.dmgLast5), "panel.priorities") + ' <span style="font-size:12px;color:var(--text-muted);font-weight:600;">vs ' +
      R.num(C.fmtInt(prio.dmgPrev5), "panel.priorities") + "</span></div></div>" +
      '<div class="bb-delta-cell"><div class="bb-delta-lbl">Net Shift</div><div class="bb-delta-num" style="color:' + deltaCol + ';">' +
      R.num(deltaSign + C.fmtInt(prio.delta5), "panel.priorities") + ' <span style="font-size:12px;">(' +
      R.num(deltaPctTxt, "panel.priorities") + ")</span></div></div>" +
      "</div>" +
      "</div>" +
      (prio.unkSpWarning
        ? '<div class="bb-warn-box" role="status"><strong>Unknown-Species Warning:</strong> ' +
          R.num(C.fmtPct(prio.unkSpShare), "panel.priorities", "Unknown bird share in scope") +
          " of reports in this scope are logged as Unknown bird, limiting species-level attribution.</div>"
        : '<div class="bb-ok-box">Unknown-bird share in this scope: ' +
          R.num(C.fmtPct(prio.unkSpShare), "panel.priorities", "Unknown bird share in scope") +
          " (below the elevated unknown-species threshold).</div>") +
      "</article>";

    // 7. Narrative Row 2: Interactive US State Tile Map + Species Groups Wilson-CI Bars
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
      // Tile grid (12x8) using StrikeCopy.US_TILE_MAP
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
          '<button type="button" class="bb-tile-slot' + (isAct ? " active" : "") + '"' +
          ' style="grid-row:' + pos.r + ";grid-column:" + pos.c + ';"' +
          ' data-toggle-state="' + stIdx + '" data-inspect-state="' + stIdx + '"' +
          ' aria-pressed="' + isAct + '" aria-label="' + esc(tip) + '" title="' + esc(tip) + '">' +
          '<span class="bb-tile-box tier-' + tier + '" style="background:' + bg + ';flex-direction:column;line-height:1.05;">' +
          '<span>' + esc(pos.code) + '</span>' +
          (pctTxt ? '<span style="font-size:8.5px;opacity:0.9;font-weight:600;">' + esc(pctTxt) + '</span>' : "") +
          "</span>" +
          "</button>"
        );
      }).join("");

      // Territories + Unknown/FN strip
      var stripCodes = CP.TERRITORY_CODES.concat(["Unknown", "FN"]);
      var terrHtml = stripCodes.map(function (code) {
        var rec = stateByCode[code];
        if (!rec) return "";
        var isAct = f.states.indexOf(rec.s) >= 0;
        var bg = stateColorFor(rec);
        var tip = code + " (" + rec.region + "): " + C.fmtInt(rec.reports) + " reports, damaging " + C.fmtPct(rec.known > 0 ? rec.dmgShare : null);
        return (
          '<button type="button" class="bb-terr-chip' + (isAct ? " active" : "") + '"' +
          ' style="background:' + bg + ';" data-toggle-state="' + rec.s + '" data-inspect-state="' + rec.s + '"' +
          ' aria-pressed="' + isAct + '" title="' + esc(tip) + '">' + esc(code) + "</button>"
        );
      }).join("");

      var inspRec = ui.inspectedStateIdx !== null ? agg.states[ui.inspectedStateIdx] : null;
      stateMapBodyHtml =
        '<div class="bb-map-legend">' +
        '<div class="bb-legend-group"><span>Color = Damaging %:</span>' +
        STATE_COLOR_STEPS.map(function (stStep) {
          return '<span><span class="bb-sw" style="background:' + stStep.bg + ';"></span> ' + esc(stStep.label.split(" ")[0]) + "</span>";
        }).join("") +
        "</div>" +
        '<div class="bb-legend-group"><span>Tile size = report volume class \u00B7 Click tile to filter F2</span></div>' +
        "</div>" +
        '<div class="bb-tile-grid" role="group" aria-label="US 50 states and DC tile map">' + tilesHtml + "</div>" +
        '<div class="territories-strip"><span class="bb-rib-label">Territories &amp; Non-US:</span>' + terrHtml + "</div>" +
        '<div class="bb-state-inspector" id="bb-state-inspector">' + buildStateInspectorHtml(inspRec, R, C, esc) + "</div>";
    }

    var stateCardHtml =
      '<article class="card bb-card-flex card-enter">' +
      '<div><div class="card-head">' +
      '<div><h2 class="card-title">US State Tile Map &amp; Territories</h2>' +
      '<div class="card-hint">Applies to: F1 Year \u00B7 F2 State \u00B7 F3 Species \u00B7 F4 Damage (ysgd cube)</div></div>' +
      '<div class="bb-card-actions">' +
      (f.states.length ? '<button type="button" class="btn btn-sm btn-ghost" id="bb-clear-states">Clear F2</button>' : "") +
      '<button type="button" class="btn btn-sm" data-toggle-table="states" aria-pressed="' + Boolean(st.tableViews.states) + '">' +
      (st.tableViews.states ? "View Map" : "View as Table") + "</button>" +
      "</div></div>" +
      stateMapBodyHtml +
      "</div></article>";

    // Species Groups Wilson-CI Bars (1fr)
    var qualSpecies = agg.groups.filter(function (g) { return g.known >= SPECIES_MIN_KNOWN; }).sort(function (a, b) { return b.reports - a.reports; });
    var hiddenSpeciesCount = agg.groups.length - qualSpecies.length;
    var speciesBodyHtml = "";
    if (qualSpecies.length === 0) {
      speciesBodyHtml =
        '<div class="empty-state" style="margin:12px 0;">No species groups have enough known-damage strikes in this slice to plot reliable Wilson 95% confidence intervals.</div>';
    } else if (st.tableViews.species) {
      speciesBodyHtml =
        '<div class="table-wrap" style="max-height:360px;overflow-y:auto;">' +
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
      speciesBodyHtml = '<div class="chart-box">' + C.renderSpeciesBarsSVG(agg.groups) + "</div>";
    }

    var spSummaryHtml = "";
    if (qualSpecies.length > 0) {
      var topRateSp = qualSpecies.slice().sort(function (a, b) { return b.dmgShare - a.dmgShare; })[0];
      spSummaryHtml =
        '<div class="chart-summary">Highest damaging share: <strong>' + esc(topRateSp.name) + "</strong> at " +
        R.num(C.fmtPct(topRateSp.dmgShare), "chart.species") + " (95% CI " +
        R.num(C.fmtPct(topRateSp.ciLo), "chart.species") + "\u2013" + R.num(C.fmtPct(topRateSp.ciHi), "chart.species") +
        ", known n=" + R.num(C.fmtInt(topRateSp.known), "chart.species") + ")." +
        (hiddenSpeciesCount > 0 ? " (" + R.num(String(hiddenSpeciesCount), "chart.species") + " small-sample groups hidden.)" : "") +
        "</div>";
    }

    var speciesCardHtml =
      '<article class="card bb-card-flex card-enter">' +
      '<div><div class="card-head">' +
      '<div><h2 class="card-title">Species Groups — Damaging Share (95% Wilson CI)</h2>' +
      '<div class="card-hint">Applies to: F1 Year \u00B7 F2 State \u00B7 F3 Species \u00B7 F4 Damage (sorted by volume; low-n hidden)</div></div>' +
      '<div class="bb-card-actions">' +
      '<button type="button" class="btn btn-sm" data-toggle-table="species" aria-pressed="' + Boolean(st.tableViews.species) + '">' +
      (st.tableViews.species ? "View as Chart" : "View as Table") + "</button>" +
      "</div></div>" +
      speciesBodyHtml +
      "</div>" +
      spSummaryHtml +
      "</article>";

    // 8. Narrative Row 3: Severity Mix per Era + 6 Auto-Written Insight Cards (I1..I6)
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
      var eraDigestHtml = agg.severityByEra.map(function (er) {
        var bMap = {};
        for (var bi = 0; bi < er.breakdown.length; bi++) bMap[er.breakdown[bi].code] = er.breakdown[bi];
        var dmgSum = (bMap.M ? bMap.M.count : 0) + (bMap["M?"] ? bMap["M?"].count : 0) + (bMap.S ? bMap.S.count : 0) + (bMap.D ? bMap.D.count : 0);
        var dmgAllShare = er.total > 0 ? dmgSum / er.total : 0;
        return (
          '<div class="bb-sev-era-row">' +
          '<div class="bb-sev-era-top"><strong>' + esc(er.era) + "</strong><span>" +
          R.num(C.fmtInt(er.total), "chart.severity") + " reports</span></div>" +
          '<div class="bb-sev-pills">' +
          '<span><span class="bb-sw" style="background:' + DMG_COLORS.N + ';"></span> None: ' + R.num(C.fmtPct(bMap.N ? bMap.N.share : 0), "chart.severity") + "</span>" +
          '<span><span class="bb-sw" style="background:' + DMG_COLORS.S + ';"></span> Damaging: ' + R.num(C.fmtPct(dmgAllShare), "chart.severity") + "</span>" +
          '<span><span class="bb-sw" style="background:' + DMG_COLORS.U + ';"></span> Blank U: ' + R.num(C.fmtPct(bMap.U ? bMap.U.share : 0), "chart.severity") + "</span>" +
          "</div></div>"
        );
      }).join("");
      sevBodyHtml =
        '<div class="bb-sev-split">' +
        '<div class="chart-box">' + C.renderSeverityMixSVG(agg.severityByEra) + "</div>" +
        '<div class="bb-sev-era-cards">' + eraDigestHtml + "</div>" +
        "</div>";
    }

    var severityCardHtml =
      '<article class="card card-enter">' +
      '<div class="card-head">' +
      '<div><h2 class="card-title">Severity Mix per Era (N / M / M? / S / D / Unknown U)</h2>' +
      '<div class="card-hint">Applies to: F1 Year \u00B7 F2 State \u00B7 F3 Species \u00B7 F4 Damage (ysgd cube; stacked share of era total)</div></div>' +
      '<div class="bb-card-actions">' +
      '<button type="button" class="btn btn-sm" data-toggle-table="severity" aria-pressed="' + Boolean(st.tableViews.severity) + '">' +
      (st.tableViews.severity ? "View as Chart" : "View as Table") + "</button>" +
      "</div></div>" +
      sevBodyHtml +
      "</article>";

    // 6 Compact Auto-Written Insight Cards (I1..I6)
    var insights = buildInsightCards(bundle, agg, f, R, C, CP);
    var insightsHtml =
      '<section aria-label="Auto-written data insights">' +
      '<div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">' +
      '<h2 class="card-title" style="margin:0;">Automated Filter Diagnostics (I1\u2013I6)</h2>' +
      '<span class="card-hint">Applies to: Active filter scope \u00B7 Every number carries an S1 Evidence Receipt</span>' +
      "</div>" +
      '<div class="bb-insights-grid">' +
      insights.map(function (ins) {
        var isHowOpen = ui.openHowId === ins.id;
        return (
          '<article class="bb-insight card-enter" style="border-left-color:' + ins.color + ';">' +
          '<div><div class="bb-insight-top">' +
          '<span class="insight-tag" style="color:' + ins.color + ';">' + esc(ins.tag) + "</span>" +
          '<button type="button" class="bb-how-btn" data-how-id="' + ins.id + '" aria-expanded="' + isHowOpen + '">How computed</button>' +
          "</div>" +
          '<p class="bb-insight-body" style="margin-top:7px;">' + ins.body + "</p></div>" +
          (isHowOpen ? '<div class="bb-how-pop" role="region" aria-label="Formula for ' + ins.id + '">' + esc(INSIGHT_FORMULAS[ins.id]) + "</div>" : "") +
          (ins.airportIdx !== undefined && ins.airportIdx !== null
            ? '<div><button type="button" class="btn btn-sm btn-ghost" style="min-height:30px;padding:0 8px;" data-open-ap="' + ins.airportIdx + '">Inspect ' + esc(bundle.dict.airports[ins.airportIdx].id) + " \u2192</button></div>"
            : "") +
          "</article>"
        );
      }).join("") +
      "</div></section>";

    // 9. Inline Airport Detail Drawer & 3-Airport Compare Small Multiples
    var detailDrawerHtml = "";
    if (f.selectedAirport !== null && bundle.dict.airports[f.selectedAirport]) {
      detailDrawerHtml = buildAirportDetailHtml(bundle, st, f.selectedAirport, R, C, ST, CP, esc);
    }

    var compareDrawerHtml = "";
    if (f.compareAirports.length > 0) {
      compareDrawerHtml = buildAirportCompareHtml(bundle, st, agg, R, C, ST, CP, esc);
    }

    // 10. Full-Width Sortable Airport Leaderboard
    var minN = st.dashSort.minN !== undefined ? st.dashSort.minN : DEFAULT_MIN_KNOWN;
    var sortedAirports = getFilteredSortedAirports(agg.airports, st.dashSort, ui.tableSearch);

    var leaderboardCardHtml =
      '<section class="card card-enter" aria-label="Sortable airport leaderboard">' +
      '<div class="card-head">' +
      '<div><h2 class="card-title">Airport Leaderboard (Wilson Lower-Bound Ranked)</h2>' +
      '<div class="card-hint">Applies to: F1 Year \u00B7 F2 State \u00B7 F4 Damage (ayd cube; F3 species group filter is not applied) \u00B7 Click a row for detail</div></div>' +
      '<div class="bb-card-actions">' +
      '<span class="chip chip-info" id="bb-lb-count">' + R.num(C.fmtInt(sortedAirports.length), "table.airports") + " matching airports</span>" +
      (f.compareAirports.length === 0 && sortedAirports.length >= 2
        ? '<button type="button" class="btn btn-sm btn-primary" id="bb-cmp-top3">Compare Top 3</button>'
        : "") +
      "</div></div>" +
      '<div class="bb-lb-toolbar">' +
      '<input type="search" id="bb-lb-search" class="input bb-lb-search" style="min-height:40px;" placeholder="Filter leaderboard by ICAO, airport, or state..." value="' + esc(ui.tableSearch) + '" aria-label="Search airport leaderboard"/>' +
      '<div class="bb-minn-group" role="group" aria-label="Minimum known-damage sample filter">' +
      '<span class="bb-rib-label" style="margin-right:4px;">Min Known n:</span>' +
      [100, 50, 1].map(function (mn) {
        var act = minN === mn;
        var lbl = mn === 1 ? "All" : ("n \u2265 " + mn + (mn === 100 ? " (Default)" : ""));
        return '<button type="button" class="chip chip-btn' + (act ? " active" : "") + '" data-min-n="' + mn + '" aria-pressed="' + act + '">' + lbl + "</button>";
      }).join("") +
      "</div>" +
      "</div>" +
      '<div id="bb-lb-table-wrap">' + buildLeaderboardTableHtml(sortedAirports, st, f, R, C, esc) + "</div>" +
      "</section>";

    // Assemble Full-Width Narrative Flow
    container.innerHTML =
      '<div class="bb-dash">' +
      ribbonHtml +
      kpiHtml +
      '<section class="bb-row-hero" aria-label="Trend and data-derived priorities">' + trendCardHtml + prioCardHtml + "</section>" +
      '<section class="bb-row-mid" aria-label="Geographic state map and species groups">' + stateCardHtml + speciesCardHtml + "</section>" +
      severityCardHtml +
      insightsHtml +
      compareDrawerHtml +
      detailDrawerHtml +
      leaderboardCardHtml +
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
        '" style="min-height:30px;padding:2px 9px;" data-toggle-state="' + i + '" aria-pressed="' + act + '">' +
        esc(code) + "</button>"
      );
    }
    return out.length > 0 ? out.join("") : '<span class="card-hint">No states match that query.</span>';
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
      return '<div class="card-hint" style="padding:8px;">No matching airports in ayd cube.</div>';
    }
    return matches.map(function (m) {
      var inCmp = f.compareAirports.indexOf(m.idx) >= 0;
      var cmpDisabled = !inCmp && f.compareAirports.length >= 3;
      return (
        '<div class="bb-ap-item">' +
        '<button type="button" class="bb-ap-item-main" data-pick-ap="' + m.idx + '">' +
        "<strong>" + esc(m.a.id) + "</strong> \u00B7 " + esc(m.a.state) +
        '<span class="bb-ap-item-sub">' + esc(m.a.name) + "</span>" +
        "</button>" +
        '<span class="card-hint" style="white-space:nowrap;">' + R.num(C.fmtInt(m.a.n_full), "table.airports", "Complete-year reports at " + m.a.id) + "</span>" +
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
      R.num(C.fmtInt(rec.reports), "chart.states", "Filtered reports in " + rec.code) + " reports \u00B7 Damaging share " +
      R.num(C.fmtPct(rec.known > 0 ? rec.dmgShare : null), "chart.states", C.fmtInt(rec.damaging) + " / " + C.fmtInt(rec.known) + " known") +
      " (95% Wilson CI " + R.num(C.fmtPct(rec.known > 0 ? rec.ciLo : null), "chart.states") + "\u2013" +
      R.num(C.fmtPct(rec.known > 0 ? rec.ciHi : null), "chart.states") + ")</span>" +
      '<span class="card-hint">Click tile to toggle F2 filter</span>'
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
      : '<div class="empty-state" style="padding:16px;">No species-group rows match the current F3/F4 filters at this airport.</div>';

    return (
      '<section class="card bb-detail-card card-enter" id="bb-airport-detail" aria-label="Airport detail panel">' +
      '<div class="card-head">' +
      "<div>" +
      '<h2 class="card-title">' + esc(ap.id + " \u2014 " + ap.name + " (" + ap.state + ")") + "</h2>" +
      '<div class="card-hint">Applies to: F1 Year \u00B7 F4 Damage (ayd yearly) &amp; F3 Species \u00B7 F4 Damage across eras (aegd) \u00B7 ' +
      (ap.eligible ? "Eligible for RadarNet live inference" : "Outside RadarNet training floor (shows Insufficient History in Radar)") +
      "</div></div>" +
      '<div class="bb-card-actions">' +
      '<button type="button" class="btn btn-sm btn-primary" data-deep-nav="#radar?a=' + encodeURIComponent(ap.id) + '&y=2025">Open in Radar \u2192</button>' +
      '<button type="button" class="btn btn-sm" data-deep-nav="#sim?a=' + encodeURIComponent(simTarget) + '">Open in Simulator \u2192</button>' +
      '<button type="button" class="btn btn-sm" data-toggle-cmp="' + apIdx + '"' + (cmpFull ? " disabled" : "") + ">" + (inCmp ? "\u2713 Comparing" : "+ Compare") + "</button>" +
      '<button type="button" class="btn btn-sm btn-ghost" id="bb-close-detail" aria-label="Close airport detail">\u2715 Close</button>' +
      "</div></div>" +
      '<div class="chip-row" style="margin-bottom:8px;">' +
      '<span class="chip">Reports: ' + R.num(C.fmtInt(totR), "table.airports", "Filtered ayd reports at " + ap.id) + "</span>" +
      '<span class="chip">Damaging Share: ' + R.num(C.fmtPct(totK > 0 ? ci.p : null), "table.airports", C.fmtInt(totD) + " / " + C.fmtInt(totK) + " known") + "</span>" +
      '<span class="chip">95% Wilson CI: ' + R.num(C.fmtPct(totK > 0 ? ci.lo : null), "table.airports") + "\u2013" + R.num(C.fmtPct(totK > 0 ? ci.hi : null), "table.airports") + "</span>" +
      '<span class="chip">Unknown Damage: ' + R.num(C.fmtPct(totR > 0 ? totU / totR : null), "table.airports") + "</span>" +
      "</div>" +
      '<div class="bb-detail-grid">' +
      '<div><div class="bb-rib-label" style="margin-bottom:6px;">Yearly Reports (blue) &amp; Damaging Strikes (orange)</div>' +
      (totR > 0 ? '<div class="chart-box">' + C.renderAirportHistorySVG(det.yearly) + "</div>" : '<div class="empty-state">No yearly reports in selected range.</div>') +
      "</div>" +
      '<div><div class="bb-rib-label" style="margin-bottom:6px;">Species-Group Mix by Era (complete eras)</div>' + mixTableHtml + "</div>" +
      "</div></section>"
    );
  }

  function buildAirportCompareHtml(bundle, st, agg, R, C, ST, CP, esc) {
    var details = st.filters.compareAirports.map(function (idx) {
      return { idx: idx, det: ST.getAirportDetail(bundle, idx, st.filters) };
    });
    // Compute shared Y-axis maximum across all compared airports (Section 9.5)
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
        '<div class="bb-compare-item">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
        '<div><strong style="color:var(--accent);font-size:15px;">' + esc(ap.id) + "</strong> " +
        '<span class="card-hint">' + esc(ap.state) + "</span>" +
        '<div style="font-size:12px;color:var(--text-primary);font-weight:600;">' + esc(ap.name) + "</div></div>" +
        '<button type="button" class="chip-remove" data-rm="cmpap" data-val="' + item.idx + '" aria-label="Remove ' + esc(ap.id) + ' from comparison">\u2715</button>' +
        "</div>" +
        '<div class="chart-box">' + renderSharedAxisAirportSVG(item.det.yearly, sharedMax, C, ap.id) + "</div>" +
        '<div class="chip-row" style="font-size:11px;">' +
        '<span class="chip" style="min-height:26px;">Reports: ' + R.num(C.fmtInt(totR), "table.airports") + "</span>" +
        '<span class="chip" style="min-height:26px;">Dmg: ' + R.num(C.fmtPct(totK > 0 ? ci.p : null), "table.airports") + "</span>" +
        '<span class="chip" style="min-height:26px;">Wilson LB: ' + R.num(C.fmtPct(totK > 0 ? ci.lo : null), "table.airports") + "</span>" +
        '<span class="chip" style="min-height:26px;">Unk: ' + R.num(C.fmtPct(totR > 0 ? totU / totR : null), "table.airports") + "</span>" +
        "</div>" +
        '<div class="card-hint">Top damaging group: ' +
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
      '<section class="card card-enter" style="border-color:rgba(86,180,233,0.45);" aria-label="Airport side-by-side comparison">' +
      '<div class="card-head">' +
      '<div><h2 class="card-title">Airport Comparison \u2014 Small Multiples (Shared Y-Axis)</h2>' +
      '<div class="card-hint">Applies to: F1 \u00B7 F4 (ayd yearly) &amp; F3 \u00B7 F4 (aegd eras) \u00B7 Shared vertical scale: 0 to ' +
      R.num(C.fmtInt(sharedMax), "table.airports", "Maximum yearly report count among compared airports") + " annual reports</div></div>" +
      '<div class="bb-card-actions">' +
      '<span class="chip chip-info">' + R.num(String(details.length), "table.airports") + " / 3 selected</span>" +
      '<button type="button" class="btn btn-sm btn-ghost" id="bb-clear-cmp">Clear Compare</button>' +
      "</div></div>" +
      '<div class="bb-compare-grid">' + cardsHtml + "</div>" +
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
        "Try selecting a lower <strong>Min Known n</strong> filter or clearing search.</div>"
      );
    }

    var sortCol = st.dashSort.col || "wilsonLo";
    var sortDir = st.dashSort.dir || "desc";
    function th(colKey, label, isNum) {
      var isCur = sortCol === colKey;
      var arrow = isCur ? (sortDir === "asc" ? " \u25B2" : " \u25BC") : "";
      var ariaSort = isCur ? (sortDir === "asc" ? "ascending" : "descending") : "none";
      return (
        '<th class="sortable' + (isNum ? " num" : "") + (colKey === "wilsonLo" ? " bb-col-hi" : "") +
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
        "<td><strong>" + esc(r.id) + "</strong>" +
        (r.eligible ? '<span class="bb-elig-dot" title="RadarNet eligible airport"></span>' : "") +
        ' <span style="color:var(--text-secondary);">' + esc(r.name) + '</span> <span style="color:var(--text-muted);">(' + esc(r.state) + ")</span></td>" +
        '<td class="num">' + R.num(C.fmtInt(r.reports), "table.airports", "Filtered reports at " + r.id) + "</td>" +
        '<td class="num">' + R.num(C.fmtPct(r.known > 0 ? r.dmgShare : null), "table.airports", C.fmtInt(r.damaging) + " / " + C.fmtInt(r.known) + " known") + "</td>" +
        '<td class="num bb-col-hi">' + R.num(C.fmtPct(r.known > 0 ? r.wilsonLo : null), "table.airports", "95% Wilson lower bound at " + r.id + " (n=" + C.fmtInt(r.known) + ")") + "</td>" +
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
        '<button type="button" class="btn btn-sm" id="bb-lb-toggle-all">' +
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

  /* ---- Wire All Interactive Events Cleanly ---- */
  function wireDashboardEvents(container, bundle, st, agg, stateByCode, rerender) {
    var R = root.StrikeReceipts;
    var C = root.StrikeCharts;
    var esc = R.escHtml;
    var f = st.filters;
    f.states = f.states || [];
    f.groups = f.groups || [];
    f.damages = f.damages || [];
    f.compareAirports = f.compareAirports || [];
    st.dashSort = st.dashSort || { col: "wilsonLo", dir: "desc", minN: DEFAULT_MIN_KNOWN };
    st.tableViews = st.tableViews || {};

    function doReset() {
      root.StrikeState.resetFilters();
      ui.apSearchQuery = "";
      ui.apSearchOpen = false;
      ui.tableSearch = "";
      ui.tableShowAll = false;
      ui.openHowId = null;
      ui.inspectedStateIdx = null;
      ui.emptyVariant = (ui.emptyVariant + 1) % 3;
      st.dashSort.col = "wilsonLo";
      st.dashSort.dir = "desc";
      st.dashSort.minN = DEFAULT_MIN_KNOWN;
      rerender();
    }

    // F1 Year Range & 2026 Partial Toggle
    var y0El = container.querySelector("#bb-y0");
    var y1El = container.querySelector("#bb-y1");
    if (y0El) {
      y0El.addEventListener("change", function () {
        var v = parseInt(y0El.value, 10) || 1990;
        f.yearMin = Math.max(1990, Math.min(2025, v));
        if (f.yearMax < f.yearMin) f.yearMax = f.yearMin;
        rerender();
      });
    }
    if (y1El) {
      y1El.addEventListener("change", function () {
        var v = parseInt(y1El.value, 10) || 2025;
        f.yearMax = Math.max(1990, Math.min(2025, v));
        if (f.yearMin > f.yearMax) f.yearMin = f.yearMax;
        rerender();
      });
    }
    var p26Btn = container.querySelector("#bb-p26");
    if (p26Btn) {
      p26Btn.addEventListener("click", function () {
        f.include2026 = !f.include2026;
        rerender();
      });
    }

    // More Filters Drawer Toggle
    var moreBtn = container.querySelector("#bb-more-toggle");
    if (moreBtn) {
      moreBtn.addEventListener("click", function () {
        ui.drawerOpen = !ui.drawerOpen;
        rerender();
      });
    }

    // Season Impossible Info Chip Toggle
    var seasonBtn = container.querySelector("#bb-season-btn");
    if (seasonBtn) {
      seasonBtn.addEventListener("click", function () {
        ui.seasonInfoOpen = !ui.seasonInfoOpen;
        rerender();
      });
    }
    var seasonClose = container.querySelector("#bb-season-close");
    if (seasonClose) {
      seasonClose.addEventListener("click", function () {
        ui.seasonInfoOpen = false;
        rerender();
      });
    }

    // Reset Buttons
    var resetBtn = container.querySelector("#bb-reset-btn");
    if (resetBtn) resetBtn.addEventListener("click", doReset);
    var emptyReset = container.querySelector("#bb-empty-reset");
    if (emptyReset) emptyReset.addEventListener("click", doReset);

    // F5 Airport Search (in-place dropdown update without losing input focus!)
    var apInput = container.querySelector("#bb-ap-search");
    var apDrop = container.querySelector("#bb-ap-results");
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

    // F2 State Drawer Search (in-place update without losing input focus!)
    var stSearch = container.querySelector("#bb-st-search");
    var stGrid = container.querySelector("#bb-st-chip-grid");
    if (stSearch && stGrid) {
      stSearch.addEventListener("input", function () {
        ui.drawerStateQuery = stSearch.value;
        stGrid.innerHTML = buildStateDrawerChipsHtml(bundle, f);
      });
    }

    // Leaderboard Live Search (in-place table body update without losing focus!)
    var lbSearch = container.querySelector("#bb-lb-search");
    var lbWrap = container.querySelector("#bb-lb-table-wrap");
    var lbCount = container.querySelector("#bb-lb-count");
    if (lbSearch && lbWrap) {
      lbSearch.addEventListener("input", function () {
        ui.tableSearch = lbSearch.value;
        var nextRows = getFilteredSortedAirports(agg.airports, st.dashSort, ui.tableSearch);
        lbWrap.innerHTML = buildLeaderboardTableHtml(nextRows, st, f, R, C, esc);
        if (lbCount) {
          lbCount.innerHTML = R.num(C.fmtInt(nextRows.length), "table.airports") + " matching airports";
        }
      });
    }

    // Live hover/focus state tile inspector (zero full rerender, instant 60fps!)
    var inspectorEl = container.querySelector("#bb-state-inspector");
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

    // Delegated click handler inside container (cleanly respects .ev-num receipts!)
    container.onclick = function (ev) {
      // Never hijack Evidence Receipt clicks!
      if (ev.target.closest && ev.target.closest(".ev-num")) return;

      // Close F5 airport dropdown if clicking outside it
      if (ui.apSearchOpen && apDrop && !ev.target.closest(".bb-ap-wrap")) {
        ui.apSearchOpen = false;
        apDrop.style.display = "none";
      }

      var el;

      // Remove active filter chip
      el = ev.target.closest("[data-rm]");
      if (el) {
        var rm = el.getAttribute("data-rm");
        var rv = parseInt(el.getAttribute("data-val"), 10);
        if (rm === "years") { f.yearMin = 1990; f.yearMax = 2025; }
        else if (rm === "p26") f.include2026 = false;
        else if (rm === "state") toggleArrayVal(f.states, rv);
        else if (rm === "group") toggleArrayVal(f.groups, rv);
        else if (rm === "damage") toggleArrayVal(f.damages, rv);
        else if (rm === "selap") f.selectedAirport = null;
        else if (rm === "cmpap") toggleArrayVal(f.compareAirports, rv);
        rerender();
        return;
      }

      // State drawer tab
      el = ev.target.closest("[data-st-tab]");
      if (el) {
        ui.drawerStateTab = el.getAttribute("data-st-tab");
        rerender();
        return;
      }

      // Toggle F2 state (from drawer, tile map, territories strip, or state table)
      el = ev.target.closest("[data-toggle-state]");
      if (el) {
        var sIdx = parseInt(el.getAttribute("data-toggle-state"), 10);
        if (!isNaN(sIdx) && sIdx >= 0) {
          toggleArrayVal(f.states, sIdx);
          ui.inspectedStateIdx = sIdx;
          rerender();
        }
        return;
      }

      // Toggle F3 species group
      el = ev.target.closest("[data-toggle-group]");
      if (el) {
        var gIdx = parseInt(el.getAttribute("data-toggle-group"), 10);
        if (!isNaN(gIdx)) {
          toggleArrayVal(f.groups, gIdx);
          rerender();
        }
        return;
      }

      // Toggle F4 damage code
      el = ev.target.closest("[data-toggle-dmg]");
      if (el) {
        var dIdx = parseInt(el.getAttribute("data-toggle-dmg"), 10);
        if (!isNaN(dIdx)) {
          toggleArrayVal(f.damages, dIdx);
          rerender();
        }
        return;
      }

      // Clear buttons inside drawer/map
      if (ev.target.closest("#bb-clear-states")) { f.states = []; rerender(); return; }
      if (ev.target.closest("#bb-clear-groups")) { f.groups = []; rerender(); return; }
      if (ev.target.closest("#bb-clear-dmgs")) { f.damages = []; rerender(); return; }
      if (ev.target.closest("#bb-clear-cmp")) { f.compareAirports = []; rerender(); return; }
      if (ev.target.closest("#bb-close-detail")) { f.selectedAirport = null; rerender(); return; }

      // View-as-Table toggles
      el = ev.target.closest("[data-toggle-table]");
      if (el) {
        var tk = el.getAttribute("data-toggle-table");
        st.tableViews[tk] = !st.tableViews[tk];
        rerender();
        return;
      }

      // Insight "How computed" popover toggle
      el = ev.target.closest("[data-how-id]");
      if (el) {
        var hid = el.getAttribute("data-how-id");
        ui.openHowId = ui.openHowId === hid ? null : hid;
        rerender();
        return;
      }

      // Pick airport from F5 dropdown
      el = ev.target.closest("[data-pick-ap]");
      if (el) {
        var pid = parseInt(el.getAttribute("data-pick-ap"), 10);
        if (!isNaN(pid)) {
          f.selectedAirport = pid;
          ui.apSearchOpen = false;
          ui.apSearchQuery = "";
          rerender();
        }
        return;
      }

      // Toggle Compare Airport (up to 3)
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
      if (ev.target.closest("#bb-cmp-top3")) {
        var topList = getFilteredSortedAirports(agg.airports, st.dashSort, ui.tableSearch).slice(0, 3);
        f.compareAirports = topList.map(function (r) { return r.a; });
        rerender();
        return;
      }

      // Deep links to Radar / Simulator
      el = ev.target.closest("[data-deep-nav]");
      if (el) {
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
          var detEl = document.getElementById("bb-airport-detail");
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
      if (ev.target.closest("#bb-lb-toggle-all")) {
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
        }
        return;
      }
    };

    // Keyboard activation for sortable table headers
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
