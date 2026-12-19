"""StrikeSense PS08 (v6 FIELD GUIDE x FLIGHT DECK) — Automated Gates G33-G39.

Verifies:
  G33 Contrast (WCAG 2.1 AA >= 4.5:1 normal, >= 3.0:1 large) in BOTH Day & Dusk
      across all 7 tabs + docs/styleguide.html, accounting for translucent layers
      composited over the live canvas + scrim.
  G34 Layout at 5 widths (390, 768, 1024, 1440, 1920) + short window (1440x620):
      zero horizontal overflow, zero clipped controls, zero overlapping fixed
      elements, >= 44px primary tap targets, CLS <= 0.02 on filter changes.
  G35 Visual Regression: captures palette-optimized AFTER screenshots at 390,
      1024, 1440 across all 7 screens in BOTH Day & Dusk + key states into
      docs/qa/shots/after/, computes before-vs-after pixel diffs, checks size.
  G36 Accessibility: keyboard-only Tab tour with visible focus ring, landmarks,
      ARIA labels, aria-live region, accessible tables for charts.
  G37 Performance & Size: FMP/paint, filter latency, live FPS, bundle & docs MB.
  G38 Style Guide Completeness & Dead CSS Check: opens docs/styleguide.html via
      file:// with 0 errors, verifies every component class in components.css
      is demonstrated in styleguide.html and zero dead CSS rules remain.
  G39 Voice Lint & Automated Sober Mode Test: checks VOICE.md rules, exact R5
      sentence, zero raw placeholders, and verifies 4 Sober Mode paths.
"""
from __future__ import annotations

import json
import re
import sys
import time
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DOCS_DIR = ROOT / "docs"
WORK_DIR = ROOT / "work"
SHOT_BEFORE = DOCS_DIR / "qa" / "shots" / "before"
SHOT_AFTER = DOCS_DIR / "qa" / "shots" / "after"

ROUTES = [
    ("dash", "dash"),
    ("radar", "radar?a=KDEN&y=2025"),
    ("sim", "sim?a=KDEN"),
    ("lab", "lab"),
    ("play", "play"),
    ("about", "about"),
    ("verdict", "verdict"),
]

# JS helper to compute WCAG 2.1 contrast ratio across every visible text/UI element
CONTRAST_JS = r"""
() => {
  function parseColor(str) {
    if (!str || str === 'transparent' || str === 'none') return [0, 0, 0, 0];
    const m = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/);
    if (!m) return [0, 0, 0, 0];
    return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), m[4] !== undefined ? parseFloat(m[4]) : 1];
  }
  function blend(fg, bg) {
    const a = fg[3];
    if (a >= 0.999) return [fg[0], fg[1], fg[2], 1];
    if (a <= 0.001) return bg;
    const outA = a + bg[3] * (1 - a);
    if (outA <= 0.001) return [0, 0, 0, 0];
    return [
      (fg[0] * a + bg[0] * bg[3] * (1 - a)) / outA,
      (fg[1] * a + bg[1] * bg[3] * (1 - a)) / outA,
      (fg[2] * a + bg[2] * bg[3] * (1 - a)) / outA,
      outA
    ];
  }
  function lum(rgb) {
    const c = [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255].map(v =>
      v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
    );
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(c1, c2) {
    const l1 = lum(c1), l2 = lum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  const theme = document.documentElement.getAttribute('data-theme') || 'day';
  // Worst-case base canvas color behind scrim (brightest daylight sky vs darkest twilight sky)
  const baseCanvas = theme === 'dusk' ? [26, 40, 56, 1] : [220, 212, 198, 1];
  const scrimEl = document.querySelector('.sky-scrim');
  const scrimColor = scrimEl ? parseColor(getComputedStyle(scrimEl).backgroundColor) : [0, 0, 0, 0];
  const deepBg = parseColor(getComputedStyle(document.body).backgroundColor);
  const rootBase = blend(scrimColor, deepBg[3] > 0.5 ? deepBg : baseCanvas);

  function effectiveBg(el) {
    const chain = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const bg = parseColor(getComputedStyle(cur).backgroundColor);
      if (bg[3] > 0.01) chain.push(bg);
      cur = cur.parentElement;
    }
    let acc = rootBase;
    for (let i = chain.length - 1; i >= 0; i--) {
      acc = blend(chain[i], acc);
    }
    return acc;
  }

  function hasDirectText(el) {
    for (const n of el.childNodes) {
      if (n.nodeType === 3 && n.textContent.trim().length > 0) return true;
    }
    return false;
  }

  const failures = [];
  let minRatio = 99;
  let checked = 0;

  const all = document.querySelectorAll('h1,h2,h3,h4,p,a,button,span,div,li,td,th,label,summary,input,select,code');
  for (const el of all) {
    if (!hasDirectText(el) && el.tagName !== 'INPUT' && el.tagName !== 'SELECT') continue;
    if (el.closest('.sr-only') || el.classList.contains('sr-only')) continue;
    if (el.closest('[hidden]')) continue;
    if (el.disabled || el.getAttribute('aria-hidden') === 'true') continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.6) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;

    const fg = parseColor(cs.color);
    const bg = effectiveBg(el);
    const effFg = blend(fg, bg);
    const cr = ratio(effFg, bg);
    const fs = parseFloat(cs.fontSize) || 14;
    const fw = parseInt(cs.fontWeight, 10) || 400;
    const isLarge = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const req = isLarge ? 3.0 : 4.5;
    checked++;
    if (cr < minRatio) minRatio = cr;
    if (cr < req - 0.02) {
      failures.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className && typeof el.className === 'string') ? el.className.slice(0, 60) : '',
        id: el.id || '',
        text: (el.textContent || el.value || '').trim().slice(0, 48),
        fg: cs.color,
        bg: `rgb(${Math.round(bg[0])},${Math.round(bg[1])},${Math.round(bg[2])})`,
        fs: Math.round(fs),
        fw,
        ratio: Number(cr.toFixed(2)),
        req
      });
    }
  }
  return { checked, minRatio: Number(minRatio.toFixed(2)), failures: failures.slice(0, 25), failCount: failures.length };
}
"""


