"""Offline capability report and optional cross-host smoke tests for bundled fixtures."""
import argparse
import importlib.util
import json
from pathlib import Path
import os
import runpy
import sys

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
GROUPS = {
    "updates": "scripts/update.py scripts/test_update.py references/update.md",
    "release": "LICENSE agents/openai.yaml references/report-workflow.md references/views.md assets/numbers.js",
    "blueprint": ("references/blueprint.md scripts/blueprint.py scripts/check_blueprint.cjs scripts/view_checks.cjs "
                  "assets/blueprint.html assets/blueprint.css assets/blueprint.js assets/blueprint-example.json"),
    "project": ("references/project-engine.md scripts/project.py scripts/aggregates.py scripts/test_project.py "
                "scripts/check_project.cjs assets/project-example.json assets/deck.html assets/deck.js assets/deck.css "
                "assets/architecture.js assets/architecture.css assets/data.js assets/data.css"),
    "deck": ("references/report-engine.md scripts/report.py scripts/test_report.py scripts/check_deck.cjs "
             "assets/report-example.json assets/report.js assets/report.css assets/value.js assets/value.css "
             "assets/loop.js assets/loop.css assets/bookends.js assets/bookends.css assets/narrative.js assets/narrative.css"),
    "common": "SKILL.md scripts/portable.py references/portability.md assets/theme.css scripts/finish.py assets/viewport.js assets/viewport.css",
    "report": ("references/method.md references/presentation.md references/production.md "
               "references/dimensions.md references/build.md scripts/build.py scripts/compose.py "
               "references/timing.md scripts/talk.py assets/talk.css assets/talk.js assets/talk-extra.js "
               "scripts/dimensions.py assets/dimensions.css assets/dimensions.js assets/example.json "
               "assets/shell.html assets/lens.js assets/viewer.js"),
    "explorer": ("references/explore-engine.md scripts/explore.py scripts/locate_symbols.py "
                 "scripts/trial_math.py scripts/test_explore.py scripts/check_explorer.cjs assets/explore-example.json "
                 "assets/explorer.css assets/explorer.js assets/connect.js assets/journey.js assets/journey.css "
                 "assets/lineage.js assets/lineage.css assets/diagnosis.js assets/diagnosis.css assets/rules.js assets/rules.css"),
    "explore": ("references/decompose.md references/project-map.md references/atlas.md "
                "scripts/project_map.py scripts/data_atlas.py assets/explore.html "
                "assets/atlas.css assets/atlas.js assets/map-example.json assets/atlas-example.json"),
    "audit": "scripts/audit.py scripts/check_report.py scripts/verify_views.mjs",
}
SIZES = [(1920, 1080), (1366, 768), (820, 1024), (390, 844)]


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


def license_location(root):
    if (root / "LICENSE").is_file():
        return "bundled"
    if root.parent.name == "skills" and (root.parent.parent / "LICENSE").is_file():
        return "repository"
    return "not_found"


def inventory(root=ROOT, *, distribution=False):
    missing = {}
    for group, paths in GROUPS.items():
        # Runtime checks also work on a skill-only checkout. Distribution checks
        # require the complete standalone ZIP, including a local license file.
        absent = [p for p in paths.split() if (p != "LICENSE" or distribution)
                  and not (root / p).is_file()]
        if absent:
            missing[group] = absent
    return missing


