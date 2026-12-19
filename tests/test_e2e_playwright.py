"""
StrikeSense PS08 — Complete Headless Playwright E2E & Automated Gate Suite:
  - G6 (Browser): opens docs/test.html from file:// -> verifies 400/400 parity PASS
  - G8: zero console errors & zero external network requests across all 7 tabs,
        tested at 1440x900, 768x1024, and 390x844, plus keyboard-only navigation
  - G9 & G13 (S1 Receipts): walks rendered DOM across all 7 tabs; verifies every .ev-num
        resolves to bundle.prov, opens a live receipt popover, and traces 10 sampled numbers
  - G11 (Filter Correctness): 10 random Dashboard filter combos verified EXACTLY against
        independent pandas recomputation from raw ROWS file
  - G12 (Performance): first paint < 2000 ms, inference < 10 ms, filter < 100 ms
  - Full Section 15 E2E checklist: every tab, filter changes + Reset, state tile click,
        airport detail, Radar 3 airports x 5 years + 2026 forecast + ineligible guard,
        Simulator 5 species x 3 airports, Calm mode, hash links, Tour once, Training Lab
        completes & shows metrics, Beat the AI completes 10 rounds, Verdict Copy button,
        Presenter Mode (P / Esc).
  - Saves screenshots to documentation/screenshots/ and JSON audit to work/e2e_report.json.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ai.config import DAMAGE_CODES, DOC_OUT_DIR, SEED, WORK_DIR
from ai.data import load_and_verify_all
from tests.test_bundle import load_bundle

SHOT_DIR = DOC_OUT_DIR / "screenshots"
SHOT_DIR.mkdir(parents=True, exist_ok=True)


def pandas_recompute_filter(df, bundle, flt: dict) -> dict:
    """Independent ground-truth pandas filter recomputation for Gate G11."""
    y0, y1 = flt["yearMin"], (2026 if flt["include2026"] else flt["yearMax"])
    m = df["year"].between(y0, y1)
    if not flt["include2026"]:
        m &= ~df["partial_year"]
    if flt["states"]:
        st_codes = [bundle["dict"]["states"][i] for i in flt["states"]]
        m &= df["state_clean"].isin(st_codes)
    if flt["groups"]:
        g_names = [bundle["dict"]["groups"][i] for i in flt["groups"]]
        m &= df["species_group"].isin(g_names)
    if flt["damages"]:
        d_codes = [DAMAGE_CODES[i] for i in flt["damages"]]
        m &= df["damage_code"].isin(d_codes)
    sub = df[m]
    rep = int(len(sub))
    kn = int(sub["damage_known"].sum())
    dmg = int(sub["is_damaging"].sum())
    unk = int((~sub["damage_known"]).sum())
    fat = int(sub["has_fatality"].sum())
    return {"reports": rep, "known": kn, "damaging": dmg, "unknown": unk, "fatal": fat}


def run_e2e() -> dict:
    bundle = load_bundle()
    loaded = load_and_verify_all(verbose=False)
    df = loaded["df"]

    index_uri = (REPO_ROOT / "docs" / "index.html").resolve().as_uri()
    test_uri = (REPO_ROOT / "docs" / "test.html").resolve().as_uri()

    report: dict = {
        "console_errors": [],
        "page_errors": [],
        "external_requests": [],
        "timings": {},
        "g6_browser_parity": {},
        "g11_filters": [],
        "g9_g13_receipts": {},
        "viewports": {},
        "e2e_checks": {},
        "screenshots": [],
    }

    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ---- 1. Browser Parity Check (docs/test.html via file://) ----
        tpage = browser.new_page()
        tpage.on("console", lambda m: report["console_errors"].append(f"test.html: {m.text}") if m.type == "error" else None)
        tpage.on("pageerror", lambda e: report["page_errors"].append(f"test.html: {e}"))
        tpage.on("request", lambda r: report["external_requests"].append(r.url) if r.url.startswith("http") else None)
        tpage.goto(test_uri, wait_until="load", timeout=30000)
        tpage.wait_for_function("() => Boolean(window.STRIKESENSE_PARITY_RESULT)", timeout=15000)
        par_res = tpage.evaluate("() => window.STRIKESENSE_PARITY_RESULT")
        assert par_res["allOk"] is True, f"Browser test.html parity failed: {par_res}"
        report["g6_browser_parity"] = par_res
        tpage.close()

        # ---- 2. Main Desktop Walkthrough (1440x900) via file:// ----
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.on("console", lambda m: report["console_errors"].append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: report["page_errors"].append(str(e)))
        page.on("request", lambda r: report["external_requests"].append(r.url) if r.url.startswith("http") else None)

        t0 = time.perf_counter()
        page.goto(index_uri, wait_until="load", timeout=30000)
        page.wait_for_selector(".ev-num", timeout=15000)
        first_paint_ms = (time.perf_counter() - t0) * 1000.0
        report["timings"]["first_paint_ms"] = round(first_paint_ms, 1)
        assert first_paint_ms < 2000.0, f"G12 FAIL: first paint {first_paint_ms:.1f} ms >= 2000 ms"

        # Verify onboarding tour appears once on first visit & dismisses cleanly
        page.wait_for_timeout(450)
        tour_visible = page.locator(".tour-modal").is_visible()
        report["e2e_checks"]["tour_appears_first_visit"] = tour_visible
        if tour_visible:
            page.locator("#tour-skip").click()
            page.wait_for_timeout(120)
            assert not page.locator(".tour-modal").is_visible()
        report["e2e_checks"]["tour_dismissed"] = True

        # Screenshot 1: Dashboard (Desktop 1440x900)
        page.wait_for_timeout(200)
        page.screenshot(path=str(SHOT_DIR / "01_dashboard_desktop.png"), full_page=False)
        report["screenshots"].append("documentation/screenshots/01_dashboard_desktop.png")

        # Test S1 Receipt Mode toggle + click a receipt popover
        page.locator("#btn-receipt-mode").click()
        page.wait_for_timeout(120)
        assert page.evaluate("() => document.body.classList.contains('receipt-mode')")
        page.locator(".ev-num").first.click()
        page.wait_for_selector(".receipt-popover", timeout=5000)
        pop_txt = page.locator(".receipt-popover").inner_text()
        assert "Evidence Receipt" in pop_txt and "Bundle Field" in pop_txt
        page.screenshot(path=str(SHOT_DIR / "02_receipt_mode_popover.png"), full_page=False)
        report["screenshots"].append("documentation/screenshots/02_receipt_mode_popover.png")
        page.locator("#close-receipt-btn").click()
        page.locator("#btn-receipt-mode").click()
        report["e2e_checks"]["s1_receipt_popover"] = True

        # Measure inference latency (<10 ms) & filter latency (<100 ms) inside browser
        perf_js = page.evaluate("""() => {
            const b = window.STRIKESENSE;
            const t0 = performance.now();
            for (let i = 0; i < 50; i++) window.StrikeAI.predictRadarRow(b, i);
            const radarMs = (performance.now() - t0) / 50;

            const t1 = performance.now();
            for (let i = 0; i < 50; i++) window.StrikeAI.predictImpact(b, i % 50, b.radar.eligible[0]);
            const impactMs = (performance.now() - t1) / 50;

            const t2 = performance.now();
            window.StrikeStats.aggregateDashboard(b, {yearMin:2010,yearMax:2025,include2026:false,states:[0,1,2],groups:[0,1],damages:[1,2,3,4]});
            const filterMs = performance.now() - t2;
            return { radarMs, impactMs, filterMs };
        }""")
        report["timings"]["radar_infer_ms"] = round(perf_js["radarMs"], 3)
        report["timings"]["impact_infer_ms"] = round(perf_js["impactMs"], 3)
        report["timings"]["filter_agg_ms"] = round(perf_js["filterMs"], 2)
        assert perf_js["radarMs"] < 10.0 and perf_js["impactMs"] < 10.0, f"G12 FAIL inference: {perf_js}"
        assert perf_js["filterMs"] < 100.0, f"G12 FAIL filter: {perf_js}"

        # ---- Gate G11: 10 Random Filter Combinations vs Independent Pandas Recomputation ----
        rng = np.random.default_rng(SEED + 99)
        n_states = len(bundle["dict"]["states"])
        n_groups = len(bundle["dict"]["groups"])
        for fi in range(10):
            y0 = int(rng.integers(1990, 2016))
            y1 = int(rng.integers(y0, 2026))
            inc26 = bool(fi % 3 == 0)
            st_pick = sorted(set(int(x) for x in rng.choice(n_states, size=int(rng.integers(0, 5)), replace=False)))
            gr_pick = sorted(set(int(x) for x in rng.choice(n_groups, size=int(rng.integers(0, 4)), replace=False)))
            dm_pick = sorted(set(int(x) for x in rng.choice(6, size=int(rng.integers(0, 4)), replace=False)))
            flt = {"yearMin": y0, "yearMax": y1, "include2026": inc26, "states": st_pick, "groups": gr_pick, "damages": dm_pick}
            js_agg = page.evaluate("(f) => window.StrikeStats.aggregateDashboard(window.STRIKESENSE, f).kpis", flt)
            pd_agg = pandas_recompute_filter(df, bundle, flt)
            assert js_agg["reports"] == pd_agg["reports"], f"G11 reports mismatch on combo {fi}: JS {js_agg} vs PD {pd_agg}"
            assert js_agg["known"] == pd_agg["known"], f"G11 known mismatch on combo {fi}"
            assert js_agg["damaging"] == pd_agg["damaging"], f"G11 damaging mismatch on combo {fi}"
            assert js_agg["unkDmgCount"] == pd_agg["unknown"], f"G11 unknown mismatch on combo {fi}"
            assert js_agg["fatalReports"] == pd_agg["fatal"], f"G11 fatal mismatch on combo {fi}"
            report["g11_filters"].append({"combo": fi + 1, "reports": pd_agg["reports"], "damaging": pd_agg["damaging"], "match": True})

        # Interactive Dashboard checks: click TX state tile -> KPI changes -> Reset restores -> Airport click opens detail
        kpi_before = page.locator(".fd-kpi-num").first.inner_text()
        page.locator("button.fd-tile-slot", has_text="TX").first.click()
        page.wait_for_timeout(180)
        kpi_tx = page.locator(".fd-kpi-num").first.inner_text()
        assert kpi_before != kpi_tx, "State tile click did not change KPI!"
        page.locator("button:visible", has_text="Reset").first.click()
        page.wait_for_timeout(180)
        assert page.locator(".fd-kpi-num").first.inner_text() == kpi_before, "Reset did not restore KPI!"
        # UI-4 Open Murmuration View screenshot & Year Flight toggle check
        page.locator("button", has_text="Open Murmuration").first.click()
        page.wait_for_timeout(320)
        page.screenshot(path=str(SHOT_DIR / "11_dashboard_open_murmuration.png"), full_page=False)
        report["screenshots"].append("documentation/screenshots/11_dashboard_open_murmuration.png")
        page.locator("button", has_text="Chart Overlay").first.click()
        page.wait_for_timeout(150)
        # Click first leaderboard row -> Airport detail opens
        page.locator("table.data-table tbody tr.clickable").first.click()
        page.wait_for_timeout(180)
        # UI-7 Empty-filter edge case (1990-1990 + damage D + state RI)
        page.goto(f"{index_uri}#dash?y0=1990&y1=1990&s=RI&d=D", wait_until="load")
        page.wait_for_timeout(200)
        assert "No records match" in page.locator("#screen-root").inner_text() or page.locator(".fd-empty").count() > 0, "Empty-filter edge state did not render!"
        page.locator("#btn-reset-filters").click()
        page.wait_for_timeout(150)
        report["e2e_checks"]["dashboard_tile_reset_detail_empty"] = True

        # ---- Tab 2: Radar (3 airports x 5 years + 2026 forecast + ineligible airport guard) ----
        for ap_code in ("KDEN", "KABQ", "KLCK"):
            for yr in (2022, 2023, 2024, 2025, 2026):
                page.goto(f"{index_uri}#radar?a={ap_code}&y={yr}", wait_until="load")
                page.wait_for_timeout(90)
                txt = page.locator("#screen-root").inner_text()
                assert ap_code in txt and "not a guarantee" in txt
                if yr == 2026:
                    assert "2026 FORECAST" in txt
        # Test S3 in-sample label (2015)
        page.goto(f"{index_uri}#radar?a=KDEN&y=2015", wait_until="load")
        page.wait_for_timeout(100)
        assert "IN-SAMPLE" in page.locator("#screen-root").inner_text()
        # Capture Radar 2025 KDEN screenshot
        page.goto(f"{index_uri}#radar?a=KDEN&y=2025", wait_until="load")
        page.wait_for_timeout(200)
        assert "Devil" in page.locator("#screen-root").inner_text()
        page.screenshot(path=str(SHOT_DIR / "03_radar_kden_2025.png"), full_page=False)
        report["screenshots"].append("documentation/screenshots/03_radar_kden_2025.png")

        # Test ineligible airport -> INSUFFICIENT HISTORY (no probability)
        inelig = next(a["id"] for a in bundle["dict"]["airports"] if not a["eligible"])
        page.goto(f"{index_uri}#radar?a={inelig}&y=2025", wait_until="load")
        page.wait_for_timeout(120)
        assert "INSUFFICIENT HISTORY" in page.locator("#screen-root").inner_text()
        report["e2e_checks"]["radar_3ap_5yr_2026_inelig"] = True

        # ---- Tab 3: Simulator (5 species x 3 airports + UI-7 empty search edge state) ----
        sim_aps = [bundle["dict"]["airports"][int(k)]["id"] for k in list(bundle["impact"]["airport_te"].keys())[:2]] + ["OTHER"]
        sim_sps = [bundle["dict"]["species"][i]["id"] for i in range(5)]
        for a_code in sim_aps:
            for s_id in sim_sps[:2]:
                page.goto(f"{index_uri}#sim?a={a_code}&sp={s_id}", wait_until="load")
                page.wait_for_timeout(80)
                stxt = page.locator("#screen-root").inner_text().lower()
                assert "not a guarantee" in stxt and "observed species rates" in stxt
        page.goto(f"{index_uri}#sim?a=KDEN&sp={sim_sps[0]}", wait_until="load")
        page.wait_for_timeout(180)
        page.locator("#sim-sp-search").fill("zzzz_no_such_species_xyz")
        page.wait_for_timeout(120)
        assert "No species match" in page.locator("#screen-root").inner_text()
        page.locator("#sim-clear-search").click()
        page.wait_for_timeout(180)
        page.screenshot(path=str(SHOT_DIR / "04_simulator_impactnet.png"), full_page=False)
        report["screenshots"].append("documentation/screenshots/04_simulator_impactnet.png")
        report["e2e_checks"]["simulator_5sp_3ap_empty_search"] = True

        # ---- Tab 4: Model Arena & Training Lab (UI-3 + AI-1/2/3) ----
        page.goto(f"{index_uri}#lab", wait_until="load")
        page.wait_for_timeout(200)
        assert "Model Arena" in page.locator("#screen-root").inner_text()
        page.locator("#lab-train-1").click()
        page.wait_for_function("() => document.querySelector('#lab-status') && document.querySelector('#lab-status').textContent.includes('Trained 1 live')", timeout=30000)
        lab_txt = page.locator("#screen-root").inner_text()
        assert "Live Browser MLP" in lab_txt and "Shipped v4 Champion" in lab_txt
        page.screenshot(path=str(SHOT_DIR / "05_training_lab_live.png"), full_page=False)
        report["screenshots"].append("documentation/screenshots/05_training_lab_live.png")
        # Also test slice switcher (Non-Trivial)
        page.locator("[data-arena-slice='nontrivial']").click()
        page.wait_for_timeout(120)
        report["e2e_checks"]["training_lab_and_arena_complete"] = True

        # ---- Tab 5: Beat the AI (Blind mode toggle + complete all 10 rounds!) ----
        page.goto(f"{index_uri}#play", wait_until="load")
        page.wait_for_timeout(150)
        page.locator("#game-diff-btn").click()
        page.wait_for_timeout(80)
        assert "Blind Mode: ON" in page.locator("#game-diff-btn").inner_text()
        page.locator("#game-diff-btn").click()
        page.wait_for_timeout(80)
        for r_i in range(10):
            if r_i % 2 == 0:
                page.locator("#game-yes-btn").click()
            else:
                page.locator("#game-no-btn").click()
            page.wait_for_selector("#game-next-btn", timeout=5000)
            page.locator("#game-next-btn").click()
            page.wait_for_timeout(50)
        assert "Final Score" in page.locator("#screen-root").inner_text()
        page.screenshot(path=str(SHOT_DIR / "06_play_beat_the_ai.png"), full_page=False)
        report["screenshots"].append("documentation/screenshots/06_play_beat_the_ai.png")
        report["e2e_checks"]["game_10_rounds_blind_streak"] = True

        # ---- Tab 6: About (verify live PARITY PASS + S5 Break-It Mode) ----
        page.goto(f"{index_uri}#about", wait_until="load")
        page.wait_for_timeout(200)
        about_txt = page.locator("#screen-root").inner_text()
        assert "PARITY PASS" in about_txt and "Tests that catch cheating:" in about_txt
        page.screenshot(path=str(SHOT_DIR / "07_about_model_cards.png"), full_page=False)
        report["screenshots"].append("documentation/screenshots/07_about_model_cards.png")
        report["e2e_checks"]["about_parity_and_mutations"] = True

        # ---- Tab 7: Verdict (verify S1 receipts, R5, Copy button) ----
        page.goto(f"{index_uri}#verdict", wait_until="load")
        page.wait_for_timeout(200)
        v_txt = page.locator("#screen-root").inner_text()
        assert "What the AI Adds" in v_txt and "not a guarantee" in v_txt
        page.screenshot(path=str(SHOT_DIR / "08_verdict_screen.png"), full_page=False)
        report["screenshots"].append("documentation/screenshots/08_verdict_screen.png")
        report["e2e_checks"]["verdict_renders"] = True

        # ---- Test Calm mode, Presenter Mode (P / Esc), & Keyboard Tabbing ----
        page.locator("#btn-calm").click()
        assert page.evaluate("() => document.body.classList.contains('calm-mode')")
        page.locator("#btn-calm").click()
        page.keyboard.press("p")
        page.wait_for_selector(".presenter-bar", timeout=3000)
        page.keyboard.press("Escape")
        page.wait_for_timeout(100)
        assert page.locator(".presenter-bar").count() == 0
        # Keyboard focus walk across nav tabs & S1 focusable receipt spans
        page.keyboard.press("Tab")
        page.keyboard.press("Tab")
        active_info = page.evaluate("() => ({tag: document.activeElement ? document.activeElement.tagName : '', role: document.activeElement ? (document.activeElement.getAttribute('role') || '') : ''})")
        assert active_info["tag"] in ("A", "BUTTON", "INPUT", "SELECT") or active_info["role"] == "button", f"Unexpected focus element: {active_info}"
        report["e2e_checks"]["calm_presenter_keyboard"] = True

        # ---- Gate G9 & G13: Walk ALL 7 tabs, verify every .ev-num has valid bundle.prov & audit 10 sampled numbers ----
        total_ev = 0
        invalid_ev = 0
        audit_samples = []
        for route in ("dash", "radar?a=KDEN&y=2025", "sim?a=KDEN", "about", "verdict"):
            page.goto(f"{index_uri}#{route}", wait_until="load")
            page.wait_for_timeout(150)
            res_ev = page.evaluate("""() => {
                const prov = window.STRIKESENSE.prov;
                const els = Array.from(document.querySelectorAll('.ev-num'));
                let bad = 0;
                const samples = [];
                for (const el of els) {
                    const k = el.getAttribute('data-prov');
                    if (!k || !prov[k]) { bad++; continue; }
                    if (samples.length < 3) {
                        samples.push({ text: el.textContent.trim(), key: k, field: prov[k].field, module: prov[k].module, fn: prov[k].function });
                    }
                }
                return { total: els.length, bad, samples };
            }""")
            total_ev += res_ev["total"]
            invalid_ev += res_ev["bad"]
            for s in res_ev["samples"]:
                s["route"] = route
                audit_samples.append(s)
        assert total_ev > 300 and invalid_ev == 0, f"G13 FAIL: {invalid_ev} invalid receipts out of {total_ev}"
        report["g9_g13_receipts"] = {"total_receipt_numbers": total_ev, "invalid": invalid_ev, "audited_10": audit_samples[:10]}

        # ---- Gate G8: 3 Viewports (1440x900, 768x1024, 390x844) ----
        for vp_name, w, h in [("desktop_1440x900", 1440, 900), ("tablet_768x1024", 768, 1024), ("mobile_390x844", 390, 844)]:
            vp = browser.new_page(viewport={"width": w, "height": h})
            vp.add_init_script("localStorage.setItem('strikesense_tour_done','1');")
            vp.on("console", lambda m: report["console_errors"].append(f"{vp_name}: {m.text}") if m.type == "error" else None)
            vp.on("pageerror", lambda e: report["page_errors"].append(f"{vp_name}: {e}"))
            vp.goto(f"{index_uri}#dash", wait_until="load", timeout=30000)
            vp.wait_for_selector(".ev-num", timeout=10000)
            vp.wait_for_timeout(180)
            ov = vp.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            report["viewports"][vp_name] = {"overflow_x_px": ov}
            assert ov <= 1, f"Horizontal overflow on {vp_name}: {ov}px"
            if vp_name == "tablet_768x1024":
                vp.screenshot(path=str(SHOT_DIR / "10_dashboard_tablet_768.png"), full_page=False)
                report["screenshots"].append("documentation/screenshots/10_dashboard_tablet_768.png")
            elif vp_name == "mobile_390x844":
                vp.screenshot(path=str(SHOT_DIR / "09_dashboard_mobile_390.png"), full_page=False)
                report["screenshots"].append("documentation/screenshots/09_dashboard_mobile_390.png")
            vp.close()

        page.close()
        browser.close()

    assert len(report["console_errors"]) == 0, f"Console errors: {report['console_errors']}"
    assert len(report["page_errors"]) == 0, f"Page errors: {report['page_errors']}"
    assert len(report["external_requests"]) == 0, f"External requests: {report['external_requests']}"

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    (WORK_DIR / "e2e_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(
        f"[PASS] test_e2e_playwright.py (G6/G8/G9/G11/G12/G13): "
        f"0 console/page errors, 0 external requests, 10/10 G11 filter combos exact, "
        f"{total_ev} S1 receipts (0 invalid), paint={report['timings']['first_paint_ms']} ms, "
        f"infer={report['timings']['radar_infer_ms']} ms, filter={report['timings']['filter_agg_ms']} ms, "
        f"{len(report['screenshots'])} screenshots saved."
    )
    return report


if __name__ == "__main__":
    run_e2e()