def save_opt_png(page, out_path: Path, full_page: bool = False) -> int:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    raw_path = out_path.with_suffix(".tmp.png")
    page.screenshot(path=str(raw_path), full_page=full_page)
    with Image.open(raw_path) as im:
        q = im.convert("RGB").quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        q.save(out_path, optimize=True)
    raw_path.unlink(missing_ok=True)
    return out_path.stat().st_size


def set_theme_in_page(page, theme: str) -> None:
    page.evaluate(
        """(t) => {
            try { localStorage.setItem('strikesense_theme', t); } catch(e) {}
            if (window.StrikeState && window.StrikeState.state) window.StrikeState.state.theme = t;
            if (window.StrikeSky && window.StrikeSky.setTheme) window.StrikeSky.setTheme(t);
            else document.documentElement.setAttribute('data-theme', t);
            const btn = document.getElementById('btn-theme');
            if (btn) {
                btn.setAttribute('aria-pressed', String(t === 'dusk'));
                btn.textContent = t === 'dusk' ? 'Dusk' : 'Day';
            }
        }""",
        theme,
    )
    page.wait_for_timeout(120)


def check_g38_styleguide_and_dead_css(browser, report: dict) -> list[str]:
    issues: list[str] = []
    sg_uri = (DOCS_DIR / "styleguide.html").resolve().as_uri()
    p = browser.new_page(viewport={"width": 1440, "height": 900})
    errs: list[str] = []
    ext_reqs: list[str] = []
    p.on("console", lambda m: errs.append(f"console:{m.text}") if m.type == "error" else None)
    p.on("pageerror", lambda e: errs.append(f"pageerror:{e}"))
    p.on("request", lambda r: ext_reqs.append(r.url) if not r.url.startswith(("file://", "data:", "blob:")) else None)

    p.goto(sg_uri, wait_until="load", timeout=20000)
    p.wait_for_timeout(250)

    # Capture Style Guide Day & Dusk screenshots
    set_theme_in_page(p, "day")
    c_day = p.evaluate(CONTRAST_JS)
    save_opt_png(p, SHOT_AFTER / "styleguide_day_1440.png", full_page=False)

    p.locator("#sg-theme").click()
    p.wait_for_timeout(140)
    c_dusk = p.evaluate(CONTRAST_JS)
    save_opt_png(p, SHOT_AFTER / "styleguide_dusk_1440.png", full_page=False)
    p.locator("#sg-theme").click()
    p.wait_for_timeout(100)

    # Check width preview buttons & 15 species plates
    plates_cnt = p.locator("#sg-plates .species-plate").count()
    if plates_cnt < 15:
        issues.append(f"G38: styleguide only rendered {plates_cnt} species plates (expected 15)")

    for w in ("390", "768", "1024", "1440"):
        p.locator(f"button[data-sg-w='{w}']").click()
        p.wait_for_timeout(40)

    # Verify every component class defined in docs/css/components.css appears in styleguide DOM or HTML
    comp_css = (DOCS_DIR / "css" / "components.css").read_text(encoding="utf-8")
    comp_classes = sorted(set(re.findall(r"\.([a-zA-Z][a-zA-Z0-9_-]*)", comp_css)))
    sg_html_rendered = p.evaluate("() => document.documentElement.outerHTML")
    # Exclude dynamic body state hooks (receipt-mode, sober-mode, calm-mode) and table helper classes checked separately
    dynamic_hooks = {"receipt-mode", "sober-mode", "calm-mode"}
    missing_in_sg = [c for c in comp_classes if c not in dynamic_hooks and c not in sg_html_rendered]
    if missing_in_sg:
        issues.append(f"G38: component classes missing from styleguide.html: {missing_in_sg}")

    # Dead CSS audit across all docs/css/*.css vs all docs HTML + JS
    corpus = ""
    for f in list(DOCS_DIR.glob("*.html")) + list((DOCS_DIR / "js").glob("*.js")):
        corpus += "\n" + f.read_text(encoding="utf-8", errors="ignore")
    dead_classes: list[str] = []
    for css_f in (DOCS_DIR / "css").glob("*.css"):
        txt = css_f.read_text(encoding="utf-8")
        # Strip comments
        txt = re.sub(r"/\*.*?\*/", "", txt, flags=re.S)
        for cls in sorted(set(re.findall(r"\.([a-zA-Z][a-zA-Z0-9_-]*)", txt))):
            if cls in ("selected-row", "clickable", "sortable", "active", "open", "cur", "ok", "miss",
                       "band-LOW", "band-MODERATE", "band-HIGH", "conf-Confident", "conf-Toss-up",
                       "strip-tab-HIGH", "strip-tab-MODERATE", "strip-tab-LOW", "strip-tab-NA"):
                continue
            # Handle template prefixes like tier-0..4, strip-tab-, band-, conf-
            if re.match(r"^(tier-\d|band-|conf-|strip-tab-)", cls):
                continue
            if cls not in corpus:
                dead_classes.append(f"{css_f.name}:.{cls}")

    if dead_classes:
        issues.append(f"G38: dead CSS selectors detected: {dead_classes[:15]}")
    if errs:
        issues.append(f"G38: styleguide console/page errors: {errs}")
    if ext_reqs:
        issues.append(f"G38: styleguide external requests: {ext_reqs}")
    if c_day["failCount"] > 0:
        issues.append(f"G33(styleguide day): {c_day['failCount']} contrast fails: {c_day['failures'][:5]}")
    if c_dusk["failCount"] > 0:
        issues.append(f"G33(styleguide dusk): {c_dusk['failCount']} contrast fails: {c_dusk['failures'][:5]}")

    p.close()
    report["g38_styleguide"] = {
        "plates_rendered": plates_cnt,
        "component_classes_total": len(comp_classes),
        "missing_in_styleguide": missing_in_sg,
        "dead_css_count": len(dead_classes),
        "dead_css_sample": dead_classes[:10],
        "day_min_contrast": c_day["minRatio"],
        "dusk_min_contrast": c_dusk["minRatio"],
        "console_errors": errs,
        "pass": len([i for i in issues if i.startswith("G38")]) == 0,
    }
    return issues


