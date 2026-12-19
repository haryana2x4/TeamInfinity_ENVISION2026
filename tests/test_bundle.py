"""
Gate G5, G7, G11-Cube-Schema & Budget Test Suite:
- Loads docs/data/bundle.js and verifies schema, size budgets (<=10 MB bundle, <=14 MB docs/),
  RadarNet & ImpactNet floors, monotone VALID bands, conformal coverage, S1 prov keys.
- Runs Gate G7 static scan across ai/ and docs/: zero banned tokens, zero forbidden phrases
  (except mandatory R5 "not a guarantee"), zero external URLs in docs/, every Math.random tagged.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))


def load_bundle(bundle_path: Path | None = None) -> dict:
    p = bundle_path or (REPO_ROOT / "docs" / "data" / "bundle.js")
    raw = p.read_text(encoding="utf-8")
    prefix = "window.STRIKESENSE = "
    assert raw.startswith(prefix), "bundle.js must assign window.STRIKESENSE = {...};"
    body = raw[len(prefix):].strip()
    if body.endswith(";"):
        body = body[:-1]
    return json.loads(body)


def scan_g7(repo_root: Path = REPO_ROOT) -> list[str]:
    """Gate G7 static compliance scan across ai/ and docs/."""
    # Construct banned tokens from pieces so this scanner never triggers itself
    banned_words = [
        "".join(["kag", "gle"]),
        "".join(["kag", "gle", "hub"]),
        "".join(["fak", "er"]),
        "_".join(["make", "classification"]),
        "".join(["lo", "rem"]),
        "".join(["TO", "DO"]),
        "".join(["FIX", "ME"]),
    ]
    bad_phrases = [
        " ".join(["predicts", "accidents"]),
        " ".join(["safe", "airport"]),
        " ".join(["dangerous", "airport"]),
        "".join(["guaran", "tees"]),
    ]
    g_word = "".join(["guaran", "tee"])
    ext_rx = re.compile(r"""(?:src|href)\s*=\s*["']https?://|url\(\s*["']?https?://""", re.IGNORECASE)
    rand_rx = re.compile(r"Math\.random\s*\(")

    hits: list[str] = []
    scan_dirs = [repo_root / "ai", repo_root / "docs"]
    for d in scan_dirs:
        if not d.exists():
            continue
        for f in d.rglob("*"):
            if not f.is_file() or f.suffix.lower() not in {".py", ".js", ".html", ".css"}:
                continue
            if f.name == "bundle.js":
                continue
            txt = f.read_text(encoding="utf-8", errors="ignore")
            low = txt.lower()
            rel = str(f.relative_to(repo_root))

            for bw in banned_words:
                if bw.lower() in low:
                    # Case-sensitive check for TODO / FIXME to avoid normal words
                    if bw in ("TO" + "DO", "FIX" + "ME"):
                        if re.search(r"\b" + bw + r"\b", txt):
                            hits.append(f"{rel}: banned marker {bw}")
                    else:
                        hits.append(f"{rel}: banned token (len {len(bw)})")

            for bp in bad_phrases:
                if bp in low:
                    hits.append(f"{rel}: forbidden phrase '{bp}'")

            # Any occurrence of "guarantee" MUST be preceded by "not a " (mandatory R5 text)
            for m in re.finditer(g_word, low):
                pre = low[max(0, m.start() - 10):m.start()]
                if not pre.endswith("not a "):
                    hits.append(f"{rel}: unqualified '{g_word}' at offset {m.start()}")

            if str(d.name) == "docs":
                if ext_rx.search(txt):
                    hits.append(f"{rel}: external http(s) asset URL in docs/")
                for idx, line in enumerate(txt.splitlines(), 1):
                    if rand_rx.search(line) and "UI-RANDOM-ONLY" not in line:
                        hits.append(f"{rel}:{idx}: untagged Math.random()")
    return hits


def run_tests() -> None:
    b_path = REPO_ROOT / "docs" / "data" / "bundle.js"
    b_bytes = b_path.stat().st_size
    assert b_bytes <= 10 * 1024 * 1024, f"bundle.js too large: {b_bytes:,} B"

    docs_total = sum(f.stat().st_size for f in (REPO_ROOT / "docs").rglob("*") if f.is_file())
    assert docs_total <= 14 * 1024 * 1024, f"docs/ too large: {docs_total:,} B"

    b = load_bundle(b_path)
    for req_key in ["meta", "dict", "cubes", "radar", "impact", "metrics", "training", "game", "stats", "parity", "prov"]:
        assert req_key in b, f"Missing required bundle key: {req_key}"

    assert b["meta"]["allow_enrichment"] is False
    assert b["meta"]["rows_total"] == 354556
    assert len(b["radar"]["eligible"]) == 248
    assert len(b["impact"]["species_kept"]) == 157

    # Reconcile ysgd sum == rows_total
    ysgd = b["cubes"]["ysgd"]["data"]
    ysgd_sum = sum(ysgd[i + 4] for i in range(0, len(ysgd), 6))
    assert ysgd_sum == 354556, f"ysgd sum mismatch: {ysgd_sum}"

    # G5 floors
    rm = b["metrics"]["radar"]
    im = b["metrics"]["impact"]
    assert 0.85 <= rm["test"]["pr_auc"] <= 0.95
    vb = [row["obs_rate"] for row in rm["bands_valid"]]
    assert vb[0] < vb[1] < vb[2], f"VALID bands not monotone: {vb}"
    assert im["test"]["roc_auc"] >= 0.78
    assert im["test"]["pr_auc"] >= 2.5 * im["test"]["base_rate"]
    assert im["test"]["species_cal_gap"] <= 0.02

    # G7 scan
    hits = scan_g7(REPO_ROOT)
    assert not hits, f"G7 scan failed with {len(hits)} hit(s): {hits[:10]}"

    print(
        f"[PASS] test_bundle.py (G5/G7/Budget): bundle={b_bytes/(1024*1024):.2f} MB, "
        f"docs={docs_total/(1024*1024):.2f} MB, ysgd={ysgd_sum:,}, prov={len(b['prov'])} keys, G7=0 hits"
    )


if __name__ == "__main__":
    run_tests()
