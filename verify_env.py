"""Environment health check for the SVPCET Datathon workspace."""
import importlib
import sys
import time


PACKAGES = {
    "Data & I/O": [
        ("numpy", "numpy"),
        ("pandas", "pandas"),
        ("polars", "polars"),
        ("pyarrow", "pyarrow"),
        ("openpyxl", "openpyxl"),
        ("scipy", "scipy"),
        ("statsmodels", "statsmodels"),
    ],
    "ML, Tuning & Explainability": [
        ("scikit-learn", "sklearn"),
        ("lightgbm", "lightgbm"),
        ("xgboost", "xgboost"),
        ("catboost", "catboost"),
        ("optuna", "optuna"),
        ("shap", "shap"),
        ("imbalanced-learn", "imblearn"),
    ],
    "Deep Learning, Vision & NLP": [
        ("torch", "torch"),
        ("torchvision", "torchvision"),
        ("timm", "timm"),
        ("transformers", "transformers"),
        ("sentence-transformers", "sentence_transformers"),
        ("albumentations", "albumentations"),
        ("ultralytics", "ultralytics"),
        ("opencv-python", "cv2"),
        ("pillow", "PIL"),
    ],
    "Web Scraping & HTTP": [
        ("requests", "requests"),
        ("httpx", "httpx"),
        ("beautifulsoup4", "bs4"),
        ("lxml", "lxml"),
        ("playwright", "playwright"),
    ],
    "Visualization, Apps & Notebooks": [
        ("matplotlib", "matplotlib"),
        ("seaborn", "seaborn"),
        ("plotly", "plotly"),
        ("streamlit", "streamlit"),
        ("gradio", "gradio"),
        ("fastapi", "fastapi"),
        ("uvicorn", "uvicorn"),
        ("jupyter", "jupyter"),
        ("ipykernel", "ipykernel"),
    ],
}


def main() -> int:
    print(f"Python: {sys.version.split()[0]} ({sys.executable})\n")
    missing = []

    for group, items in PACKAGES.items():
        print(f"=== {group} ===")
        for display_name, import_name in items:
            try:
                mod = importlib.import_module(import_name)
                ver = getattr(mod, "__version__", "installed")
                print(f"  [OK]   {display_name:24s} {ver}")
            except Exception as exc:
                print(f"  [FAIL] {display_name:24s} {exc}")
                missing.append(display_name)
        print()

    # GPU / CUDA smoke test
    print("=== CUDA / GPU Smoke Test ===")
    try:
        import torch

        cuda_ok = torch.cuda.is_available()
        print(f"  CUDA available : {cuda_ok}")
        if cuda_ok:
            name = torch.cuda.get_device_name(0)
            vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3)
            print(f"  GPU Device     : {name} ({vram_gb:.2f} GB VRAM)")
            t0 = time.perf_counter()
            a = torch.randn((2048, 2048), device="cuda")
            b = torch.randn((2048, 2048), device="cuda")
            _ = a @ b
            torch.cuda.synchronize()
            dt = (time.perf_counter() - t0) * 1000
            print(f"  CUDA matmul    : OK ({dt:.1f} ms)")
    except Exception as exc:
        print(f"  [FAIL] CUDA test error: {exc}")
        missing.append("torch-cuda")

    # Playwright Chromium check
    print("\n=== Playwright Chromium Check ===")
    try:
        from playwright.sync_api import sync_playwright

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            browser.close()
        print("  [OK]   Headless Chromium launch succeeded")
    except Exception as exc:
        print(f"  [FAIL] Playwright Chromium: {exc}")
        missing.append("playwright-chromium")

    print("\n=== Summary ===")
    if missing:
        print(f"Missing/Failed ({len(missing)}): {', '.join(missing)}")
        return 1
    print("ALL CHECKS PASSED! Environment is 100% competition-ready.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