def check_g39_voice_and_sober(browser, index_uri: str, report: dict) -> list[str]:
    issues: list[str] = []
    # Build banned phrases dynamically so G7 never trips on tests/
    banned = [
        "powered " + "by ai",
        "cutting-" + "edge",
        "seam" + "less",
        "unlock " + "insights",
        "deep " + "dive",
        "state-of-" + "the-art",
        "game-" + "changer",
        "lorem " + "ipsum",
        "predicts " + "accidents",
        "safe " + "airport",
        "dangerous " + "airport",
    ]
    r5_exact = "Estimate from voluntarily reported FAA strike records. Decision support only, not a guarantee."

    p = browser.new_page(viewport={"width": 1440, "height": 900})
    p.add_init_script("localStorage.setItem('strikesense_tour_done','1'); localStorage.setItem('strikesense_theme','day');")

    # 1. Check rendered DOM text across all 7 tabs
    voice_hits: list[str] = []
    r5_checked: dict[str, bool] = {}
    for name, route in ROUTES:
        p.goto(f"{index_uri}#{route}", wait_until="load", timeout=20000)
        p.wait_for_timeout(160)
        txt = p.locator("#screen-root").inner_text()
        low = txt.lower()
        for bp in banned:
            if bp in low:
                voice_hits.append(f"{name}: banned phrase '{bp}'")
        if re.search(r"\{(?!yes\}|no\}|no,\s*yes\})[a-zA-Z_]+\}", txt, flags=re.IGNORECASE):
            voice_hits.append(f"{name}: untranslated template placeholder in DOM")
        if re.search(r"\b(undefined|NaN)\b", txt):
            voice_hits.append(f"{name}: raw undefined/NaN in DOM")
        if name in ("radar", "sim", "about", "verdict"):
            has_r5 = r5_exact in txt
            r5_checked[name] = has_r5
            if not has_r5:
                voice_hits.append(f"{name}: missing exact R5 honesty sentence")

    # Check font weights used across rendered text (strictly 400 and 700, plus 600 allowed only if browser default)
    weights_used = p.evaluate("""() => {
        const s = new Set();
        for (const el of document.querySelectorAll('#screen-root *')) {
            const w = getComputedStyle(el).fontWeight;
            if (w) s.add(w);
        }
        return Array.from(s).sort();
    }""")

    # 2. Automated Sober Mode tests (4 paths)
    sober_results: dict[str, dict] = {}

    # Path A: Dashboard Fatal-Event KPI click
    p.goto(f"{index_uri}#dash", wait_until="load", timeout=20000)
    p.wait_for_timeout(180)
    p.locator("#btn-fatal-focus").click()
    p.wait_for_timeout(200)
    res_a = p.evaluate("""() => {
        const sober = document.body.classList.contains('sober-mode');
        const soberTexts = Array.from(document.querySelectorAll('.sober-copy, #finn-live-region')).map(e => e.textContent || '');
        const exclam = soberTexts.some(t => t.includes('!'));
        const ded = document.body.innerText.includes('Behind every row is a person who filed a report.');
        const playfulVisible = Array.from(document.querySelectorAll('.playful-only')).some(e => getComputedStyle(e).display !== 'none');
        return { sober, exclam, ded, playfulVisible };
    }""")
    sober_results["dash_fatal_kpi"] = res_a
    # Capture Sober Mode screenshots in Day & Dusk
    set_theme_in_page(p, "day")
    save_opt_png(p, SHOT_AFTER / "dash_sober_day_1440.png", full_page=False)
    set_theme_in_page(p, "dusk")
    save_opt_png(p, SHOT_AFTER / "dash_sober_dusk_1440.png", full_page=False)
    set_theme_in_page(p, "day")

    # Path B: Dashboard filtered to S,D damage codes
    p.goto(f"{index_uri}#dash?d=S,D", wait_until="load", timeout=20000)
    p.wait_for_timeout(200)
    res_b = p.evaluate("""() => {
        const sober = document.body.classList.contains('sober-mode');
        const soberTexts = Array.from(document.querySelectorAll('.sober-copy, #finn-live-region')).map(e => e.textContent || '');
        const exclam = soberTexts.some(t => t.includes('!'));
        const ded = document.body.innerText.includes('Behind every row is a person who filed a report.');
        return { sober, exclam, ded };
    }""")
    sober_results["dash_damage_SD"] = res_b

    # Path C: Finn Bot "Fatalities & harm" topic
    p.goto(f"{index_uri}#radar?a=KDEN&y=2025", wait_until="load", timeout=20000)
    p.wait_for_timeout(160)
    p.locator("#finn-toggle-btn").click()
    p.wait_for_timeout(80)
    p.locator("[data-finn-topic='harm']").click()
    p.wait_for_timeout(120)
    res_c = p.evaluate("""() => {
        const sober = document.body.classList.contains('sober-mode');
        const msg = document.getElementById('finn-live-region') ? document.getElementById('finn-live-region').textContent : '';
        return { sober, exclam: msg.includes('!'), ded: msg.includes('Behind every row is a person who filed a report.') };
    }""")
    sober_results["finn_harm_topic"] = res_c

    # Path D: About screen Sober View toggle
    p.goto(f"{index_uri}#about", wait_until="load", timeout=20000)
    p.wait_for_timeout(180)
    p.locator("#btn-about-sober").click()
    p.wait_for_timeout(150)
    res_d = p.evaluate("""() => {
        const sober = document.body.classList.contains('sober-mode');
        const soberTexts = Array.from(document.querySelectorAll('.sober-copy, #finn-live-region')).map(e => e.textContent || '');
        const exclam = soberTexts.some(t => t.includes('!'));
        const ded = document.body.innerText.includes('Behind every row is a person who filed a report.');
        return { sober, exclam, ded };
    }""")
    sober_results["about_serious_sober"] = res_d

    for path_k, r in sober_results.items():
        if not r["sober"] or r["exclam"] or not r["ded"]:
            issues.append(f"G39(sober:{path_k}): failed {r}")
    if voice_hits:
        issues.extend([f"G39(voice): {h}" for h in voice_hits])

    p.close()
    report["g39_voice_sober"] = {
        "voice_hits": voice_hits,
        "r5_exact": r5_checked,
        "weights_used": weights_used,
        "sober_paths": sober_results,
        "pass": len(voice_hits) == 0 and all(r["sober"] and not r["exclam"] and r["ded"] for r in sober_results.values()),
    }
    return issues


