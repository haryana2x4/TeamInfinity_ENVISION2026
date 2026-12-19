"""
StrikeSense PS08 — Gate G19 Automated UI Bounding-Box Overlap, Mobile Fold,
Jargon Chip & FPS Audit (v4 CRUSH Edition).

Tests ALL 7 tabs (#dash, #radar, #sim, #lab, #play, #about, #verdict)
across 3 viewports:
  - desktop_1440x900 (1440 x 900)
  - tablet_768x1024  (768 x 1024)
  - mobile_390x844   (390 x 844)

Checks at every tab & width:
  (a) Zero console errors, zero page errors, zero external network requests.
  (b) Zero horizontal overflow (document.documentElement.scrollWidth <= window.innerWidth + 1).
  (c) UI-1 Mascot & Fixed-Element Overlap Test:
      Computes getBoundingClientRect() of the Mascot button/widget (if visible)
      AND bottom mobile nav bar (if visible) vs every visible interactive/text
      card/button/input/KPI inside #screen-root; asserts ZERO unintentional
      bounding-box intersection (ignoring open modal/popover overlays).
  (d) UI-2 Mobile Fold & Tap Target Test (390x844):
      - Primary nav does not wrap into 3+ rows.
      - #dash KPI cards start above/near the fold (first_kpi.top < 760).
      - Primary mobile nav & filter tap targets are >= 44px tall or wide.
  (e) UI-5 Jargon Chip Check:
      Asserts zero visible text chips/tokens equal to F1, F2, F3, F4 anywhere in DOM.
  (f) Measured FPS & Load Time:
      Measures fresh page load / first paint time + 1.5s requestAnimationFrame FPS
      on #dash and #radar, writing structured JSON to `work/ui_audit_v4.json`.

CLI:
  python tests/test_ui_overlap_fps.py                 # fails (exit 1) on any violation
  python tests/test_ui_overlap_fps.py --report-only   # baseline audit mode (exit 0)
  python tests/test_ui_overlap_fps.py --http          # serve docs/ via local HTTP instead of file://
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import socketserver
import sys
import threading
import time
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ai.config import DOCS_DIR, WORK_DIR

TABS = ["#dash", "#radar", "#sim", "#lab", "#play", "#about", "#verdict"]
VIEWPORTS = [
    ("desktop_1440x900", 1440, 900),
    ("tablet_768x1024", 768, 1024),
    ("mobile_390x844", 390, 844),
]

# JavaScript audit helper evaluated in page context for UI-1, UI-2, UI-5 & overflow
_AUDIT_JS = r"""
({ isMobile, isDash, scrollPhase }) => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scrollWidth = document.documentElement.scrollWidth;
  const scrollHeight = document.documentElement.scrollHeight;
  const overflowX = scrollWidth - vw;

  function isVisible(el) {
    if (!el || !(el instanceof Element)) return false;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") <= 0.01) {
      return false;
    }
    const r = el.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2;
  }

  function inModalOrPopover(el) {
    return Boolean(
      el.closest(".tour-backdrop, .tour-modal, .receipt-popover, [role='dialog'], .modal, .popover")
    );
  }

  function rectObj(r) {
    return {
      left: Math.round(r.left * 10) / 10,
      top: Math.round(r.top * 10) / 10,
      right: Math.round(r.right * 10) / 10,
      bottom: Math.round(r.bottom * 10) / 10,
      width: Math.round(r.width * 10) / 10,
      height: Math.round(r.height * 10) / 10,
    };
  }

  function intersectArea(a, b) {
    const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
    const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return { ix, iy, area: ix * iy };
  }

  function describeEl(el) {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? "#" + el.id : "";
    const cls = (typeof el.className === "string" && el.className.trim())
      ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
      : "";
    const txt = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48);
    return `${tag}${id}${cls}${txt ? `("${txt}")` : ""}`;
  }

  // ---- UI-1: Identify Mascot & Fixed Bottom Mobile Nav Elements ----
  const fixedOverlays = [];
  const seenOverlays = new Set();

  // 1) Mascot rendered controls (prefer concrete visible button/bubble over pointer-events:none wrapper)
  const mascotSelectors = [
    "#finn-widget .finn-btn",
    "#finn-widget .finn-bubble",
    "#finn-widget button",
    ".finn-btn",
    ".finn-bubble",
    "[data-mascot]",
    ".mascot-btn",
  ];
  for (const sel of mascotSelectors) {
    for (const el of document.querySelectorAll(sel)) {
      if (seenOverlays.has(el) || !isVisible(el) || inModalOrPopover(el)) continue;
      // Only treat as fixed overlay if element or ancestor is position:fixed or sticky floating
      const r = el.getBoundingClientRect();
      seenOverlays.add(el);
      fixedOverlays.push({
        kind: "mascot",
        el,
        label: describeEl(el),
        rect: r,
        position: window.getComputedStyle(el.closest("#finn-widget") || el).position,
      });
    }
  }

  // 2) Bottom mobile nav bar (explicit selectors + generic bottom-anchored position:fixed bar)
  const bottomNavSelectors = [
    "nav.mobile-bottom-nav",
    ".mobile-bottom-nav",
    ".bottom-nav",
    ".mobile-nav",
    "[data-mobile-nav]",
    "nav[aria-label*='mobile' i]",
  ];
  for (const sel of bottomNavSelectors) {
    for (const el of document.querySelectorAll(sel)) {
      if (seenOverlays.has(el) || !isVisible(el) || inModalOrPopover(el)) continue;
      const cs = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      seenOverlays.add(el);
      fixedOverlays.push({
        kind: "bottom_nav",
        el,
        label: describeEl(el),
        rect: r,
        position: cs.position,
      });
    }
  }

  // Generic scan for any bottom-anchored fixed bar not already captured
  for (const el of document.querySelectorAll("body *")) {
    if (seenOverlays.has(el) || inModalOrPopover(el)) continue;
    if (el.id === "sky-canvas" || el.id === "finn-widget" || el.classList.contains("skip-link") || el.classList.contains("presenter-bar")) {
      continue;
    }
    const cs = window.getComputedStyle(el);
    if (cs.position !== "fixed" || cs.pointerEvents === "none") continue;
    if (!isVisible(el)) continue;
    const r = el.getBoundingClientRect();
    // Skip full-viewport backdrops
    if (r.width >= vw * 0.95 && r.height >= vh * 0.85) continue;
    if (r.bottom >= vh - 32 && r.width >= vw * 0.45 && r.height >= 34 && r.height <= 140) {
      // Avoid adding child if parent already added
      if (Array.from(seenOverlays).some((p) => p.contains(el))) continue;
      seenOverlays.add(el);
      fixedOverlays.push({
        kind: "bottom_nav",
        el,
        label: describeEl(el),
        rect: r,
        position: cs.position,
      });
    }
  }

  // Collect visible target interactive/text/card/KPI elements inside #screen-root
  const screenRoot = document.getElementById("screen-root");
  const targetSelector = [
    "button",
    "a[href]",
    "input",
    "select",
    "textarea",
    "[role='button']",
    ".bb-kpi",
    ".kpi-card",
    ".card",
    ".bb-insight",
    ".insight-card",
    ".da-col",
    ".bb-ribbon",
    ".empty-state",
    "h1",
    "h2",
    "h3",
    "p",
    "td",
    "th",
    ".ev-num",
    ".chart-svg",
    ".r5-box",
    ".bb-drift-strip",
  ].join(", ");

  function clippedRect(el) {
    const r = el.getBoundingClientRect();
    let left = r.left, top = r.top, right = r.right, bottom = r.bottom;
    let p = el.parentElement;
    while (p && p !== document.body && p !== document.documentElement) {
      const pcs = window.getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(pcs.overflowY) || /(auto|scroll|hidden|clip)/.test(pcs.overflowX)) {
        const pr = p.getBoundingClientRect();
        left = Math.max(left, pr.left);
        top = Math.max(top, pr.top);
        right = Math.min(right, pr.right);
        bottom = Math.min(bottom, pr.bottom);
      }
      p = p.parentElement;
    }
    if (right - left <= 1 || bottom - top <= 1) return null;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  const targets = [];
  if (screenRoot) {
    for (const el of screenRoot.querySelectorAll(targetSelector)) {
      if (!isVisible(el) || inModalOrPopover(el)) continue;
      const r = clippedRect(el);
      if (!r) continue;
      // Must intersect the current viewport to be visible on screen right now
      if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
      targets.push({ el, rect: r });
    }
  }

  const isScrollable = scrollHeight > vh + 2;
  const overlapViolations = [];
  const bottomNavScroll0Info = [];

  // Check fixed-vs-fixed collisions (e.g., Mascot colliding with Bottom Mobile Nav)
  for (let i = 0; i < fixedOverlays.length; i++) {
    for (let j = i + 1; j < fixedOverlays.length; j++) {
      const A = fixedOverlays[i];
      const B = fixedOverlays[j];
      if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
      const ov = intersectArea(A.rect, B.rect);
      if (ov.ix > 2 && ov.iy > 2) {
        overlapViolations.push({
          type: "fixed_vs_fixed",
          scrollPhase,
          overlayA: `${A.kind}:${A.label}`,
          overlayB: `${B.kind}:${B.label}`,
          overlapPx: { w: Math.round(ov.ix), h: Math.round(ov.iy) },
          rectA: rectObj(A.rect),
          rectB: rectObj(B.rect),
        });
      }
    }
  }

  // Check each fixed overlay vs #screen-root content elements
  for (const ovObj of fixedOverlays) {
    const hits = [];
    for (const t of targets) {
      if (ovObj.el.contains(t.el) || t.el.contains(ovObj.el)) continue;
      const ov = intersectArea(ovObj.rect, t.rect);
      if (ov.ix > 2 && ov.iy > 2) {
        // Prioritize interactive / text / KPI hits over broad container .card hits
        const isInteractive = t.el.matches("button, a[href], input, select, textarea, [role='button'], .ev-num");
        const isKpiOrCard = t.el.matches(".bb-kpi, .kpi-card, .card, .bb-insight, .insight-card, .bb-ribbon");
        hits.push({
          target: describeEl(t.el),
          priority: isInteractive ? 0 : (isKpiOrCard ? 1 : 2),
          overlapPx: { w: Math.round(ov.ix), h: Math.round(ov.iy), area: Math.round(ov.area) },
          targetRect: rectObj(t.rect),
        });
      }
    }
    if (hits.length > 0) {
      hits.sort((a, b) => a.priority - b.priority || b.overlapPx.area - a.overlapPx.area);
      // For Mascot: ANY overlap with #screen-root content at scroll=0 or scroll=bottom is a UI-1 violation!
      // For fixed bottom_nav: overlap at scroll=bottom OR on a non-scrollable page is a UI-1 violation
      // (at scroll=0 on a tall scrollable page, content naturally scrolls behind a fixed bottom tab bar).
      const isHardViolation =
        ovObj.kind === "mascot" ||
        ovObj.position !== "fixed" ||
        scrollPhase === "bottom" ||
        !isScrollable;

      const entry = {
        type: `${ovObj.kind}_overlaps_content`,
        scrollPhase,
        overlay: ovObj.label,
        overlayPosition: ovObj.position,
        overlayRect: rectObj(ovObj.rect),
        totalOverlappingElements: hits.length,
        samples: hits.slice(0, 6),
      };
      if (isHardViolation) {
        overlapViolations.push(entry);
      } else {
        bottomNavScroll0Info.push(entry);
      }
    }
  }

  // ---- UI-2: Mobile Fold, Nav Wrapping & Tap Targets (390x844, measured at top scrollPhase) ----
  let ui2 = null;
  if (isMobile && scrollPhase === "top") {
    function countVisualRows(rects) {
      const tops = rects.map((r) => r.top).sort((a, b) => a - b);
      const rows = [];
      for (const tp of tops) {
        if (rows.length === 0 || Math.abs(tp - rows[rows.length - 1]) >= 14) {
          rows.push(tp);
        }
      }
      return rows.length;
    }

    // Primary nav tabs (check visible .nav-tab in topbar OR visible mobile bottom nav links/buttons)
    const topNavTabs = Array.from(document.querySelectorAll(".topbar .nav-tab")).filter(isVisible);
    const mobileBottomNavItems = Array.from(
      document.querySelectorAll("nav.mobile-tabbar a, nav.mobile-tabbar button, nav.mobile-bottom-nav a, nav.mobile-bottom-nav button, .mobile-bottom-nav a, .mobile-bottom-nav button, .bottom-nav a, .bottom-nav button, .mobile-nav a, .mobile-nav button, [data-mobile-nav] a, [data-mobile-nav] button")
    ).filter(isVisible);
    const primaryNavItems = mobileBottomNavItems.length > 0 ? mobileBottomNavItems : topNavTabs;

    const navTabRows = countVisualRows(primaryNavItems.map((el) => el.getBoundingClientRect()));

    // Also measure total visual rows in the sticky .topbar header (brand + visible nav tabs + visible controls)
    const topbarItems = Array.from(
      document.querySelectorAll(".topbar .brand, .topbar .nav-tab, .topbar .ctrl-btn")
    ).filter(isVisible);
    const topbarEl = document.querySelector(".topbar");
    const topbarHeight = topbarEl && isVisible(topbarEl) ? Math.round(topbarEl.getBoundingClientRect().height) : 0;
    const topbarRows = countVisualRows(topbarItems.map((el) => el.getBoundingClientRect()));

    // KPI fold check on #dash
    let kpiTops = [];
    let firstKpiTop = null;
    if (isDash) {
      const kpis = Array.from(document.querySelectorAll("#screen-root .fd-kpi-cell, #screen-root .bb-kpi, #screen-root .kpi-card")).filter(isVisible);
      kpiTops = kpis.map((el) => Math.round(el.getBoundingClientRect().top));
      if (kpiTops.length > 0) firstKpiTop = Math.min(...kpiTops);
    }

    // Primary mobile nav & filter tap targets (>= 44px tall or wide; also track height < 44 as advisory)
    const tapCandidates = [
      ...primaryNavItems,
      ...Array.from(document.querySelectorAll(".topbar .ctrl-btn, .topbar .finn-dock-btn")).filter(isVisible),
      ...Array.from(
        document.querySelectorAll(
          "#screen-root .fd-ctrl-bar button, #screen-root .fd-ctrl-bar select, #screen-root .fd-seg-btn, " +
          "#screen-root .bb-ribbon button, #screen-root .bb-ribbon select, #screen-root .bb-ribbon input, " +
          "#screen-root .dash-mobile-filter-bar button, #screen-root .filter-sidebar button, #screen-root .filter-sidebar select"
        )
      ).filter(isVisible),
    ];
    const seenTap = new Set();
    const tapFailures = [];
    const tapHeightAdvisory = [];
    for (const el of tapCandidates) {
      if (seenTap.has(el)) continue;
      seenTap.add(el);
      const r = el.getBoundingClientRect();
      const w = Math.round(r.width * 10) / 10;
      const h = Math.round(r.height * 10) / 10;
      if (w < 43.5 && h < 43.5) {
        tapFailures.push({ element: describeEl(el), width: w, height: h });
      }
      if (h < 43.5) {
        tapHeightAdvisory.push({ element: describeEl(el), width: w, height: h });
      }
    }

    ui2 = {
      navTabRows,
      topbarRows,
      topbarHeight,
      firstKpiTop,
      kpiTops,
      tapCheckedCount: seenTap.size,
      tapFailures,
      tapHeightAdvisoryCount: tapHeightAdvisory.length,
      tapHeightAdvisory: tapHeightAdvisory.slice(0, 8),
      violations: [],
    };
    if (navTabRows >= 3) {
      ui2.violations.push(`Primary nav wraps into ${navTabRows} rows (>= 3)`);
    }
    if (topbarRows >= 3) {
      ui2.violations.push(`Topbar chrome wraps into ${topbarRows} rows (>= 3, height=${topbarHeight}px)`);
    }
    if (isDash && (firstKpiTop === null || firstKpiTop >= 760)) {
      ui2.violations.push(`#dash first KPI below fold threshold: top=${firstKpiTop}px (must be < 760px)`);
    }
    if (tapFailures.length > 0) {
      ui2.violations.push(`${tapFailures.length} primary mobile nav/filter tap targets < 44px in both width & height`);
    }
  }

  // ---- UI-5: Jargon Chip Check (zero visible F1, F2, F3, F4 tokens/chips anywhere in DOM) ----
  const jargonViolations = [];
  if (scrollPhase === "top") {
    const jargonRe = /\bF[1-4]\b/;
    const f1ScoreRe = /\bF1[\s-]score\b/i;

    // 1) Inspect visible text nodes directly (catches leaf text cleanly without duplicate ancestor hits)
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let node;
    const seenJargonEls = new Set();
    while ((node = walker.nextNode())) {
      const raw = (node.nodeValue || "").trim();
      if (!raw || !jargonRe.test(raw) || f1ScoreRe.test(raw)) continue;
      const parent = node.parentElement;
      if (!parent || seenJargonEls.has(parent)) continue;
      if (parent.closest("script, style, noscript, .sr-only") || !isVisible(parent)) continue;
      seenJargonEls.add(parent);
      const tokens = raw.match(/\bF[1-4]\b/g) || [];
      const isChipLike = parent.matches(
        ".bb-applies-tag, .chip, .badge, .pill, .tag, .bb-rib-label, label, button, span"
      );
      jargonViolations.push({
        kind: /^F[1-4]$/.test(raw) ? "exact_chip" : (isChipLike ? "chip_or_label" : "inline_text"),
        tokens: Array.from(new Set(tokens)),
        element: describeEl(parent),
        text: raw.slice(0, 90),
      });
    }

    // 2) Also check visible input placeholders (e.g. "F1 ..." if any)
    for (const inp of document.querySelectorAll("input[placeholder], textarea[placeholder]")) {
      if (!isVisible(inp)) continue;
      const ph = (inp.getAttribute("placeholder") || "").trim();
      if (ph && jargonRe.test(ph) && !f1ScoreRe.test(ph)) {
        jargonViolations.push({
          kind: "placeholder",
          tokens: Array.from(new Set(ph.match(/\bF[1-4]\b/g) || [])),
          element: describeEl(inp),
          text: ph.slice(0, 90),
        });
      }
    }
  }

  return {
    viewport: { width: vw, height: vh },
    scrollWidth,
    scrollHeight,
    overflowX,
    fixedOverlayCount: fixedOverlays.length,
    fixedOverlays: fixedOverlays.map((o) => ({ kind: o.kind, label: o.label, position: o.position, rect: rectObj(o.rect) })),
    overlapViolations,
    bottomNavScroll0Info,
    ui2,
    jargonViolations,
  };
}
"""

# 1.5-second requestAnimationFrame FPS probe
_FPS_JS = r"""
(durationMs) => new Promise((resolve) => {
  const times = [];
  let start = null;
  function step(ts) {
    if (start === null) start = ts;
    times.push(ts);
    if (ts - start < durationMs) {
      requestAnimationFrame(step);
    } else {
      const elapsedMs = times.length >= 2 ? (times[times.length - 1] - times[0]) : durationMs;
      const deltas = [];
      for (let i = 1; i < times.length; i++) deltas.push(times[i] - times[i - 1]);
      deltas.sort((a, b) => a - b);
      const frames = Math.max(0, times.length - 1);
      const fps = elapsedMs > 0 ? (frames * 1000.0) / elapsedMs : 0;
      const avgMs = frames > 0 ? elapsedMs / frames : 0;
      const p95Ms = deltas.length > 0 ? deltas[Math.min(deltas.length - 1, Math.floor(deltas.length * 0.95))] : 0;
      const maxMs = deltas.length > 0 ? deltas[deltas.length - 1] : 0;
      resolve({
        durationMs: Math.round(elapsedMs * 10) / 10,
        frames,
        fps: Math.round(fps * 10) / 10,
        avgFrameMs: Math.round(avgMs * 100) / 100,
        p95FrameMs: Math.round(p95Ms * 100) / 100,
        maxFrameMs: Math.round(maxMs * 100) / 100,
      });
    }
  }
  requestAnimationFrame(step);
})
"""


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        pass


def _start_local_http(root_dir: Path) -> tuple[socketserver.TCPServer, str]:
    handler = functools.partial(_QuietHandler, directory=str(root_dir))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, f"http://127.0.0.1:{port}/index.html"


def _is_external_request(url: str, local_origin: str | None) -> bool:
    if not (url.startswith("http://") or url.startswith("https://")):
        return False
    if local_origin and url.startswith(local_origin):
        return False
    return True


def _measure_page_audit(page: Page, is_mobile: bool, is_dash: bool) -> dict[str, Any]:
    # Audit at scrollY = 0
    page.evaluate("() => window.scrollTo(0, 0)")
    page.wait_for_timeout(80)
    top_res = page.evaluate(_AUDIT_JS, {"isMobile": is_mobile, "isDash": is_dash, "scrollPhase": "top"})

    # Audit at bottom scroll position (catches fixed bottom nav / mascot covering footer/bottom controls)
    max_scroll = page.evaluate("() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight)")
    bottom_overlaps: list[dict[str, Any]] = []
    if max_scroll > 4:
        page.evaluate("(y) => window.scrollTo(0, y)", max_scroll)
        page.wait_for_timeout(80)
        bot_res = page.evaluate(_AUDIT_JS, {"isMobile": is_mobile, "isDash": is_dash, "scrollPhase": "bottom"})
        bottom_overlaps = bot_res["overlapViolations"]
        page.evaluate("() => window.scrollTo(0, 0)")

    top_res["overlapViolations"].extend(bottom_overlaps)
    return top_res


def run_ui_audit(
    use_http: bool = False,
    custom_url: str | None = None,
    report_only: bool = False,
) -> dict[str, Any]:
    httpd = None
    local_origin = None
    if custom_url:
        base_url = custom_url.split("#")[0]
        if base_url.startswith("http://127.0.0.1") or base_url.startswith("http://localhost"):
            parts = base_url.split("/")
            local_origin = "/".join(parts[:3])
    elif use_http:
        httpd, base_url = _start_local_http(DOCS_DIR)
        parts = base_url.split("/")
        local_origin = "/".join(parts[:3])
    else:
        base_url = (DOCS_DIR / "index.html").resolve().as_uri()

    report: dict[str, Any] = {
        "gate": "G19",
        "target_url": base_url,
        "report_only": report_only,
        "tabs": TABS,
        "viewports": [v[0] for v in VIEWPORTS],
        "load_timing": {},
        "fps": {},
        "console_errors": [],
        "page_errors": [],
        "external_requests": [],
        "matrix": {},
        "violation_summary": {
            "console_errors": 0,
            "page_errors": 0,
            "external_requests": 0,
            "horizontal_overflow": 0,
            "ui1_overlaps": 0,
            "ui2_mobile_fold_nav_tap": 0,
            "ui5_jargon_chips": 0,
            "total_violations": 0,
        },
        "violations": [],
        "passed": False,
    }

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            # ---- 1. Measure fresh Load Time & First Paint at desktop 1440x900 ----
            perf_page = browser.new_page(viewport={"width": 1440, "height": 900})
            perf_page.add_init_script("localStorage.setItem('strikesense_tour_done','1');")
            t0 = time.perf_counter()
            perf_page.goto(f"{base_url}#dash", wait_until="load", timeout=30000)
            perf_page.wait_for_selector("#screen-root .ev-num", timeout=15000)
            wall_first_paint_ms = round((time.perf_counter() - t0) * 1000.0, 1)

            nav_metrics = perf_page.evaluate(
                """() => {
                  const nav = performance.getEntriesByType('navigation')[0];
                  const paints = {};
                  for (const pe of performance.getEntriesByType('paint')) {
                    paints[pe.name] = Math.round(pe.startTime * 10) / 10;
                  }
                  return {
                    domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd * 10) / 10 : null,
                    loadEventEndMs: nav ? Math.round(nav.loadEventEnd * 10) / 10 : null,
                    paints,
                  };
                }"""
            )
            report["load_timing"] = {
                "wall_first_paint_ms": wall_first_paint_ms,
                **nav_metrics,
            }

            # ---- 2. Measure 1.5s requestAnimationFrame FPS on #dash and #radar ----
            perf_page.wait_for_timeout(150)
            report["fps"]["dash_1440x900"] = perf_page.evaluate(_FPS_JS, 1500)

            perf_page.goto(f"{base_url}#radar", wait_until="load", timeout=30000)
            perf_page.wait_for_selector("#screen-root", timeout=10000)
            perf_page.wait_for_timeout(200)
            report["fps"]["radar_1440x900"] = perf_page.evaluate(_FPS_JS, 1500)
            perf_page.close()

            # ---- 3. Full 7 Tabs x 3 Viewports Matrix Audit ----
            for vp_name, w, h in VIEWPORTS:
                is_mobile = w <= 420
                report["matrix"][vp_name] = {}

                page = browser.new_page(viewport={"width": w, "height": h})
                page.add_init_script("localStorage.setItem('strikesense_tour_done','1');")

                ctx_tab = {"current": "init"}

                def _on_console(msg, _vp=vp_name, _ctx=ctx_tab):
                    if msg.type == "error":
                        report["console_errors"].append(f"[{_vp} {_ctx['current']}] {msg.text}")

                def _on_pageerror(err, _vp=vp_name, _ctx=ctx_tab):
                    report["page_errors"].append(f"[{_vp} {_ctx['current']}] {err}")

                def _on_request(req, _vp=vp_name, _ctx=ctx_tab):
                    if _is_external_request(req.url, local_origin):
                        report["external_requests"].append(f"[{_vp} {_ctx['current']}] {req.url}")

                page.on("console", _on_console)
                page.on("pageerror", _on_pageerror)
                page.on("request", _on_request)

                # Initial navigation to #dash so scripts & bundle initialize once
                ctx_tab["current"] = "#dash"
                page.goto(f"{base_url}#dash", wait_until="load", timeout=30000)
                page.wait_for_selector("#screen-root", timeout=15000)

                for tab in TABS:
                    ctx_tab["current"] = tab
                    if tab != "#dash":
                        page.evaluate("(h) => { window.location.hash = h; }", tab)
                    else:
                        page.evaluate("() => { if (window.location.hash !== '#dash') window.location.hash = '#dash'; }")
                    page.wait_for_timeout(220)

                    res = _measure_page_audit(page, is_mobile=is_mobile, is_dash=(tab == "#dash"))
                    report["matrix"][vp_name][tab] = res

                    # Collect violations for this (viewport, tab)
                    if res["overflowX"] > 1:
                        report["violation_summary"]["horizontal_overflow"] += 1
                        report["violations"].append(
                            {
                                "code": "OVERFLOW_X",
                                "viewport": vp_name,
                                "tab": tab,
                                "detail": f"Horizontal overflow {res['overflowX']}px (scrollWidth={res['scrollWidth']} > innerWidth={w})",
                            }
                        )

                    if res["overlapViolations"]:
                        report["violation_summary"]["ui1_overlaps"] += len(res["overlapViolations"])
                        for ov in res["overlapViolations"]:
                            sample_targets = ", ".join(s["target"] for s in ov.get("samples", [])[:3])
                            if ov["type"] == "fixed_vs_fixed":
                                detail = f"{ov['overlayA']} overlaps {ov['overlayB']} ({ov['overlapPx']['w']}x{ov['overlapPx']['h']}px)"
                            else:
                                detail = (
                                    f"{ov['overlay']} ({ov['scrollPhase']}) overlaps "
                                    f"{ov['totalOverlappingElements']} element(s): {sample_targets}"
                                )
                            report["violations"].append(
                                {
                                    "code": "UI-1_OVERLAP",
                                    "viewport": vp_name,
                                    "tab": tab,
                                    "detail": detail,
                                }
                            )

                    if res["ui2"] and res["ui2"]["violations"]:
                        for msg in res["ui2"]["violations"]:
                            report["violation_summary"]["ui2_mobile_fold_nav_tap"] += 1
                            report["violations"].append(
                                {
                                    "code": "UI-2_MOBILE",
                                    "viewport": vp_name,
                                    "tab": tab,
                                    "detail": msg,
                                }
                            )

                    if res["jargonViolations"]:
                        report["violation_summary"]["ui5_jargon_chips"] += len(res["jargonViolations"])
                        sample_j = "; ".join(
                            f"{j['kind']}:{j['tokens']} in '{j['text'][:40]}'"
                            for j in res["jargonViolations"][:4]
                        )
                        report["violations"].append(
                            {
                                "code": "UI-5_JARGON",
                                "viewport": vp_name,
                                "tab": tab,
                                "detail": f"{len(res['jargonViolations'])} visible F1-F4 jargon item(s): {sample_j}",
                            }
                        )

                # Also capture mobile #dash FPS for completeness
                if vp_name == "mobile_390x844":
                    page.evaluate("() => { window.location.hash = '#dash'; }")
                    page.wait_for_timeout(180)
                    report["fps"]["dash_390x844"] = page.evaluate(_FPS_JS, 1500)

                page.close()

            browser.close()
    finally:
        if httpd is not None:
            httpd.shutdown()
            httpd.server_close()

    # Tally console / page / network errors
    report["violation_summary"]["console_errors"] = len(report["console_errors"])
    report["violation_summary"]["page_errors"] = len(report["page_errors"])
    report["violation_summary"]["external_requests"] = len(report["external_requests"])

    for ce in report["console_errors"]:
        report["violations"].append({"code": "CONSOLE_ERROR", "viewport": "-", "tab": "-", "detail": ce})
    for pe in report["page_errors"]:
        report["violations"].append({"code": "PAGE_ERROR", "viewport": "-", "tab": "-", "detail": pe})
    for er in report["external_requests"]:
        report["violations"].append({"code": "EXTERNAL_NET", "viewport": "-", "tab": "-", "detail": er})

    # FPS stall guard
    for k, fps_obj in report["fps"].items():
        if fps_obj["frames"] < 5 or fps_obj["fps"] < 5.0:
            report["violations"].append(
                {
                    "code": "FPS_STALL",
                    "viewport": k,
                    "tab": k.split("_")[0],
                    "detail": f"Animation loop stalled: {fps_obj['fps']} FPS ({fps_obj['frames']} frames)",
                }
            )

    total_v = len(report["violations"])
    report["violation_summary"]["total_violations"] = total_v
    report["passed"] = total_v == 0

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    out_path = WORK_DIR / "ui_audit_v4.json"
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")

    # Concise CLI summary
    status = "PASS" if report["passed"] else ("BASELINE-REPORT" if report_only else "FAIL")
    s = report["violation_summary"]
    print(f"[{status}] test_ui_overlap_fps.py (G19) | 7 tabs x 3 viewports | url={base_url}")
    print(
        f"  Errors: console={s['console_errors']} page={s['page_errors']} external_net={s['external_requests']} "
        f"| overflow_x={s['horizontal_overflow']}"
    )
    print(
        f"  Audits: UI-1 overlaps={s['ui1_overlaps']} | UI-2 mobile={s['ui2_mobile_fold_nav_tap']} "
        f"| UI-5 jargon={s['ui5_jargon_chips']} | total_violation_entries={total_v}"
    )
    dash_fps = report["fps"].get("dash_1440x900", {})
    radar_fps = report["fps"].get("radar_1440x900", {})
    mob_fps = report["fps"].get("dash_390x844", {})
    print(
        f"  Perf: first_paint={report['load_timing'].get('wall_first_paint_ms')}ms | "
        f"FPS(#dash 1440)={dash_fps.get('fps')} | FPS(#radar 1440)={radar_fps.get('fps')} | "
        f"FPS(#dash 390)={mob_fps.get('fps')}"
    )
    if report["violations"]:
        print("  Violations:")
        for v in report["violations"]:
            print(f"    - [{v['code']}] {v['viewport']} {v['tab']}: {v['detail']}")
    print(f"  Report saved -> {out_path}")

    if not report["passed"] and not report_only:
        sys.exit(1)
    return report


def main() -> None:
    ap = argparse.ArgumentParser(description="StrikeSense PS08 Gate G19 UI Overlap, Mobile Fold, Jargon & FPS Audit")
    ap.add_argument(
        "--report-only",
        action="store_true",
        help="Print baseline violations and write work/ui_audit_v4.json without exiting non-zero.",
    )
    ap.add_argument(
        "--http",
        action="store_true",
        help="Serve docs/ over a local ephemeral HTTP server instead of file://.",
    )
    ap.add_argument(
        "--url",
        type=str,
        default=None,
        help="Optional explicit target URL (e.g., http://127.0.0.1:8000/index.html).",
    )
    args = ap.parse_args()
    run_ui_audit(use_http=args.http, custom_url=args.url, report_only=args.report_only)


if __name__ == "__main__":
    main()
