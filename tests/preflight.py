"""
StrikeSense PS08 — Pre-Flight Demo Readiness Check (Gate G15).
Run right before presenting: `python tests/preflight.py`
Verifies Python packages, 4 core SHA-256 hashes, bundle presence & size budget,
zero external URLs / banned patterns in docs/, and JS/Python parity.
Prints GREEN or stops with the first failing check.
"""
from __future__ import annotations

import importlib
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))


def fail(step: str, msg: str) -> None:
    print(f"PRE-FLIGHT RED [{step}]: {msg}")
    sys.exit(1)


def main() -> None:
    # 1. Required Python packages
    for mod in ("numpy", "pandas", "sklearn", "scipy"):
        try:
            importlib.import_module(mod)
        except Exception as exc:
            fail("PYTHON_PKGS", f"Missing package '{mod}': {exc}")

    # 2. Core SHA-256 verification (Rule R3 / Section 4.1)
    try:
        from ai.config import ALLOW_ENRICHMENT
        from ai.data import verify_hashes

        if ALLOW_ENRICHMENT is not False:
            fail("RULE_R3", "ALLOW_ENRICHMENT must be False")
        files = verify_hashes()
    except Exception as exc:
        fail("SHA256", str(exc))

    # 3. Bundle present, valid JSON, and size budget
    bundle_p = REPO_ROOT / "docs" / "data" / "bundle.js"
    if not bundle_p.is_file():
        fail("BUNDLE_MISSING", "docs/data/bundle.js not found — run `python ai/run_all.py`")
    b_size = bundle_p.stat().st_size
    if b_size > 10 * 1024 * 1024:
        fail("BUNDLE_SIZE", f"docs/data/bundle.js exceeds 10 MB ({b_size:,} B)")

    docs_dir = REPO_ROOT / "docs"
    if not (docs_dir / "index.html").is_file():
        fail("INDEX_MISSING", "docs/index.html missing")
    docs_total = sum(f.stat().st_size for f in docs_dir.rglob("*") if f.is_file())
    if docs_total > 14 * 1024 * 1024:
        fail("DOCS_SIZE", f"docs/ exceeds 14 MB ({docs_total:,} B)")

    # 4. Zero external URLs / banned patterns in docs/ & ai/
    from tests.test_bundle import load_bundle, scan_g7

    hits = scan_g7(REPO_ROOT)
    if hits:
        fail("G7_SCAN", f"Compliance scan failed: {hits[0]}")

    try:
        b = load_bundle(bundle_p)
        if b["meta"]["rows_total"] != 354556:
            fail("BUNDLE_ROWS", f"Unexpected rows_total: {b['meta']['rows_total']}")
    except Exception as exc:
        fail("BUNDLE_PARSE", str(exc))

    # 5. Optional Node parity quick check if node is installed
    import shutil
    if shutil.which("node"):
        try:
            from tests.test_parity import run_parity_node

            pr = run_parity_node(bundle_p)
            if not pr.get("pass"):
                fail("PARITY", f"JS/Python parity failed: {pr}")
        except Exception as exc:
            fail("PARITY", str(exc))

    print(
        f"GREEN — StrikeSense PS08 pre-flight passed "
        f"(4/4 SHA-256 verified, bundle {b_size/(1024*1024):.2f} MB, docs {docs_total/(1024*1024):.2f} MB, "
        f"0 external URLs, 0 forbidden tokens). Ready to open docs/index.html!"
    )


if __name__ == "__main__":
    main()