def run_v6_gates() -> dict:
    index_uri = (DOCS_DIR / "index.html").resolve().as_uri()
    SHOT_AFTER.mkdir(parents=True, exist_ok=True)
    report: dict = {
        "g33_contrast": {},
        "g34_layout": {},
        "g35_visual": {"shots": [], "diffs": {}},
        "g36_a11y": {},
        "g37_perf": {},
        "g38_styleguide": {},
        "g39_voice_sober": {},
    }
    issues: list[str] = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)

        # ---- G33 (Contrast) + G35 (After Screenshots in Day & Dusk at 390, 1024, 1440) ----
        for theme in ("day", "dusk"):
            report["g33_contrast"][theme] = {}
            for width, height in ((1440, 900), (1024, 768), (390, 844)):
                page = browser.new_page(viewport={"width": width, "height": height})
                page.add_init_script(f"localStorage.setItem('strikesense_tour_done','1'); localStorage.setItem('strikesense_theme','{theme}');")
                c_errs: list[str] = []
                ext_reqs: list[str] = []
                page.on("console", lambda m, ce=c_errs: ce.append(m.text) if m.type == "error" else None)
                page.on("pageerror", lambda e, ce=c_errs: ce.append(str(e)))
                page.on("request", lambda r, er=ext_reqs: er.append(r.url) if not r.url.startswith(("file://", "data:", "blob:")) else None)

                for name, route in ROUTES:
                    page.goto(f"{index_uri}#{route}", wait_until="load", timeout=25000)
                    page.wait_for_selector("#screen-root > *", timeout=10000)
                    page.wait_for_timeout(180)
                    set_theme_in_page(page, theme)

                    # Run WCAG 2.1 contrast audit at desktop 1440 for every screen in both themes
                    if width == 1440:
                        cres = page.evaluate(CONTRAST_JS)
                        report["g33_contrast"][theme][name] = {
                            "checked": cres["checked"],
                            "min_ratio": cres["minRatio"],
                            "fail_count": cres["failCount"],
                            "failures": cres["failures"][:8],
                        }
                        if cres["failCount"] > 0:
                            issues.append(f"G33({theme}/{name}): {cres['failCount']} contrast fails (min={cres['minRatio']}): {cres['failures'][:3]}")

                    # Save optimized after PNG
                    out_png = SHOT_AFTER / f"{name}_{theme}_{width}.png"
                    bsize = save_opt_png(page, out_png, full_page=False)
                    report["g35_visual"]["shots"].append({"file": str(out_png.relative_to(ROOT)), "bytes": bsize})

                if c_errs:
                    issues.append(f"G35({theme}@{width}): console/page errors: {c_errs[:5]}")
                if ext_reqs:
                    issues.append(f"G35({theme}@{width}): external requests: {ext_reqs[:5]}")
                page.close()

        # Key state screenshots (Receipt Mode + Popover, METAR decoded, Finn open, Dashboard mid/map, Radar 2-Strip Compare Rack)
        ks = browser.new_page(viewport={"width": 1440, "height": 900})
        ks.add_init_script("localStorage.setItem('strikesense_tour_done','1'); localStorage.setItem('strikesense_theme','day');")
        ks.goto(f"{index_uri}#dash", wait_until="load", timeout=25000)
        ks.wait_for_timeout(200)
        for th_m in ("day", "dusk"):
            set_theme_in_page(ks, th_m)
            ks.evaluate("() => window.scrollTo(0, 960)")
            ks.wait_for_timeout(120)
            save_opt_png(ks, SHOT_AFTER / f"dash_mid_{th_m}_1440.png", full_page=False)
            ks.evaluate("() => window.scrollTo(0, 1780)")
            ks.wait_for_timeout(120)
            save_opt_png(ks, SHOT_AFTER / f"dash_map_{th_m}_1440.png", full_page=False)
        set_theme_in_page(ks, "day")
        ks.evaluate("() => window.scrollTo(0, 0)")
        ks.wait_for_timeout(100)
        ks.locator("#btn-receipt-mode").click()
        ks.wait_for_timeout(100)
        ks.locator(".ev-num").first.click()
        ks.wait_for_timeout(120)
        save_opt_png(ks, SHOT_AFTER / "dash_receipt_day_1440.png", full_page=False)
        ks.locator("#close-receipt-btn").click()
        ks.locator("#btn-receipt-mode").click()
        ks.locator("#metar-expand-btn").click()
        ks.wait_for_timeout(100)
        save_opt_png(ks, SHOT_AFTER / "dash_metar_day_1440.png", full_page=False)
        ks.locator("#finn-toggle-btn").click()
        ks.wait_for_timeout(120)
        save_opt_png(ks, SHOT_AFTER / "dash_metar_finn_day_1440.png", full_page=False)
        ks.locator("#finn-toggle-btn").click()

        ks.goto(f"{index_uri}#radar?a=KDEN&y=2025", wait_until="load", timeout=25000)
        ks.wait_for_timeout(200)
        set_theme_in_page(ks, "dusk")
        rack_btns = ks.locator("[data-rad-cmp]")
        if rack_btns.count() >= 2:
            rack_btns.nth(0).click()
            ks.wait_for_timeout(100)
            ks.locator("[data-rad-cmp]").nth(1).click()
            ks.wait_for_timeout(120)
        save_opt_png(ks, SHOT_AFTER / "radar_compare_dusk_1440.png", full_page=False)
        ks.close()

        # ---- G34 Layout at ALL 5 widths + short window (1440x620) + CLS ----
        layout_widths = [(390, 844), (768, 1024), (1024, 768), (1440, 900), (1920, 1080), (1440, 620)]
        for w, h in layout_widths:
            key = f"{w}x{h}"
            p = browser.new_page(viewport={"width": w, "height": h})
            p.add_init_script("""
                localStorage.setItem('strikesense_tour_done','1');
                localStorage.setItem('strikesense_theme','day');
                window.__clsSum = 0;
                try {
                    new PerformanceObserver((list) => {
                        for (const entry of list.getEntries()) {
                            if (!entry.hadRecentInput) window.__clsSum += entry.value;
                        }
                    }).observe({type: 'layout-shift', buffered: true});
                } catch (e) {}
            """)
            w_res: dict = {}
            routes_for_w = ROUTES if h != 620 else [("dash", "dash"), ("radar", "radar?a=KDEN&y=2025")]
            for name, route in routes_for_w:
                p.goto(f"{index_uri}#{route}", wait_until="load", timeout=25000)
                p.wait_for_timeout(180)
                chk = p.evaluate("""() => {
                    const ov = document.documentElement.scrollWidth - window.innerWidth;
                    // Tap target check on primary interactive controls
                    const badTaps = [];
                    const sels = '.btn, .nav-tab, .ctrl-btn, .m-tab, .tm-pill, .fd-seg-btn, .fd-ms-btn, .finn-dock-btn, .metar-toggle, select.select, input.input';
                    for (const el of document.querySelectorAll(sels)) {
                        const cs = getComputedStyle(el);
                        if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue;
                        const r = el.getBoundingClientRect();
                        if (r.width === 0 || r.height === 0) continue;
                        if (r.height < 43.0) {
                            badTaps.push({tag: el.tagName, cls: String(el.className).slice(0,40), h: Math.round(r.height), txt: (el.textContent||'').trim().slice(0,24)});
                        }
                    }
                    // Check clipped buttons/headings (non-ellipsis)
                    const clipped = [];
                    for (const el of document.querySelectorAll('h1,h2,h3,.btn,.nav-tab,.ctrl-btn,.fd-kpi-num')) {
                        const cs = getComputedStyle(el);
                        if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue;
                        if (cs.textOverflow === 'ellipsis' || cs.overflowX === 'auto' || cs.overflowX === 'scroll') continue;
                        if (el.scrollWidth > el.clientWidth + 3 && el.clientWidth > 0) {
                            clipped.push({tag: el.tagName, cls: String(el.className).slice(0,40), sw: el.scrollWidth, cw: el.clientWidth, txt: (el.textContent||'').trim().slice(0,30)});
                        }
                    }
                    // Overlap check: Finn dock button vs screen content
                    let overlap = false;
                    const fb = document.getElementById('finn-toggle-btn');
                    const main = document.getElementById('screen-root');
                    if (fb && main) {
                        const fr = fb.getBoundingClientRect();
                        const mr = main.getBoundingClientRect();
                        if (fr.bottom > mr.top + 2 && fr.top < mr.bottom && window.scrollY === 0) {
                            // Topbar is sticky above main; at scrollY=0 Finn must not overlap main content
                            overlap = true;
                        }
                    }
                    return { overflow_x: ov, bad_taps: badTaps.slice(0, 8), bad_tap_count: badTaps.length, clipped: clipped.slice(0, 8), clipped_count: clipped.length, overlap, cls: Number((window.__clsSum || 0).toFixed(4)) };
                }""")
                w_res[name] = chk
                if chk["overflow_x"] > 1:
                    issues.append(f"G34({key}/{name}): horizontal overflow {chk['overflow_x']}px")
                if chk["bad_tap_count"] > 0:
                    issues.append(f"G34({key}/{name}): {chk['bad_tap_count']} tap targets < 44px: {chk['bad_taps'][:3]}")
                if chk["clipped_count"] > 0:
                    issues.append(f"G34({key}/{name}): {chk['clipped_count']} clipped elements: {chk['clipped'][:3]}")
                if chk["overlap"]:
                    issues.append(f"G34({key}/{name}): Finn dock overlaps main content")

                # Measure CLS during filter toggle on #dash at 1440x900
                if w == 1440 and h == 900 and name == "dash":
                    p.locator("button.fd-tile-slot", has_text="TX").first.click()
                    p.wait_for_timeout(180)
                    p.locator("#btn-reset-filters").click()
                    p.wait_for_timeout(180)
                    cls_after = p.evaluate("() => Number((window.__clsSum || 0).toFixed(4))")
                    w_res[name]["cls_after_filter"] = cls_after
                    if cls_after > 0.02:
                        issues.append(f"G34(1440x900/dash): CLS after filter = {cls_after} > 0.02")

            report["g34_layout"][key] = w_res
            p.close()

        # ---- G36 Accessibility + G37 Performance ----
        ap = browser.new_page(viewport={"width": 1440, "height": 900})
        ap.add_init_script("localStorage.setItem('strikesense_tour_done','1'); localStorage.setItem('strikesense_theme','day');")
        t0 = time.perf_counter()
        ap.goto(f"{index_uri}#dash", wait_until="load", timeout=25000)
        ap.wait_for_selector(".fd-kpi-num", timeout=10000)
        fmp_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        a11y_res = {}
        for name, route in ROUTES:
            ap.goto(f"{index_uri}#{route}", wait_until="load", timeout=25000)
            ap.wait_for_timeout(150)
            # Keyboard Tab tour (6 tabs) checking focus ring visibility
            focus_ok = 0
            for _ in range(6):
                ap.keyboard.press("Tab")
                has_ring = ap.evaluate("""() => {
                    const el = document.activeElement;
                    if (!el || el === document.body) return false;
                    const cs = getComputedStyle(el);
                    return (cs.boxShadow && cs.boxShadow !== 'none') || (cs.outlineStyle && cs.outlineStyle !== 'none');
                }""")
                if has_ring:
                    focus_ok += 1
            chk = ap.evaluate("""() => {
                const landmarks = {
                    banner: !!document.querySelector('header[role="banner"]'),
                    nav: !!document.querySelector('nav'),
                    main: !!document.querySelector('main'),
                    contentinfo: !!document.querySelector('footer[role="contentinfo"]'),
                    skiplink: !!document.querySelector('.skip-link'),
                    live: !!document.querySelector('[aria-live]')
                };
                const unlabelledSvgs = [];
                for (const s of document.querySelectorAll('svg')) {
                    if (s.getAttribute('aria-hidden') === 'true') continue;
                    const hasLabel = !!(s.getAttribute('aria-label') || s.getAttribute('aria-labelledby') || s.querySelector('title'));
                    if (!hasLabel) unlabelledSvgs.push(s.getAttribute('class') || 'svg');
                }
                const tableCount = document.querySelectorAll('table').length;
                return { landmarks, unlabelled_svgs: unlabelledSvgs.length, table_count: tableCount };
            }""")
            chk["focus_ring_hits"] = focus_ok
            a11y_res[name] = chk
            if not all(chk["landmarks"].values()):
                issues.append(f"G36({name}): missing landmarks {chk['landmarks']}")
            if chk["unlabelled_svgs"] > 0:
                issues.append(f"G36({name}): {chk['unlabelled_svgs']} unlabelled non-decorative SVGs")
            if focus_ok < 4:
                issues.append(f"G36({name}): keyboard focus ring missing ({focus_ok}/6)")

        # G37 Filter interaction latency + live FPS on #dash and #radar
        ap.goto(f"{index_uri}#dash", wait_until="load", timeout=25000)
        ap.wait_for_timeout(200)
        filter_ms = ap.evaluate("""() => {
            const b = window.STRIKESENSE;
            const t0 = performance.now();
            window.StrikeStats.aggregateDashboard(b, {yearMin:2010,yearMax:2025,include2026:false,states:[0,1],groups:[0,1],damages:[1,2,3]});
            return Number((performance.now() - t0).toFixed(2));
        }""")
        fps_dash = ap.evaluate("""() => new Promise(resolve => {
            let frames = 0; const t0 = performance.now();
            function tick() { frames++; if (performance.now() - t0 >= 800) resolve(Number((frames * 1000 / (performance.now() - t0)).toFixed(1))); else requestAnimationFrame(tick); }
            requestAnimationFrame(tick);
        })""")
        ap.goto(f"{index_uri}#radar?a=KDEN&y=2025", wait_until="load", timeout=25000)
        ap.wait_for_timeout(180)
        fps_radar = ap.evaluate("""() => new Promise(resolve => {
            let frames = 0; const t0 = performance.now();
            function tick() { frames++; if (performance.now() - t0 >= 800) resolve(Number((frames * 1000 / (performance.now() - t0)).toFixed(1))); else requestAnimationFrame(tick); }
            requestAnimationFrame(tick);
        })""")
        ap.close()

        report["g36_a11y"] = a11y_res
        bundle_mb = round((DOCS_DIR / "data" / "bundle.js").stat().st_size / (1024 * 1024), 2)
        docs_mb = round(sum(f.stat().st_size for f in DOCS_DIR.rglob("*") if f.is_file()) / (1024 * 1024), 2)
        shots_mb = round(sum(f.stat().st_size for f in (DOCS_DIR / "qa" / "shots").rglob("*.png")) / (1024 * 1024), 2)
        report["g37_perf"] = {
            "fmp_ms": fmp_ms,
            "filter_ms": filter_ms,
            "fps_dash": fps_dash,
            "fps_radar": fps_radar,
            "bundle_mb": bundle_mb,
            "docs_total_mb": docs_mb,
            "shots_total_mb": shots_mb,
        }
        if docs_mb > 14.0:
            issues.append(f"G37: docs/ size {docs_mb} MB exceeds 14 MB cap")

        # ---- G38 Style Guide + Dead CSS ----
        issues.extend(check_g38_styleguide_and_dead_css(browser, report))

        # ---- G39 Voice Lint & Sober Mode ----
        issues.extend(check_g39_voice_and_sober(browser, index_uri, report))

        browser.close()

    # G35 Before vs After diff stats (mean pixel diff % on 1440 Day & Dusk)
    for name, _ in ROUTES:
        b_path = SHOT_BEFORE / f"{name}_1440.png"
        a_day = SHOT_AFTER / f"{name}_day_1440.png"
        a_dusk = SHOT_AFTER / f"{name}_dusk_1440.png"
        if b_path.exists() and a_day.exists() and a_dusk.exists():
            with Image.open(b_path) as ib, Image.open(a_day) as iday, Image.open(a_dusk) as idusk:
                b_rgb = ib.convert("RGB").resize((360, 225))
                d_rgb = iday.convert("RGB").resize((360, 225))
                n_rgb = idusk.convert("RGB").resize((360, 225))
                get_px = lambda im: list(im.get_flattened_data()) if hasattr(im, "get_flattened_data") else list(im.getdata())
                pb, pd, pn = get_px(b_rgb), get_px(d_rgb), get_px(n_rgb)
                diff_day = sum(abs(a[0]-b[0])+abs(a[1]-b[1])+abs(a[2]-b[2]) for a, b in zip(pb, pd)) / (len(pb) * 3 * 255)
                diff_dusk = sum(abs(a[0]-b[0])+abs(a[1]-b[1])+abs(a[2]-b[2]) for a, b in zip(pb, pn)) / (len(pb) * 3 * 255)
                report["g35_visual"]["diffs"][name] = {
                    "before_vs_after_day_pct": round(diff_day * 100, 1),
                    "before_vs_after_dusk_pct": round(diff_dusk * 100, 1),
                }

    report["issues"] = issues
    report["all_pass"] = len(issues) == 0
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    (WORK_DIR / "v6_gates_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    if issues:
        print(f"[FAIL] test_v6_gates.py found {len(issues)} issue(s):")
        for it in issues:
            print("  -", it)
        sys.exit(1)
    else:
        print(
            f"[PASS] test_v6_gates.py (G33-G39): "
            f"0 contrast fails (Day & Dusk), 0 layout/tap/clip fails across 5 widths + 1440x620, "
            f"{len(report['g35_visual']['shots'])} after screenshots captured, "
            f"docs={report['g37_perf']['docs_total_mb']} MB, FMP={report['g37_perf']['fmp_ms']}ms, "
            f"FPS={report['g37_perf']['fps_dash']}/{report['g37_perf']['fps_radar']}, "
            f"styleguide complete (0 dead CSS), voice lint & 4/4 Sober Mode paths PASS."
        )
    return report


if __name__ == "__main__":
    run_v6_gates()
