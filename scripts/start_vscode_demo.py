"""
StrikeSense PS08 — Zero-Config VS Code & Direct Demo Launcher (scripts/start_vscode_demo.py).
Serves docs/ strictly on 127.0.0.1 (auto-picking a free port if 8000 is busy), verifies
docs/data/bundle.js exists (building it if missing), opens the app directly in the default
browser, and prints clean live status in the VS Code terminal. Zero external requests.
"""
from __future__ import annotations

import functools
import http.server
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DOCS_DIR = REPO_ROOT / "docs"
BUNDLE_PATH = DOCS_DIR / "data" / "bundle.js"


def find_free_port(preferred: int = 8000) -> int:
    for port in [preferred] + list(range(preferred + 1, preferred + 20)):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        # Suppress noisy asset logs; show only top-level HTML hits
        if args and str(args[0]).startswith("GET /index.html"):
            super().log_message(format, *args)


def main() -> None:
    no_browser = "--no-browser" in sys.argv
    if not BUNDLE_PATH.is_file():
        print("[StrikeSense] docs/data/bundle.js not found — running python ai/run_all.py ...")
        subprocess.check_call([sys.executable, str(REPO_ROOT / "ai" / "run_all.py")], cwd=str(REPO_ROOT))

    port = find_free_port(8000)
    url = f"http://127.0.0.1:{port}/index.html"
    handler = functools.partial(QuietHandler, directory=str(DOCS_DIR))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)

    print("=" * 68)
    print("  StrikeSense PS08 | Airport Wildlife Intelligence (Team Infinity)")
    print(f"  Live Local Demo URL : {url}")
    print(f"  Zero-Server Fallback: {(DOCS_DIR / 'index.html').as_uri()}")
    print("  Stage Shortcuts     : Press 'P' for Presenter Mode, 'Esc' to exit")
    print("  Stop Server         : Press Ctrl+C in this VS Code terminal")
    print("=" * 68, flush=True)

    if not no_browser:
        def _open() -> None:
            time.sleep(0.5)
            webbrowser.open(url)
        threading.Thread(target=_open, daemon=True).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n[StrikeSense] Local demo server stopped cleanly.")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