def samples(folder, results, suite="legacy"):
    if folder == ROOT or ROOT in folder.parents:
        raise ValueError("Choose a new output directory outside the skill")
    folder.mkdir(parents=True, exist_ok=False)

    def save(name, html):
        with (folder / (name + ".html")).open("x", encoding="utf-8", newline="") as dest:
            dest.write(html)
        results[name] = "built"

    if suite != 'legacy':
        def engine(key):
            return runpy.run_path(str(ROOT / 'scripts' / (key+'.py')))
        blueprint, project, deck, explorer = map(engine, ('blueprint','project','report','explore'))
        def fixture(key):
            return blueprint['load'](ASSETS/(key+'-example.json'))
        base = fixture('project')
        save('blueprint', blueprint['make'](fixture('blueprint')))
        save('project', project['render'](*project['compile_project'](base)[:2]))
        story = deck['combine'](base,fixture('report'))
        save('deck', deck['render'](*deck['compile_report'](story,'demo')[:3]))
        save('explorer', explorer['render'](*explorer['compile_explorer'](fixture('explore'),base)[:2]))
        if suite == 'modern':
            return

    report = runpy.run_path(str(ROOT / "scripts/build.py"))
    atlas = runpy.run_path(str(ROOT / "scripts/data_atlas.py"))
    data = json.loads((ASSETS / "example.json").read_bytes())
    for page in data["pages"]:
        for key in ("speech", "cue"):
            page.pop(key, None)
    save("report", report["build"](data))
    project, _ = atlas["pm"]["checked_path"](ASSETS / "map-example.json")
    model = json.loads((ASSETS / "atlas-example.json").read_bytes(), object_pairs_hook=atlas["pm"]["unique"])
    for name in ("explore", "data"):
        save(name, atlas["render"](project, model, only=name == "data"))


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

    default = {390:"phone",820:"tablet",1366:"desktop",1920:"wall"}[page.viewport_size["width"]]
    switch = loc("#pv-view")
    require(loc("html").get_attribute("data-pv-layout")==default and
            (switch.is_visible() or loc('[data-device="auto"]').is_visible()), "automatic layout")
    if page.viewport_size["width"] == 1366:
        for option in ("phone", "tablet", "wall", "desktop", "auto"):
            if switch.is_visible():
                switch.select_option(option)
            else:
                click(f'[data-device="{option}"]')
            expect = default if option == "auto" else option
            require(loc("html").get_attribute("data-pv-layout") == expect, "layout switch")
            require(page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"), "layout overflow")
    for theme in ("light", "dark"):
        click("#theme")
        require(loc("html").get_attribute("data-theme") == theme, "theme")
    if file.stem in ("blueprint", "project", "deck", "explorer"):
        require(loc(".bp-scene [aria-pressed=true]").count() == 1, "initial scene")
        require(loc("meta[name=generator]").get_attribute("content").endswith("3.0.0"), "build version")
        total = {"blueprint":0, "project":3, "deck":5, "explorer":7}[file.stem]
        require(loc("[data-page-key]").count() == total, "chapter count")
        if not total:
            before = loc(".bp-scene [aria-pressed=true]").get_attribute("data-node")
            click("#next")
            require(loc(".bp-scene [aria-pressed=true]").get_attribute("data-node") != before, "next scene")
        for i in range(1, total):
            click("#next")
            require(loc("#bp").get_attribute("data-page") ==
                    loc("[data-page-key]").nth(i).get_attribute("data-page-key"), "chapter")
            require(loc("#surface").is_visible(), "visible chapter")
        if total:
            click("#next")
            require(loc("#bp").get_attribute("data-page") == "blueprint", "return to blueprint")
        require(loc("#pvt-open").count() == int(file.stem == "deck"), "speaker inclusion")
    elif file.stem == "report":
        require(loc("nav button").count() == 5, "report pages")
        click("#pvt-open")
        click("#pvt-start")
        require(loc("#pvt-status").inner_text()=="计时中", "clock start")
        click("#pvt-start")
        require(loc("#pvt-status").inner_text()=="已暂停", "clock pause")
        click("#pvt-reset")
        click("#pvt-close")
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


def test_ui(folder, browser_path, results, names):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as api:
        browser = api.chromium.launch(headless=True, executable_path=browser_path,
                                      args=["--disable-background-networking", "--disable-extensions"])
        try:
            for w, h in SIZES:
                for name in names:
                    page = browser.new_page(viewport={"width": w, "height": h}, offline=True,
                                            has_touch=w <= 1024, reduced_motion="reduce")
                    try:
                        try:
                            check_page(page, folder / (name + ".html"), w <= 1024)
                        except Exception as exc:
                            raise RuntimeError(f"{name}@{w}x{h}: {exc}") from exc
                        results.append(f"{name}@{w}x{h}")
                    finally:
                        page.close()
        finally:
            browser.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--samples", type=Path, help="Build selected fixtures in a NEW directory")
    ap.add_argument("--suite", choices=("legacy", "modern", "all"), default="legacy",
                    help="Use modern for all four 3.0 routes or all to include three legacy fixtures")
    ap.add_argument("--distribution", action="store_true",
                    help="Require a standalone installation with its own LICENSE")
    ap.add_argument("--ui", action="store_true", help="Exercise the fixtures with Python Playwright")
    ap.add_argument("--browser", type=Path, help="Optional Chrome or Chromium executable")
    a = ap.parse_args()
    if (a.ui or a.suite != "legacy") and not a.samples:
        ap.error("--ui / --suite requires --samples")
    browser = str(a.browser.resolve()) if a.browser else system_browser()
    status = {
        "version": "3.0.0", "suite": a.suite, "python": sys.version.split()[0],
        "license": license_location(ROOT), "missing": inventory(distribution=a.distribution),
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
            samples(a.samples.resolve(), status["build"], a.suite)
            if a.ui:
                if not status["playwright_found"] or (a.browser and not status["browser_candidate"]):
                    status["ui"] = "unavailable"
                    status["error"] = ("Playwright not found in this Python environment"
                                       if not status["playwright_found"] else "Browser path not found")
                    code = 2
                else:
                    status["ui"] = "failed"
                    test_ui(a.samples.resolve(), browser, status["passed"], status["build"])
                    status["ui"] = "passed"
    except Exception as exc:
        status["error"] = (type(exc).__name__ + ": " + str(exc))[:720]
        code = 1
    print(json.dumps(status, ensure_ascii=True))
    return code


if __name__ == "__main__":
    sys.exit(main())
