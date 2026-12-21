"""Offline capability report and optional cross-host smoke tests for bundled fixtures."""
import argparse
import importlib.util
import json
from pathlib import Path
import os
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
GROUPS = {
    "common": "SKILL.md references/portability.md assets/theme.css",
    "report": ("references/method.md references/presentation.md references/production.md "
               "references/dimensions.md references/build.md scripts/build.py scripts/compose.py "
               "scripts/dimensions.py assets/dimensions.css assets/dimensions.js assets/example.json "
               "assets/shell.html assets/lens.js assets/viewer.js"),
    "explore": ("references/decompose.md references/project-map.md references/atlas.md "
                "scripts/project_map.py scripts/data_atlas.py assets/explore.html "
                "assets/atlas.css assets/atlas.js assets/map-example.json assets/atlas-example.json"),
    "audit": "scripts/audit.py scripts/check_report.py",
}
SIZES = [(1366, 768), (820, 1024), (390, 844)]


def system_browser():
    # Only use system-wide locations on Windows (where PATH can include the cwd).
    if sys.platform == "win32":
        roots = [os.environ.get(key) for key in ("ProgramFiles", "ProgramFiles(x86)")]
        paths = [Path(root) / "Google/Chrome/Application/chrome.exe"
                 for root in roots if root and Path(root).is_absolute()]
    elif sys.platform == "darwin":
        paths = [Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
                 Path("/Applications/Chromium.app/Contents/MacOS/Chromium")]
    else:
        paths = [Path(folder) / name for folder in ("/usr/bin", "/usr/local/bin", "/snap/bin")
                 for name in ("chromium", "chromium-browser", "google-chrome", "google-chrome-stable")]
    return next((str(p) for p in paths if p.is_file() and os.access(p, os.X_OK)), None)


def inventory():
    missing = {}
    for group, paths in GROUPS.items():
        absent = [p for p in paths.split() if not (ROOT / p).is_file()]
        if absent:
            missing[group] = absent
    return missing


def build(folder, name, *args):
    cmd = [sys.executable, "-I", "-B", "-X", "utf8", str(ROOT / "scripts" / name)]
    proc = subprocess.run(cmd + list(map(str, args)), cwd=str(folder),
                          encoding="utf-8", errors="replace", capture_output=True)
    if proc.returncode:
        raise RuntimeError(name + " " + (proc.stderr or proc.stdout)[-600:])


def samples(folder, results):
    # The output directory must be new. Never write to the installed bundle.
    if folder == ROOT or ROOT in folder.parents:
        raise ValueError("Choose a new output directory outside the skill")
    folder.mkdir(parents=True, exist_ok=False)
    build(folder, "build.py", ASSETS / "example.json", folder / "report.html")
    results["report"] = "built"
    for name, args in [("explore", []), ("data", ["--data-only"])]:
        build(folder, "data_atlas.py", ASSETS / "map-example.json",
              ASSETS / "atlas-example.json", "--html", folder / (name + ".html"), *args)
        results[name] = "built"


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def check_page(page, file, touch):
    faults = []
    page.on("pageerror", lambda _: faults.append("JavaScript"))
    page.on("request", lambda r: faults.append("external request")
            if r.url != file.as_uri() and not r.url.startswith("data:") else None)
    page.set_default_timeout(5000)
    page.goto(file.as_uri())
    loc = page.locator

    def click(selector):
        target = loc(selector).first
        target.tap() if touch else target.click()
        require(not faults, file.stem + " " + str(faults))
        require(page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),
                file.stem + " horizontal overflow")

    def action(key, value):
        click(f'[data-at="{key}"][data-v="{value}"]:visible')

    for theme in ("light", "dark"):
        click("#theme")
        require(loc("html").get_attribute("data-theme") == theme, "theme")
    if file.stem == "report":
        require(loc("nav button").count() == 5, "report pages")
        for i in (1, 2, 3, 4, 0):
            click(f'[data-page="{i}"]')
            require(loc("#counter").inner_text().strip() == f"{i+1:02} / 05", "page")
        click(".band.c1 .node")
        require(loc(".band [aria-pressed=true]").count() >= 6, "map links")
        click("aside [data-jump]")
        require(loc("#trail").is_visible(), "linked scene")
    else:
        pages = [3, 5] if file.stem == "data" else list(range(7))
        require(loc("#pages button").count() == len(pages), "explorer pages")
        for i in pages:
            click(f'#pages [data-v="{i}"]')
            require(page.evaluate("state.page") == i, "module")
            if i == 3:
                action("select", "check")
                for view in (1, 2, 3, 0):
                    action("section", view)
                    require(page.evaluate("state.section") == view, "data view")
            if i >= 3:
                require(page.evaluate("state.obj") == "check", "object context")
            if i == 5:
                require("没有可比经营样本" in loc("body").inner_text(), "missing evidence")
    require(not faults, str(faults))


def test_ui(folder, browser_path, results):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as api:
        browser = api.chromium.launch(headless=True, executable_path=browser_path,
                                      args=["--disable-background-networking", "--disable-extensions"])
        try:
            for w, h in SIZES:
                for name in ("report", "explore", "data"):
                    page = browser.new_page(viewport={"width": w, "height": h}, offline=True,
                                            has_touch=w <= 1024, reduced_motion="reduce")
                    try:
                        check_page(page, folder / (name + ".html"), w <= 1024)
                        results.append(f"{name}@{w}x{h}")
                    finally:
                        page.close()
        finally:
            browser.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--samples", type=Path, help="Build three fixtures in a NEW directory")
    ap.add_argument("--ui", action="store_true", help="Exercise the fixtures with Python Playwright")
    ap.add_argument("--browser", type=Path, help="Optional Chrome or Chromium executable")
    a = ap.parse_args()
    if a.ui and not a.samples:
        ap.error("--ui requires --samples")
    browser = str(a.browser.resolve()) if a.browser else system_browser()
    status = {
        "python": sys.version.split()[0], "missing": inventory(),
        "playwright_found": importlib.util.find_spec("playwright") is not None,
        "browser_candidate": bool(browser and Path(browser).is_file()),
        "build": {}, "ui": "not_run", "passed": [],
    }
    code = 0
    try:
        if status["missing"]:
            code = 1
        if a.samples:
            if set(status["missing"]) - {"audit"}:
                raise RuntimeError("Incomplete bundle. See missing")
            samples(a.samples.resolve(), status["build"])
            if a.ui:
                if not status["playwright_found"] or (a.browser and not status["browser_candidate"]):
                    status["ui"] = "unavailable"
                    status["error"] = ("Playwright not found in this Python environment"
                                       if not status["playwright_found"] else "Browser path not found")
                    code = 2
                else:
                    status["ui"] = "failed"
                    test_ui(a.samples.resolve(), browser, status["passed"])
                    status["ui"] = "passed"
    except Exception as exc:
        status["error"] = (type(exc).__name__ + ": " + str(exc))[:720]
        code = 1
    print(json.dumps(status, ensure_ascii=True))
    return code


if __name__ == "__main__":
    sys.exit(main())
